import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';
import { db } from './db';
import { sql } from 'drizzle-orm';

interface Migration {
  version: string;
  name: string;
  sql: string;
  executed_at?: Date;
}

export class MigrationManager {
  private pool: Pool;
  
  constructor() {
    this.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
    });
  }

  async ensureMigrationsTable(): Promise<void> {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        executed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `);
  }

  async getExecutedMigrations(): Promise<string[]> {
    const result = await this.pool.query(
      'SELECT version FROM schema_migrations ORDER BY version'
    );
    return result.rows.map(row => row.version);
  }

  async loadMigrationFiles(): Promise<Migration[]> {
    const migrationsDir = path.join(process.cwd(), 'migrations');
    
    if (!fs.existsSync(migrationsDir)) {
      throw new Error('Migrations directory not found');
    }

    const files = fs.readdirSync(migrationsDir)
      .filter(file => file.endsWith('.sql'))
      .sort();

    const migrations: Migration[] = [];
    
    for (const file of files) {
      const filePath = path.join(migrationsDir, file);
      const sqlContent = fs.readFileSync(filePath, 'utf8');
      
      // Extract version from filename (e.g., "0001_initial_schema.sql" -> "0001")
      const version = file.split('_')[0];
      const name = file.replace('.sql', '').substring(5); // Remove version prefix
      
      migrations.push({
        version,
        name,
        sql: sqlContent
      });
    }

    return migrations;
  }

  async runMigration(migration: Migration): Promise<void> {
    const client = await this.pool.connect();
    
    try {
      await client.query('BEGIN');
      
      console.log(`Running migration ${migration.version}: ${migration.name}`);
      
      // Execute the migration SQL
      await client.query(migration.sql);
      
      // Record the migration as executed
      await client.query(
        'INSERT INTO schema_migrations (version, name) VALUES ($1, $2)',
        [migration.version, migration.name]
      );
      
      await client.query('COMMIT');
      console.log(`Migration ${migration.version} completed successfully`);
      
    } catch (error) {
      await client.query('ROLLBACK');
      console.error(`Migration ${migration.version} failed:`, error);
      throw error;
    } finally {
      client.release();
    }
  }

  async migrate(): Promise<void> {
    try {
      console.log('🚀 Starting database migration...');
      
      await this.ensureMigrationsTable();
      
      const executedMigrations = await this.getExecutedMigrations();
      const allMigrations = await this.loadMigrationFiles();
      
      const pendingMigrations = allMigrations.filter(
        migration => !executedMigrations.includes(migration.version)
      );

      if (pendingMigrations.length === 0) {
        console.log('✅ No pending migrations. Database is up to date.');
        return;
      }

      console.log(`📋 Found ${pendingMigrations.length} pending migrations:`);
      pendingMigrations.forEach(m => 
        console.log(`  - ${m.version}: ${m.name}`)
      );

      for (const migration of pendingMigrations) {
        await this.runMigration(migration);
      }

      console.log('✅ All migrations completed successfully!');
      
    } catch (error) {
      console.error('❌ Migration failed:', error);
      throw error;
    }
  }

  async rollback(targetVersion?: string): Promise<void> {
    // Simple rollback implementation
    // In production, you'd want more sophisticated rollback handling
    console.warn('⚠️  Rollback functionality not implemented yet');
    console.log('For now, please manually restore from database backup');
  }

  async status(): Promise<void> {
    try {
      await this.ensureMigrationsTable();
      
      const executedMigrations = await this.getExecutedMigrations();
      const allMigrations = await this.loadMigrationFiles();
      
      console.log('\n📊 Migration Status:');
      console.log('=====================');
      
      for (const migration of allMigrations) {
        const status = executedMigrations.includes(migration.version) ? '✅' : '⏳';
        console.log(`${status} ${migration.version}: ${migration.name}`);
      }
      
      const pending = allMigrations.length - executedMigrations.length;
      console.log(`\nExecuted: ${executedMigrations.length}`);
      console.log(`Pending: ${pending}`);
      
    } catch (error) {
      console.error('❌ Failed to get migration status:', error);
      throw error;
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

export const migrationManager = new MigrationManager();