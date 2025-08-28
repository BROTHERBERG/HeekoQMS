import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, PoolConfig } from 'pg';
import { logger } from './logger';
import { cacheManager, cached } from './cache';
import { sql } from 'drizzle-orm';

interface QueryPerformanceMetrics {
  queryCount: number;
  totalExecutionTime: number;
  averageExecutionTime: number;
  slowQueries: number;
  cachedQueries: number;
  failedQueries: number;
  connectionPoolStats: {
    totalConnections: number;
    idleConnections: number;
    waitingClients: number;
  };
}

interface DatabaseOptimizationConfig {
  connectionPool: {
    max: number;
    min: number;
    idleTimeoutMillis: number;
    connectionTimeoutMillis: number;
    maxUses: number;
    allowExitOnIdle: boolean;
  };
  queryOptimization: {
    slowQueryThreshold: number;
    enableQueryCache: boolean;
    queryTimeout: number;
    maxQueryComplexity: number;
  };
  indexOptimization: {
    autoAnalyze: boolean;
    maintenanceSchedule: string;
  };
}

class DatabaseOptimizer {
  private pool: Pool;
  private db: any;
  private metrics: QueryPerformanceMetrics;
  private config: DatabaseOptimizationConfig;
  private slowQueryLog: Array<{ query: string; duration: number; timestamp: Date }> = [];

  constructor() {
    this.config = {
      connectionPool: {
        max: parseInt(process.env.DB_POOL_MAX || '20'),
        min: parseInt(process.env.DB_POOL_MIN || '2'),
        idleTimeoutMillis: parseInt(process.env.DB_IDLE_TIMEOUT || '30000'),
        connectionTimeoutMillis: parseInt(process.env.DB_CONNECT_TIMEOUT || '10000'),
        maxUses: parseInt(process.env.DB_MAX_USES || '7500'),
        allowExitOnIdle: process.env.NODE_ENV !== 'production'
      },
      queryOptimization: {
        slowQueryThreshold: parseInt(process.env.SLOW_QUERY_THRESHOLD || '1000'),
        enableQueryCache: process.env.ENABLE_QUERY_CACHE !== 'false',
        queryTimeout: parseInt(process.env.QUERY_TIMEOUT || '30000'),
        maxQueryComplexity: parseInt(process.env.MAX_QUERY_COMPLEXITY || '1000')
      },
      indexOptimization: {
        autoAnalyze: process.env.AUTO_ANALYZE !== 'false',
        maintenanceSchedule: process.env.MAINTENANCE_SCHEDULE || '0 2 * * 0' // Weekly at 2 AM
      }
    };

    this.metrics = {
      queryCount: 0,
      totalExecutionTime: 0,
      averageExecutionTime: 0,
      slowQueries: 0,
      cachedQueries: 0,
      failedQueries: 0,
      connectionPoolStats: {
        totalConnections: 0,
        idleConnections: 0,
        waitingClients: 0
      }
    };

    this.initializeDatabase();
    this.setupMonitoring();
  }

  private initializeDatabase(): void {
    const poolConfig: PoolConfig = {
      connectionString: process.env.DATABASE_URL,
      ...this.config.connectionPool,
      // Additional performance optimizations
      statement_timeout: this.config.queryOptimization.queryTimeout,
      query_timeout: this.config.queryOptimization.queryTimeout,
      application_name: 'heeko_qms',
      // Connection-level optimizations
      options: '-c default_transaction_isolation=read_committed -c timezone=UTC'
    };

    this.pool = new Pool(poolConfig);
    this.db = drizzle(this.pool);

    // Pool event handlers
    this.pool.on('connect', (client) => {
      logger.debug('Database client connected');
      this.updateConnectionStats();
    });

    this.pool.on('remove', (client) => {
      logger.debug('Database client removed');
      this.updateConnectionStats();
    });

    this.pool.on('error', (err, client) => {
      logger.error('Database pool error', err, 'DB_POOL_ERROR');
      this.metrics.failedQueries++;
    });

    logger.info('Database optimizer initialized', 'DB_OPTIMIZER', {
      poolConfig: {
        max: poolConfig.max,
        min: poolConfig.min,
        idleTimeout: poolConfig.idleTimeoutMillis
      }
    });
  }

