import { z } from 'zod';

// Environment validation schema
const envSchema = z.object({
  // Core application
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().regex(/^\d+$/).transform(Number).default('4000'),
  
  // Database
  DATABASE_URL: z.string().url('DATABASE_URL must be a valid PostgreSQL connection string'),
  
  // Session & Security
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 characters long'),
  
  // Authentication (Replit OIDC)
  ISSUER_URL: z.string().url().optional(),
  REPL_ID: z.string().optional(),
  REPLIT_DOMAINS: z.string().optional(),
  
  // Supabase Authentication (for Heeko integration)
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  VITE_SUPABASE_URL: z.string().url().optional(),
  VITE_SUPABASE_ANON_KEY: z.string().optional(),
  
  // Security Configuration
  DEMO_MODE: z.string().transform(val => val === 'true').default('false'),
  ORIGIN: z.string().url().optional(),
  ALLOWED_ORIGINS: z.string().optional(),
  
  // Rate Limiting
  RATE_LIMIT_GENERAL: z.string().regex(/^\d+$/).transform(Number).default('100'),
  RATE_LIMIT_AUTH: z.string().regex(/^\d+$/).transform(Number).default('10'),
  RATE_LIMIT_API: z.string().regex(/^\d+$/).transform(Number).default('60'),
  
  // Caching (Redis)
  REDIS_URL: z.string().url().optional(),
  REDIS_HOST: z.string().optional(),
  REDIS_PORT: z.string().regex(/^\d+$/).transform(Number).optional(),
  REDIS_PASSWORD: z.string().optional(),
  
  // Observability
  SENTRY_DSN: z.string().url().optional(),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
  MONITORING_WEBHOOK_URL: z.string().url().optional(),
  SLACK_WEBHOOK_URL: z.string().url().optional(),
  
  // Deployment
  VERCEL: z.string().optional(),
  VERCEL_ENV: z.enum(['development', 'preview', 'production']).optional(),
  
  // Feature Flags
  ENABLE_CSRF: z.string().transform(val => val !== 'false').default('true'),
  ENABLE_RATE_LIMITING: z.string().transform(val => val !== 'false').default('true'),
  ENABLE_COMPRESSION: z.string().transform(val => val !== 'false').default('true'),
});

// Validate environment variables at startup
function validateEnvironment() {
  try {
    return envSchema.parse(process.env);
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error('❌ Environment validation failed:');
      error.errors.forEach(err => {
        console.error(`  • ${err.path.join('.')}: ${err.message}`);
      });
      
      // Show example environment configuration
      console.error('\n📋 Example .env configuration:');
      console.error('NODE_ENV=production');
      console.error('DATABASE_URL=postgresql://user:pass@localhost:5432/db');
      console.error('SESSION_SECRET=your-32-character-secret-key-here');
      console.error('DEMO_MODE=false');
      console.error('SENTRY_DSN=https://your-sentry-dsn');
      console.error('LOG_LEVEL=info');
      
      process.exit(1);
    }
    throw error;
  }
}

// Export validated environment
export const env = validateEnvironment();

// Type-safe environment variables
export type Environment = z.infer<typeof envSchema>;

// Helper functions
export const isDevelopment = () => env.NODE_ENV === 'development';
export const isProduction = () => env.NODE_ENV === 'production';
export const isTest = () => env.NODE_ENV === 'test';
export const isDemoMode = () => env.DEMO_MODE;

// Redis configuration helper
export const getRedisConfig = () => {
  if (env.REDIS_URL) {
    return { url: env.REDIS_URL };
  }
  
  if (env.REDIS_HOST) {
    return {
      host: env.REDIS_HOST,
      port: env.REDIS_PORT || 6379,
      password: env.REDIS_PASSWORD,
    };
  }
  
  return null;
};

// Database SSL configuration helper
export const getDatabaseConfig = () => {
  const url = env.DATABASE_URL;
  
  // In production, ensure SSL is enabled
  if (isProduction() && !url.includes('sslmode')) {
    console.warn('⚠️  Production database should use SSL. Consider adding ?sslmode=require to DATABASE_URL');
  }
  
  return {
    url,
    ssl: isProduction() && !url.includes('localhost') && !url.includes('127.0.0.1'),
  };
};

// CORS origins helper
export const getAllowedOrigins = () => {
  if (env.ALLOWED_ORIGINS) {
    return env.ALLOWED_ORIGINS.split(',').map(origin => origin.trim());
  }
  
  const origins = ['http://localhost:3000', 'http://localhost:4000'];
  
  if (env.ORIGIN) {
    origins.push(env.ORIGIN);
  }
  
  // Add Vercel domains if in production
  if (isProduction() && env.VERCEL) {
    origins.push('https://heeko-qms.vercel.app');
  }
  
  return origins;
};

// Validate critical security requirements
export const validateSecurityRequirements = () => {
  const issues: string[] = [];
  
  // Session secret strength check
  if (env.SESSION_SECRET.length < 32) {
    issues.push('SESSION_SECRET should be at least 32 characters long');
  }
  
  // Production-specific checks
  if (isProduction()) {
    if (isDemoMode()) {
      issues.push('DEMO_MODE should be false in production');
    }
    
    if (!env.SENTRY_DSN) {
      issues.push('SENTRY_DSN should be configured for production error tracking');
    }
    
    if (!env.DATABASE_URL.includes('ssl')) {
      issues.push('Production database should use SSL connections');
    }
  }
  
  // Authentication configuration check
  const hasReplicAuth = env.ISSUER_URL && env.REPL_ID && env.REPLIT_DOMAINS;
  const hasSupabaseAuth = env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  
  if (!hasReplicAuth && !hasSupabaseAuth && !isDemoMode()) {
    issues.push('Either Replit OIDC, Supabase, or DEMO_MODE must be configured');
  }
  
  if (issues.length > 0) {
    console.warn('⚠️  Security validation warnings:');
    issues.forEach(issue => console.warn(`  • ${issue}`));
  }
  
  return issues;
};

// Log environment configuration (without secrets)
export const logEnvironmentInfo = () => {
  console.log('🔧 Environment Configuration:');
  console.log(`  • Mode: ${env.NODE_ENV}`);
  console.log(`  • Port: ${env.PORT}`);
  console.log(`  • Demo Mode: ${isDemoMode()}`);
  console.log(`  • Database: ${env.DATABASE_URL.split('@')[1] || 'configured'}`);
  console.log(`  • Redis: ${getRedisConfig() ? 'configured' : 'disabled'}`);
  console.log(`  • Sentry: ${env.SENTRY_DSN ? 'configured' : 'disabled'}`);
  console.log(`  • Log Level: ${env.LOG_LEVEL}`);
  console.log(`  • CSRF Protection: ${env.ENABLE_CSRF}`);
  console.log(`  • Rate Limiting: ${env.ENABLE_RATE_LIMITING}`);
  console.log(`  • Compression: ${env.ENABLE_COMPRESSION}`);
  
  const securityIssues = validateSecurityRequirements();
  if (securityIssues.length === 0) {
    console.log('✅ Security validation passed');
  }
};