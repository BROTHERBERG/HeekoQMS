import { createClient, RedisClientType } from 'redis';
import NodeCache from 'node-cache';
import { logger } from './logger';

interface CacheConfig {
  redis?: {
    url?: string;
    host?: string;
    port?: number;
    password?: string;
    db?: number;
  };
  memory: {
    stdTTL: number;
    checkperiod: number;
    useClones: boolean;
    maxKeys: number;
  };
  strategy: 'redis' | 'memory' | 'hybrid';
}

interface CacheMetrics {
  hits: number;
  misses: number;
  sets: number;
  deletes: number;
  errors: number;
  avgResponseTime: number;
  memoryUsage: number;
}

class CacheManager {
  private redisClient: RedisClientType | null = null;
  private memoryCache: NodeCache;
  private config: CacheConfig;
  private metrics: CacheMetrics;
  private isRedisAvailable: boolean = false;

  constructor(config?: Partial<CacheConfig>) {
    this.config = {
      redis: {
        url: process.env.REDIS_URL,
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
        password: process.env.REDIS_PASSWORD,
        db: parseInt(process.env.REDIS_DB || '0')
      },
      memory: {
        stdTTL: parseInt(process.env.CACHE_TTL || '600'), // 10 minutes default
        checkperiod: parseInt(process.env.CACHE_CHECK_PERIOD || '120'), // 2 minutes
        useClones: false,
        maxKeys: parseInt(process.env.CACHE_MAX_KEYS || '1000')
      },
      strategy: (process.env.CACHE_STRATEGY as any) || 'hybrid',
      ...config
    };

    this.metrics = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      errors: 0,
      avgResponseTime: 0,
      memoryUsage: 0
    };

    this.memoryCache = new NodeCache({
      stdTTL: this.config.memory.stdTTL,
      checkperiod: this.config.memory.checkperiod,
      useClones: this.config.memory.useClones,
      maxKeys: this.config.memory.maxKeys
    });

