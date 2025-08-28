# Heeko CE QMS Deployment Guide

## Quick Deploy to Vercel

### 1. Prerequisites
- [Vercel CLI](https://vercel.com/cli) installed: `npm i -g vercel`
- [Neon Database](https://neon.tech) account for PostgreSQL
- [Replit](https://replit.com) account for authentication

### 2. Database Setup
1. Create a Neon PostgreSQL database
2. Copy the connection string (format: `postgresql://user:pass@host/db?sslmode=require`)
3. Save this as `DATABASE_URL` environment variable

### 3. Authentication Setup
1. Create a Replit app for OAuth
2. Note your `REPL_ID` from the URL
3. Set redirect URI to your Vercel domain

### 4. Deploy Commands

```bash
# Login to Vercel
vercel login

# Deploy to Vercel
vercel --prod

# Set environment variables (do this in Vercel dashboard or CLI)
vercel env add DATABASE_URL
vercel env add SESSION_SECRET
vercel env add REPL_ID
vercel env add REPLIT_DOMAINS
```

### 5. Required Environment Variables

Set these in the Vercel dashboard under Project Settings > Environment Variables:

```
DATABASE_URL=postgresql://user:pass@host/db?sslmode=require
SESSION_SECRET=your-256-bit-secret-key
REPL_ID=your-repl-id
ISSUER_URL=https://replit.com/oidc
REPLIT_DOMAINS=your-app.vercel.app
NODE_ENV=production
```

### 6. Optional Environment Variables

```
# Redis (for better caching)
REDIS_URL=redis://your-redis-url

# Performance tuning
DB_POOL_MAX=10
QUERY_TIMEOUT=15000
CACHE_STRATEGY=hybrid

# Security (defaults are production-ready)
RATE_LIMIT_ENABLED=true
CSRF_ENABLED=true
```

## One-Click Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/your-username/heeko-qms&env=DATABASE_URL,SESSION_SECRET,REPL_ID,REPLIT_DOMAINS&project-name=heeko-qms&repository-name=heeko-qms)

## Manual Deployment Steps

### Step 1: Fork & Clone
```bash
git clone https://github.com/your-username/heeko-qms.git
cd heeko-qms
```

### Step 2: Install Dependencies
```bash
npm install
```

### Step 3: Environment Setup
Copy `.env.production` and fill in your values:
```bash
cp .env.production .env.local
# Edit .env.local with your actual values
```

### Step 4: Build & Test Locally
```bash
npm run build
npm run start
```

### Step 5: Deploy to Vercel
```bash
vercel --prod
```

### Step 6: Run Database Migrations
After deployment, run migrations:
```bash
vercel env ls  # Verify DATABASE_URL is set
# SSH into your deployment or use Vercel Functions to run migrations
```

## Post-Deployment Setup

### 1. Initialize the Application
Visit `https://your-app.vercel.app/api/init` to seed initial data.

### 2. Configure Settings
1. Login with Replit OAuth
2. Go to Settings page
3. Configure company information
4. Set up notification webhooks (optional)

### 3. Health Check
Visit `https://your-app.vercel.app/health` to verify deployment.

## Monitoring & Maintenance

### Performance Monitoring
- Built-in `/api/performance` endpoint
- Cache statistics at `/api/cache/stats`
- Health check at `/health`

### Logs
- Vercel provides automatic log aggregation
- Structured JSON logs for easy parsing
- Error tracking with stack traces

### Backup (Production)
For production deployments, set up automated backups:
1. Use Neon's built-in backup features
2. Set up periodic data exports
3. Configure off-site backup storage

## Troubleshooting

### Common Issues

**Database Connection Issues:**
```bash
# Check DATABASE_URL format
echo $DATABASE_URL
# Should be: postgresql://user:pass@host:5432/db?sslmode=require
```

**Authentication Issues:**
```bash
# Verify Replit configuration
# REPLIT_DOMAINS should match your Vercel domain exactly
```

**Build Failures:**
```bash
# Check Node.js version (should be 18+)
node --version

# Clear cache and rebuild
vercel --prod --force
```

### Support

- Check [Vercel Documentation](https://vercel.com/docs)
- Review [Neon Database Guides](https://neon.tech/docs)
- Medical device compliance questions: review BACKUP_AND_RECOVERY.md

## Security Considerations

- All environment variables are encrypted in Vercel
- HTTPS is enforced automatically
- Rate limiting is enabled by default
- CSRF protection is active
- Input sanitization prevents XSS/SQL injection
- Audit logging tracks all actions

## Compliance Features

- ISO 13485 quality management structure
- MDR Class I technical file generation
- GDPR data protection compliance
- Automated backup and disaster recovery
- Comprehensive audit trails
- Risk management (ISO 14971 compliant)