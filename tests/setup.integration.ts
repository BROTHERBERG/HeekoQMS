import { beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';

// Test database configuration
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgresql://test:test@localhost:5432/heeko_qms_test';

let testPool: Pool;
let testDb: any;

// Setup test database connection
beforeAll(async () => {
  // Create test database pool
  testPool = new Pool({
    connectionString: TEST_DATABASE_URL,
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  });

  testDb = drizzle(testPool);

  try {
    // Run migrations on test database
    const migrationsFolder = path.join(process.cwd(), 'migrations');
    if (fs.existsSync(migrationsFolder)) {
      await migrate(testDb, { migrationsFolder });
    }
  } catch (error) {
    console.warn('Migration failed (this is expected if using in-memory DB):', error);
  }
});

// Clean up after all tests
afterAll(async () => {
  if (testPool) {
    await testPool.end();
  }
});

// Clean up before each test
beforeEach(async () => {
  if (testDb) {
    try {
      // Clean up test data before each test
      // This is a simple approach - in production you might want more sophisticated cleanup
      await testPool.query('BEGIN');
      
      // Disable foreign key checks temporarily
      await testPool.query('SET session_replication_role = replica');
      
      // Truncate all tables (except migrations)
      const tables = [
        'advisory_meetings',
        'dpia',
        'gdpr_register',
        'pms_feedback',
        'incidents_capa',
        'test_cases',
        'releases',
        'disclaimers_ifu',
        'risk_register',
        'intended_use',
        'settings',
        'users'
      ];
      
      for (const table of tables) {
        await testPool.query(`TRUNCATE TABLE ${table} CASCADE`);
      }
      
      // Re-enable foreign key checks
      await testPool.query('SET session_replication_role = DEFAULT');
      
      await testPool.query('COMMIT');
    } catch (error) {
      await testPool.query('ROLLBACK');
      console.warn('Database cleanup failed:', error);
    }
  }
});

// Rollback any open transactions after each test
afterEach(async () => {
  if (testPool) {
    try {
      await testPool.query('ROLLBACK');
    } catch (error) {
      // Ignore rollback errors
    }
  }
});

// Export test database for use in tests
export { testDb, testPool };

// Mock external services in integration tests
process.env.NODE_ENV = 'test';
process.env.MONITORING_WEBHOOK_URL = undefined;
process.env.SLACK_WEBHOOK_URL = undefined;