  private setupMonitoring(): void {
    // Query monitoring wrapper
    const originalQuery = this.pool.query.bind(this.pool);
    
    this.pool.query = async (text: any, params?: any) => {
      const startTime = Date.now();
      const queryText = typeof text === 'string' ? text : text.text || '';
      
      try {
        // Check query complexity before execution
        this.validateQueryComplexity(queryText);
        
        const result = await originalQuery(text, params);
        const duration = Date.now() - startTime;
        
        this.recordQueryMetrics(queryText, duration, true);
        
        return result;
        
      } catch (error) {
        const duration = Date.now() - startTime;
        this.recordQueryMetrics(queryText, duration, false);
        
        logger.error('Database query failed', error, 'DB_QUERY_ERROR', {
          query: queryText.substring(0, 200),
          duration,
          params: params ? JSON.stringify(params).substring(0, 100) : undefined
        });
        
        throw error;
      }
    };

    // Periodic metrics logging
    setInterval(() => {
      this.logMetrics();
    }, 60000); // Every minute

    // Auto-maintenance scheduling
    if (this.config.indexOptimization.autoAnalyze) {
      this.scheduleMaintenanceTasks();
    }
  }

  private validateQueryComplexity(query: string): void {
    const complexity = this.calculateQueryComplexity(query);
    
    if (complexity > this.config.queryOptimization.maxQueryComplexity) {
      logger.warn('High complexity query detected', 'DB_COMPLEXITY_WARNING', {
        complexity,
        query: query.substring(0, 200),
        threshold: this.config.queryOptimization.maxQueryComplexity
      });
    }
  }