    this.initializeRedis();
    this.setupEventHandlers();
  }

  private async initializeRedis(): Promise<void> {
    if (this.config.strategy === 'memory') {
      logger.info('Cache initialized in memory-only mode');
      return;
    }

    try {
      const redisConfig: any = {};
      
      if (this.config.redis?.url) {
        redisConfig.url = this.config.redis.url;
      } else {
        redisConfig.socket = {
          host: this.config.redis?.host,
          port: this.config.redis?.port
        };
        if (this.config.redis?.password) {
          redisConfig.password = this.config.redis.password;
        }
      }

      if (this.config.redis?.db) {
        redisConfig.database = this.config.redis.db;
      }

      this.redisClient = createClient(redisConfig);

      this.redisClient.on('error', (error) => {
        logger.error('Redis connection error', error, 'CACHE_ERROR');
        this.isRedisAvailable = false;
        this.metrics.errors++;
      });

      this.redisClient.on('connect', () => {
        logger.info('Redis connected successfully');
        this.isRedisAvailable = true;
      });

      this.redisClient.on('disconnect', () => {
        logger.warn('Redis disconnected');
        this.isRedisAvailable = false;
      });

      await this.redisClient.connect();
      
      // Test connection
      await this.redisClient.ping();
      logger.info('Cache initialized with Redis backend');
      
    } catch (error) {
      logger.warn('Redis initialization failed, falling back to memory cache', 'CACHE_WARNING', {
        error: error.message
      });
      this.isRedisAvailable = false;
      this.redisClient = null;
    }
  }

  private setupEventHandlers(): void {
    // Memory cache events
    this.memoryCache.on('set', (key, value) => {
      this.metrics.sets++;
      logger.debug(`Cache set: ${key}`, 'CACHE_SET', { key, size: JSON.stringify(value).length });
    });

    this.memoryCache.on('del', (key, value) => {
      this.metrics.deletes++;
      logger.debug(`Cache delete: ${key}`, 'CACHE_DELETE', { key });
    });

    this.memoryCache.on('expired', (key, value) => {
      logger.debug(`Cache expired: ${key}`, 'CACHE_EXPIRED', { key });
    });

    this.memoryCache.on('flush', () => {
      logger.debug('Cache flushed', 'CACHE_FLUSH');
    });

    // Periodic metrics logging
    setInterval(() => {
      this.logMetrics();
    }, 5 * 60 * 1000); // Every 5 minutes
  }

  async get<T>(key: string): Promise<T | null> {
    const startTime = Date.now();
    
    try {
      let value: T | null = null;

      // Try Redis first if available and strategy allows
      if (this.shouldUseRedis()) {
        try {
          const redisValue = await this.redisClient!.get(this.prefixKey(key));
          if (redisValue) {
            value = JSON.parse(redisValue);
            this.metrics.hits++;
            logger.debug(`Cache hit (Redis): ${key}`, 'CACHE_HIT', { source: 'redis' });
          }
        } catch (error) {
          logger.warn(`Redis get error for key ${key}`, 'CACHE_WARNING', { error: error.message });
          this.metrics.errors++;
        }
      }

      // Fallback to memory cache
      if (value === null) {
        value = this.memoryCache.get<T>(key) || null;
        if (value !== null) {
          this.metrics.hits++;
          logger.debug(`Cache hit (Memory): ${key}`, 'CACHE_HIT', { source: 'memory' });
        }
      }

      if (value === null) {
        this.metrics.misses++;
        logger.debug(`Cache miss: ${key}`, 'CACHE_MISS');
      }

      return value;
      
    } finally {
      this.updateResponseTime(Date.now() - startTime);
    }
  }

  async set<T>(key: string, value: T, ttl?: number): Promise<void> {
    const startTime = Date.now();
    
    try {
      const effectiveTTL = ttl || this.config.memory.stdTTL;

      // Set in Redis if available and strategy allows
      if (this.shouldUseRedis()) {
        try {
          const serializedValue = JSON.stringify(value);
          if (effectiveTTL > 0) {
            await this.redisClient!.setEx(this.prefixKey(key), effectiveTTL, serializedValue);
          } else {
            await this.redisClient!.set(this.prefixKey(key), serializedValue);
          }
          logger.debug(`Cache set (Redis): ${key}`, 'CACHE_SET', { 
            source: 'redis', 
            ttl: effectiveTTL,
            size: serializedValue.length 
          });
        } catch (error) {
          logger.warn(`Redis set error for key ${key}`, 'CACHE_WARNING', { error: error.message });
          this.metrics.errors++;
        }
      }

      // Always set in memory cache for hybrid strategy or as fallback
      if (this.config.strategy === 'memory' || this.config.strategy === 'hybrid' || !this.isRedisAvailable) {
        this.memoryCache.set(key, value, effectiveTTL > 0 ? effectiveTTL : undefined);
        logger.debug(`Cache set (Memory): ${key}`, 'CACHE_SET', { 
          source: 'memory', 
          ttl: effectiveTTL,
          size: JSON.stringify(value).length 
        });
      }

      this.metrics.sets++;
      
    } finally {
      this.updateResponseTime(Date.now() - startTime);
    }
  }

  async delete(key: string): Promise<void> {
    const startTime = Date.now();
    
    try {
      // Delete from Redis
      if (this.shouldUseRedis()) {
        try {
          await this.redisClient!.del(this.prefixKey(key));
        } catch (error) {
          logger.warn(`Redis delete error for key ${key}`, 'CACHE_WARNING', { error: error.message });
          this.metrics.errors++;
        }
      }

      // Delete from memory cache
      this.memoryCache.del(key);
      
      this.metrics.deletes++;
      logger.debug(`Cache delete: ${key}`, 'CACHE_DELETE');
      
    } finally {
      this.updateResponseTime(Date.now() - startTime);
    }
  }

  async clear(): Promise<void> {
    try {
      // Clear Redis
      if (this.shouldUseRedis()) {
        try {
          const keys = await this.redisClient!.keys(this.prefixKey('*'));
          if (keys.length > 0) {
            await this.redisClient!.del(keys);
          }
        } catch (error) {
          logger.warn('Redis clear error', 'CACHE_WARNING', { error: error.message });
          this.metrics.errors++;
        }
      }

      // Clear memory cache
      this.memoryCache.flushAll();
      
      logger.info('Cache cleared');
      
    } catch (error) {
      logger.error('Cache clear error', error, 'CACHE_ERROR');
      this.metrics.errors++;
    }
  }

  async invalidatePattern(pattern: string): Promise<void> {
    try {
      // Invalidate in Redis
      if (this.shouldUseRedis()) {
        try {
          const keys = await this.redisClient!.keys(this.prefixKey(pattern));
          if (keys.length > 0) {
            await this.redisClient!.del(keys);
          }
        } catch (error) {
          logger.warn(`Redis pattern invalidation error: ${pattern}`, 'CACHE_WARNING', { error: error.message });
          this.metrics.errors++;
        }
      }

      // Invalidate in memory cache (requires manual iteration)
      const memoryKeys = this.memoryCache.keys();
      const regex = new RegExp(pattern.replace(/\*/g, '.*'));
      
      for (const key of memoryKeys) {
        if (regex.test(key)) {
          this.memoryCache.del(key);
        }
      }
      
      logger.debug(`Cache pattern invalidated: ${pattern}`, 'CACHE_INVALIDATE', { pattern });
      
    } catch (error) {
      logger.error(`Cache pattern invalidation error: ${pattern}`, error, 'CACHE_ERROR');
      this.metrics.errors++;
    }
  }

  private shouldUseRedis(): boolean {
    return this.isRedisAvailable && 
           this.redisClient !== null && 
           (this.config.strategy === 'redis' || this.config.strategy === 'hybrid');
  }

  private prefixKey(key: string): string {
    const prefix = process.env.CACHE_KEY_PREFIX || 'heeko_qms';
    return `${prefix}:${key}`;
  }

  private updateResponseTime(duration: number): void {
    this.metrics.avgResponseTime = (this.metrics.avgResponseTime + duration) / 2;
  }

  private logMetrics(): void {
    const totalRequests = this.metrics.hits + this.metrics.misses;
    const hitRate = totalRequests > 0 ? (this.metrics.hits / totalRequests) * 100 : 0;
    
    this.metrics.memoryUsage = process.memoryUsage().heapUsed;
    
    logger.info('Cache metrics', 'CACHE_METRICS', {
      hitRate: `${hitRate.toFixed(2)}%`,
      totalRequests,
      hits: this.metrics.hits,
      misses: this.metrics.misses,
      sets: this.metrics.sets,
      deletes: this.metrics.deletes,
      errors: this.metrics.errors,
      avgResponseTime: `${this.metrics.avgResponseTime.toFixed(2)}ms`,
      memoryUsage: `${(this.metrics.memoryUsage / 1024 / 1024).toFixed(2)}MB`,
      redisAvailable: this.isRedisAvailable,
      strategy: this.config.strategy
    });
  }

  getMetrics(): CacheMetrics {
    return { ...this.metrics };
  }

  getStats(): any {
    const memoryStats = this.memoryCache.getStats();
    return {
      memory: memoryStats,
      redis: {
        available: this.isRedisAvailable,
        connected: this.redisClient?.isOpen || false
      },
      metrics: this.getMetrics(),
      config: {
        strategy: this.config.strategy,
        memoryTTL: this.config.memory.stdTTL,
        maxKeys: this.config.memory.maxKeys
      }
    };
  }

  async healthCheck(): Promise<boolean> {
    try {
      // Test memory cache
      const testKey = '__health_check__';
      const testValue = Date.now().toString();
      
      this.memoryCache.set(testKey, testValue, 5);
      const retrieved = this.memoryCache.get(testKey);
      this.memoryCache.del(testKey);
      
      if (retrieved !== testValue) {
        logger.error('Memory cache health check failed');
        return false;
      }

      // Test Redis if enabled
      if (this.shouldUseRedis()) {
        try {
          await this.redisClient!.ping();
        } catch (error) {
          logger.warn('Redis health check failed', 'CACHE_WARNING', { error: error.message });
          // Don't fail overall health check if Redis is down but memory cache works
        }
      }

      return true;
      
    } catch (error) {
      logger.error('Cache health check failed', error, 'CACHE_ERROR');
      return false;
    }
  }

  async disconnect(): Promise<void> {
    try {
      if (this.redisClient && this.redisClient.isOpen) {
        await this.redisClient.disconnect();
        logger.info('Redis client disconnected');
      }
      
      this.memoryCache.close();
      logger.info('Cache manager disconnected');
      
    } catch (error) {
      logger.error('Error disconnecting cache', error, 'CACHE_ERROR');
    }
  }
}

// Create singleton instance
const cacheManager = new CacheManager();

// Cache decorator for functions
export function cached(ttl: number = 600) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;
    
    descriptor.value = async function (...args: any[]) {
      const cacheKey = `${target.constructor.name}:${propertyName}:${JSON.stringify(args)}`;
      
      try {
        // Try to get from cache
        const cachedResult = await cacheManager.get(cacheKey);
        if (cachedResult !== null) {
          return cachedResult;
        }
        
        // Execute method and cache result
        const result = await method.apply(this, args);
        await cacheManager.set(cacheKey, result, ttl);
        return result;
        
      } catch (error) {
        logger.error(`Cache decorator error for ${propertyName}`, error);
        // Fallback to direct method call
        return await method.apply(this, args);
      }
    };
    
    return descriptor;
  };
}

export { cacheManager, CacheManager };
export type { CacheConfig, CacheMetrics };