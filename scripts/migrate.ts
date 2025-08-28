#!/usr/bin/env tsx

import { config } from 'dotenv';
import { migrationManager } from '../server/migrations';

// Load environment variables
config();

async function main() {
  const command = process.argv[2];
  
  if (!process.env.DATABASE_URL) {
    console.error('❌ DATABASE_URL environment variable is required');
    process.exit(1);
  }

  try {
    switch (command) {
      case 'up':
      case 'migrate':
        await migrationManager.migrate();
        break;
        
      case 'status':
        await migrationManager.status();
        break;
        
      case 'rollback':
        const targetVersion = process.argv[3];
        await migrationManager.rollback(targetVersion);
        break;
        
      default:
        console.log(`
🗄️  Heeko CE QMS - Database Migration Tool

Usage:
  npm run migrate up      - Run pending migrations
  npm run migrate status  - Show migration status
  npm run migrate rollback [version] - Rollback to version (not implemented)

Examples:
  npm run migrate up
  npm run migrate status
        `);
        break;
    }
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    await migrationManager.close();
    process.exit(0);
  }
}

main().catch(console.error);