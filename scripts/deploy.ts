#!/usr/bin/env tsx

/**
 * Production Deployment Script for Heeko QMS
 * 
 * This script helps deploy the QMS to production with proper database setup
 */

import { db } from '../server/db/index.ts';
import { checkDatabaseConnection } from '../server/db/index.ts';

async function deployToProduction() {
  console.log('🚀 Starting Heeko QMS Production Deployment...\n');

  // Check environment
  if (!process.env.DATABASE_URL) {
    console.error('❌ DATABASE_URL environment variable is required');
    process.exit(1);
  }

  if (!process.env.VERCEL) {
    console.log('⚠️  VERCEL environment variable not set - ensure this is set in production');
  }

  // Check database connection
  console.log('🔗 Testing database connection...');
  const isConnected = await checkDatabaseConnection();
  
  if (!isConnected) {
    console.error('❌ Database connection failed. Check your DATABASE_URL');
    process.exit(1);
  }

  // Check if tables exist by trying to query one
  try {
    console.log('📊 Checking database schema...');
    const result = await db.query.users?.findFirst?.();
    console.log('✅ Database schema is ready');
  } catch (error) {
    console.error('❌ Database schema not found. Run migrations first:');
    console.error('   npx drizzle-kit migrate');
    process.exit(1);
  }

  // Check if seed data exists
  try {
    console.log('🌱 Checking seed data...');
    const risks = await db.query.riskRegister?.findMany?.() || [];
    
    if (risks.length === 0) {
      console.log('⚠️  No seed data found. Consider running:');
      console.log('   npx tsx scripts/seed.ts');
    } else {
      console.log(`✅ Found ${risks.length} risks in database`);
    }
  } catch (error) {
    console.log('⚠️  Could not check seed data');
  }

  console.log('\n🎉 Production deployment checks completed!');
  console.log('\nNext steps:');
  console.log('1. Deploy to Vercel: npx vercel --prod');
  console.log('2. Set environment variables in Vercel dashboard');
  console.log('3. Test the deployment: curl https://your-domain.vercel.app/api/risks');
  
  process.exit(0);
}

// Only run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  deployToProduction().catch((error) => {
    console.error('❌ Deployment check failed:', error);
    process.exit(1);
  });
}