  private calculateQueryComplexity(query: string): number {
    let complexity = 0;
    const queryUpper = query.toUpperCase();
    
    // Basic complexity scoring
    complexity += (queryUpper.match(/JOIN/g) || []).length * 10;
    complexity += (queryUpper.match(/SUBQUERY|EXISTS|IN \(/g) || []).length * 15;
    complexity += (queryUpper.match(/GROUP BY/g) || []).length * 5;
    complexity += (queryUpper.match(/ORDER BY/g) || []).length * 3;
    complexity += (queryUpper.match(/DISTINCT/g) || []).length * 8;
    complexity += (queryUpper.match(/UNION/g) || []).length * 12;
    
    return complexity;
  }

  private recordQueryMetrics(query: string, duration: number, success: boolean): void {
    this.metrics.queryCount++;
    this.metrics.totalExecutionTime += duration;
    this.metrics.averageExecutionTime = this.metrics.totalExecutionTime / this.metrics.queryCount;

    if (!success) {
      this.metrics.failedQueries++;
    }

    if (duration > this.config.queryOptimization.slowQueryThreshold) {
      this.metrics.slowQueries++;
      this.slowQueryLog.push({
        query: query.substring(0, 500),
        duration,
        timestamp: new Date()
      });

      // Keep only recent slow queries
      if (this.slowQueryLog.length > 100) {
        this.slowQueryLog.shift();
      }

      logger.warn('Slow query detected', 'DB_SLOW_QUERY', {
        duration,
        query: query.substring(0, 200),
        threshold: this.config.queryOptimization.slowQueryThreshold
      });
    }
  }

  private updateConnectionStats(): void {
    this.metrics.connectionPoolStats = {
      totalConnections: this.pool.totalCount,
      idleConnections: this.pool.idleCount,
      waitingClients: this.pool.waitingCount
    };
  }

  private logMetrics(): void {
    this.updateConnectionStats();
    
    const querySuccessRate = this.metrics.queryCount > 0 
      ? ((this.metrics.queryCount - this.metrics.failedQueries) / this.metrics.queryCount) * 100 
      : 0;

    logger.info('Database performance metrics', 'DB_METRICS', {
      queries: {
        total: this.metrics.queryCount,
        avgDuration: `${this.metrics.averageExecutionTime.toFixed(2)}ms`,
        slowQueries: this.metrics.slowQueries,
        failedQueries: this.metrics.failedQueries,
        successRate: `${querySuccessRate.toFixed(2)}%`,
        cachedQueries: this.metrics.cachedQueries
      },
      connectionPool: this.metrics.connectionPoolStats,
      recentSlowQueries: this.slowQueryLog.slice(-5).map(q => ({
        duration: q.duration,
        query: q.query.substring(0, 100)
      }))
    });
  }

  // Optimized query methods with caching
  @cached(300) // Cache for 5 minutes
  async getOptimizedRisks(filters?: any): Promise<any[]> {
    const query = sql`
      SELECT r.*, u.name as owner_name 
      FROM risk_register r 
      LEFT JOIN users u ON r.owner = u.id 
      WHERE (${filters?.status ? sql`r.status = ${filters.status}` : sql`TRUE`})
        AND (${filters?.severity ? sql`r.severity = ${filters.severity}` : sql`TRUE`})
      ORDER BY 
        CASE WHEN r.status = 'Open' THEN 1 ELSE 2 END,
        r.initial_score DESC,
        r.created_at DESC
      LIMIT ${filters?.limit || 50}
      OFFSET ${filters?.offset || 0}
    `;

    const startTime = Date.now();
    const result = await this.db.execute(query);
    const duration = Date.now() - startTime;

    this.recordQueryMetrics(query.toString(), duration, true);
    return result.rows;
  }

  @cached(600) // Cache for 10 minutes
  async getKPIs(): Promise<any> {
    // Optimized KPI query with single database hit
    const query = sql`
      WITH risk_stats AS (
        SELECT 
          COUNT(*) FILTER (WHERE status = 'Open' AND (initial_score >= 15 OR residual_score >= 12)) as open_high_risks,
          COUNT(*) as total_risks
      ),
      incident_stats AS (
        SELECT 
          COUNT(*) FILTER (WHERE status != 'Closed' AND capa_deadline < NOW()) as overdue_capas,
          COUNT(*) as total_incidents
      ),
      release_stats AS (
        SELECT 
          COUNT(*) FILTER (WHERE quality_gate = false) as pending_approvals,
          COUNT(*) as total_releases
      ),
      disclaimer_stats AS (
        SELECT 
          COUNT(*) FILTER (WHERE 
            (created_at < NOW() - INTERVAL '6 months' AND updated_at < NOW() - INTERVAL '6 months')
            OR active = false
          ) as docs_to_review
      )
      SELECT 
        COALESCE(r.open_high_risks, 0) as open_high_risks,
        COALESCE(i.overdue_capas, 0) as overdue_capas,
        COALESCE(rel.pending_approvals, 0) as pending_approvals,
        COALESCE(d.docs_to_review, 0) as docs_to_review
      FROM risk_stats r
      CROSS JOIN incident_stats i
      CROSS JOIN release_stats rel
      CROSS JOIN disclaimer_stats d
    `;

    const result = await this.db.execute(query);
    return result.rows[0];
  }

  // Database maintenance operations
  async runMaintenance(): Promise<void> {
    logger.info('Starting database maintenance', 'DB_MAINTENANCE');

    try {
      // Update table statistics
      await this.updateTableStatistics();
      
      // Reindex if needed
      await this.optimizeIndexes();
      
      // Clean up old data
      await this.cleanupOldData();
      
      // Vacuum analyze
      await this.vacuumAnalyze();
      
      logger.info('Database maintenance completed', 'DB_MAINTENANCE_COMPLETE');
      
    } catch (error) {
      logger.error('Database maintenance failed', error, 'DB_MAINTENANCE_ERROR');
      throw error;
    }
  }

  private async updateTableStatistics(): Promise<void> {
    const tables = [
      'risk_register', 'test_cases', 'releases', 'incidents_capa',
      'pms_feedback', 'gdpr_register', 'dpia', 'advisory_meetings',
      'disclaimers_ifu', 'intended_use', 'users', 'settings'
    ];

    for (const table of tables) {
      try {
        await this.pool.query(`ANALYZE ${table}`);
        logger.debug(`Updated statistics for table: ${table}`);
      } catch (error) {
        logger.warn(`Failed to update statistics for table: ${table}`, 'DB_ANALYZE_WARNING', {
          table,
          error: error.message
        });
      }
    }
  }

  private async optimizeIndexes(): Promise<void> {
    // Check for missing indexes on frequently queried columns
    const indexChecks = [
      {
        table: 'risk_register',
        columns: ['status', 'severity', 'owner', 'created_at'],
        indexName: 'idx_risk_register_status_severity'
      },
      {
        table: 'test_cases',
        columns: ['result', 'release_id', 'created_at'],
        indexName: 'idx_test_cases_result_release'
      },
      {
        table: 'incidents_capa',
        columns: ['status', 'severity', 'capa_deadline'],
        indexName: 'idx_incidents_status_deadline'
      },
      {
        table: 'releases',
        columns: ['quality_gate', 'created_at'],
        indexName: 'idx_releases_quality_gate'
      }
    ];

    for (const check of indexChecks) {
      try {
        // Check if index exists
        const indexExists = await this.pool.query(`
          SELECT indexname 
          FROM pg_indexes 
          WHERE tablename = $1 AND indexname = $2
        `, [check.table, check.indexName]);

        if (indexExists.rows.length === 0) {
          // Create index if it doesn't exist
          const createIndexQuery = `
            CREATE INDEX CONCURRENTLY ${check.indexName} 
            ON ${check.table} (${check.columns.join(', ')})
          `;
          
          await this.pool.query(createIndexQuery);
          logger.info(`Created index: ${check.indexName}`, 'DB_INDEX_CREATED');
        }
      } catch (error) {
        logger.warn(`Failed to create index: ${check.indexName}`, 'DB_INDEX_WARNING', {
          indexName: check.indexName,
          error: error.message
        });
      }
    }
  }

  private async cleanupOldData(): Promise<void> {
    const retentionDays = parseInt(process.env.DATA_RETENTION_DAYS || '365');
    const cutoffDate = new Date(Date.now() - (retentionDays * 24 * 60 * 60 * 1000));

    // Clean up old audit logs (if implemented)
    try {
      const result = await this.pool.query(`
        DELETE FROM audit_logs 
        WHERE created_at < $1 
        AND action NOT IN ('USER_LOGIN', 'CRITICAL_INCIDENT', 'BACKUP_CREATED')
      `, [cutoffDate]);

      if (result.rowCount && result.rowCount > 0) {
        logger.info(`Cleaned up ${result.rowCount} old audit log entries`, 'DB_CLEANUP');
      }
    } catch (error) {
      // Table might not exist yet
      logger.debug('Audit logs table not found, skipping cleanup');
    }

    // Clean up old temporary data
    try {
      await this.pool.query(`
        DELETE FROM temp_data 
        WHERE created_at < NOW() - INTERVAL '24 hours'
      `);
    } catch (error) {
      // Table might not exist
    }
  }

  private async vacuumAnalyze(): Promise<void> {
    const tables = [
      'risk_register', 'test_cases', 'releases', 'incidents_capa',
      'pms_feedback', 'users'
    ];

    for (const table of tables) {
      try {
        await this.pool.query(`VACUUM ANALYZE ${table}`);
        logger.debug(`Vacuumed and analyzed table: ${table}`);
      } catch (error) {
        logger.warn(`Failed to vacuum table: ${table}`, 'DB_VACUUM_WARNING', {
          table,
          error: error.message
        });
      }
    }
  }

  private scheduleMaintenanceTasks(): void {
    // Schedule weekly maintenance
    const maintenanceInterval = 7 * 24 * 60 * 60 * 1000; // 7 days
    
    setInterval(async () => {
      try {
        await this.runMaintenance();
      } catch (error) {
        logger.error('Scheduled maintenance failed', error, 'DB_MAINTENANCE_ERROR');
      }
    }, maintenanceInterval);

    logger.info('Database maintenance scheduled', 'DB_MAINTENANCE_SCHEDULED', {
      interval: '7 days'
    });
  }

  // Query plan analysis
  async explainQuery(query: string, params?: any[]): Promise<any> {
    try {
      const explainQuery = `EXPLAIN (ANALYZE, COSTS, VERBOSE, BUFFERS, FORMAT JSON) ${query}`;
      const result = await this.pool.query(explainQuery, params);
      return result.rows[0]['QUERY PLAN'][0];
    } catch (error) {
      logger.error('Query explain failed', error, 'DB_EXPLAIN_ERROR');
      throw error;
    }
  }

  // Connection health check
  async healthCheck(): Promise<boolean> {
    try {
      const result = await this.pool.query('SELECT 1 as health_check');
      return result.rows[0].health_check === 1;
    } catch (error) {
      logger.error('Database health check failed', error, 'DB_HEALTH_ERROR');
      return false;
    }
  }

  getMetrics(): QueryPerformanceMetrics {
    this.updateConnectionStats();
    return { ...this.metrics };
  }

  getSlowQueries(limit: number = 10): Array<any> {
    return this.slowQueryLog.slice(-limit);
  }

  async getConnectionStats(): Promise<any> {
    try {
      const result = await this.pool.query(`
        SELECT 
          state,
          COUNT(*) as count
        FROM pg_stat_activity 
        WHERE datname = current_database()
        GROUP BY state
      `);

      return {
        pool: this.metrics.connectionPoolStats,
        active: result.rows
      };
    } catch (error) {
      logger.error('Failed to get connection stats', error);
      return { pool: this.metrics.connectionPoolStats };
    }
  }

  async disconnect(): Promise<void> {
    try {
      await this.pool.end();
      logger.info('Database pool disconnected');
    } catch (error) {
      logger.error('Error disconnecting database pool', error);
    }
  }
}

// Create singleton instance
const dbOptimizer = new DatabaseOptimizer();

export { dbOptimizer, DatabaseOptimizer };
export type { QueryPerformanceMetrics, DatabaseOptimizationConfig };