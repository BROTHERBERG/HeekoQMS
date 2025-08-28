#!/usr/bin/env tsx

/**
 * Disaster Recovery System for Heeko QMS
 * Handles system restoration, data validation, and recovery procedures
 * Usage: npm run disaster-recovery [--check] [--restore] [--validate]
 */

import { execSync, spawn } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { logger } from '../../server/logger';
import { DatabaseBackupManager } from './backup-database';

interface RecoveryPlan {
  priority: 'critical' | 'high' | 'medium' | 'low';
  estimatedRTO: number; // Recovery Time Objective in minutes
  estimatedRPO: number; // Recovery Point Objective in minutes
  dependencies: string[];
  procedures: RecoveryProcedure[];
}

interface RecoveryProcedure {
  id: string;
  name: string;
  description: string;
  automated: boolean;
  estimatedTime: number;
  prerequisites: string[];
  steps: RecoveryStep[];
}

interface RecoveryStep {
  id: string;
  description: string;
  command?: string;
  validation?: string;
  rollbackCommand?: string;
  criticalSuccess: boolean;
}

interface SystemHealth {
  database: 'healthy' | 'degraded' | 'failed';
  application: 'healthy' | 'degraded' | 'failed';
  storage: 'healthy' | 'degraded' | 'failed';
  network: 'healthy' | 'degraded' | 'failed';
  backups: 'healthy' | 'degraded' | 'failed';
  security: 'healthy' | 'degraded' | 'failed';
  overallStatus: 'operational' | 'degraded' | 'critical' | 'down';
  lastChecked: string;
  issues: string[];
  recommendations: string[];
}

class DisasterRecoveryManager {
  private backupManager: DatabaseBackupManager;
  private recoveryPlans: Map<string, RecoveryPlan>;

  constructor() {
    this.backupManager = new DatabaseBackupManager();
    this.recoveryPlans = this.initializeRecoveryPlans();
  }

  private initializeRecoveryPlans(): Map<string, RecoveryPlan> {
    const plans = new Map<string, RecoveryPlan>();

    // Database Recovery Plan
    plans.set('database-recovery', {
      priority: 'critical',
      estimatedRTO: 30, // 30 minutes
      estimatedRPO: 60,  // 1 hour max data loss
      dependencies: ['backup-verification', 'database-connectivity'],
      procedures: [
        {
          id: 'db-restore',
          name: 'Database Restoration',
          description: 'Restore database from latest verified backup',
          automated: true,
          estimatedTime: 20,
          prerequisites: ['verified-backup-available'],
          steps: [
            {
              id: 'stop-services',
              description: 'Stop application services',
              command: 'npm run stop-services',
              criticalSuccess: true
            },
            {
              id: 'backup-current',
              description: 'Create emergency backup of current state',
              command: 'npm run backup:emergency',
              criticalSuccess: false
            },
            {
              id: 'restore-database',
              description: 'Restore from backup',
              command: 'npm run restore:database',
              validation: 'npm run validate:database-integrity',
              criticalSuccess: true
            },
            {
              id: 'migrate-schema',
              description: 'Apply any pending migrations',
              command: 'npm run db:migrate',
              validation: 'npm run db:status',
              criticalSuccess: true
            },
            {
              id: 'validate-data',
              description: 'Validate critical QMS data integrity',
              command: 'npm run validate:qms-data',
              criticalSuccess: true
            },
            {
              id: 'restart-services',
              description: 'Restart application services',
              command: 'npm run start-services',
              validation: 'npm run health-check',
              criticalSuccess: true
            }
          ]
        }
      ]
    });

    // Application Recovery Plan
    plans.set('application-recovery', {
      priority: 'critical',
      estimatedRTO: 15,
      estimatedRPO: 0,
      dependencies: ['database-health', 'storage-health'],
      procedures: [
        {
          id: 'app-restore',
          name: 'Application Service Recovery',
          description: 'Restore application services and validate functionality',
          automated: true,
          estimatedTime: 10,
          prerequisites: ['database-operational'],
          steps: [
            {
              id: 'clear-cache',
              description: 'Clear application cache',
              command: 'npm run cache:clear',
              criticalSuccess: false
            },
            {
              id: 'restart-app',
              description: 'Restart application',
              command: 'npm run restart',
              validation: 'curl -f http://localhost:3000/health',
              criticalSuccess: true
            },
            {
              id: 'validate-endpoints',
              description: 'Validate critical API endpoints',
              command: 'npm run validate:api-endpoints',
              criticalSuccess: true
            },
            {
              id: 'validate-auth',
              description: 'Validate authentication system',
              command: 'npm run validate:auth-system',
              criticalSuccess: true
            }
          ]
        }
      ]
    });

    // Security Recovery Plan
    plans.set('security-recovery', {
      priority: 'critical',
      estimatedRTO: 10,
      estimatedRPO: 0,
      dependencies: [],
      procedures: [
        {
          id: 'security-restore',
          name: 'Security System Recovery',
          description: 'Restore and validate security systems',
          automated: true,
          estimatedTime: 5,
          prerequisites: [],
          steps: [
            {
              id: 'rotate-secrets',
              description: 'Rotate all security keys and secrets',
              command: 'npm run security:rotate-secrets',
              criticalSuccess: true
            },
            {
              id: 'validate-encryption',
              description: 'Validate encryption systems',
              command: 'npm run validate:encryption',
              criticalSuccess: true
            },
            {
              id: 'audit-security',
              description: 'Run security audit',
              command: 'npm run security:audit',
              criticalSuccess: true
            }
          ]
        }
      ]
    });

    return plans;
  }

  async performSystemHealthCheck(): Promise<SystemHealth> {
    logger.info('Starting comprehensive system health check');

    const health: SystemHealth = {
      database: 'healthy',
      application: 'healthy',
      storage: 'healthy',
      network: 'healthy',
      backups: 'healthy',
      security: 'healthy',
      overallStatus: 'operational',
      lastChecked: new Date().toISOString(),
      issues: [],
      recommendations: []
    };

    try {
      // Check database connectivity and integrity
      health.database = await this.checkDatabaseHealth();
      
      // Check application health
      health.application = await this.checkApplicationHealth();
      
      // Check storage systems
      health.storage = await this.checkStorageHealth();
      
      // Check network connectivity
      health.network = await this.checkNetworkHealth();
      
      // Check backup systems
      health.backups = await this.checkBackupHealth();
      
      // Check security systems
      health.security = await this.checkSecurityHealth();

      // Determine overall status
      const componentStates = [
        health.database, health.application, health.storage,
        health.network, health.backups, health.security
      ];

      if (componentStates.some(state => state === 'failed')) {
        health.overallStatus = 'critical';
      } else if (componentStates.some(state => state === 'degraded')) {
        health.overallStatus = 'degraded';
      } else {
        health.overallStatus = 'operational';
      }

      logger.info(`System health check completed: ${health.overallStatus}`);
      return health;

    } catch (error) {
      logger.error('System health check failed', error);
      health.overallStatus = 'down';
      health.issues.push(`Health check failed: ${error.message}`);
      return health;
    }
  }

  private async checkDatabaseHealth(): Promise<'healthy' | 'degraded' | 'failed'> {
    try {
      // Check database connectivity
      const { Pool } = await import('pg');
      const pool = new Pool({ connectionString: process.env.DATABASE_URL });
      
      await pool.query('SELECT 1');
      
      // Check critical tables exist
      const tablesResult = await pool.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_type = 'BASE TABLE'
      `);
      
      const requiredTables = [
        'users', 'risk_register', 'releases', 'incidents_capa'
      ];
      
      const existingTables = tablesResult.rows.map(row => row.table_name);
      const missingTables = requiredTables.filter(table => !existingTables.includes(table));
      
      await pool.end();
      
      if (missingTables.length > 0) {
        logger.warn(`Missing critical tables: ${missingTables.join(', ')}`);
        return 'degraded';
      }
      
      return 'healthy';
    } catch (error) {
      logger.error('Database health check failed', error);
      return 'failed';
    }
  }

  private async checkApplicationHealth(): Promise<'healthy' | 'degraded' | 'failed'> {
    try {
      // Check if application is responding
      const response = await fetch('http://localhost:3000/health', {
        timeout: 5000
      }).catch(() => null);
      
      if (!response || !response.ok) {
        return 'failed';
      }
      
      const healthData = await response.json();
      
      if (healthData.status !== 'ok') {
        return 'degraded';
      }
      
      return 'healthy';
    } catch (error) {
      logger.error('Application health check failed', error);
      return 'failed';
    }
  }

  private async checkStorageHealth(): Promise<'healthy' | 'degraded' | 'failed'> {
    try {
      // Check disk space
      const stats = execSync('df -h /', { encoding: 'utf-8' });
      const lines = stats.trim().split('\n');
      const dataLine = lines[1];
      const usage = dataLine.split(/\s+/)[4];
      const usagePercent = parseInt(usage.replace('%', ''));
      
      if (usagePercent > 90) {
        logger.warn(`Disk usage critical: ${usagePercent}%`);
        return 'failed';
      } else if (usagePercent > 80) {
        logger.warn(`Disk usage high: ${usagePercent}%`);
        return 'degraded';
      }
      
      // Check backup directory accessibility
      const backupDir = process.env.BACKUP_DIR || path.join(process.cwd(), 'backups');
      await fs.access(backupDir);
      
      return 'healthy';
    } catch (error) {
      logger.error('Storage health check failed', error);
      return 'failed';
    }
  }

  private async checkNetworkHealth(): Promise<'healthy' | 'degraded' | 'failed'> {
    try {
      // Check external connectivity
      const response = await fetch('https://httpbin.org/status/200', {
        timeout: 5000
      }).catch(() => null);
      
      if (!response || !response.ok) {
        return 'degraded';
      }
      
      return 'healthy';
    } catch (error) {
      logger.error('Network health check failed', error);
      return 'failed';
    }
  }

  private async checkBackupHealth(): Promise<'healthy' | 'degraded' | 'failed'> {
    try {
      const backups = await this.backupManager.listBackups();
      
      if (backups.length === 0) {
        logger.warn('No backups found');
        return 'failed';
      }
      
      // Check if latest backup is recent (within 24 hours)
      const latestBackup = backups[0];
      const backupAge = Date.now() - new Date(latestBackup.timestamp).getTime();
      const twentyFourHours = 24 * 60 * 60 * 1000;
      
      if (backupAge > twentyFourHours) {
        logger.warn('Latest backup is older than 24 hours');
        return 'degraded';
      }
      
      return 'healthy';
    } catch (error) {
      logger.error('Backup health check failed', error);
      return 'failed';
    }
  }

  private async checkSecurityHealth(): Promise<'healthy' | 'degraded' | 'failed'> {
    try {
      // Check critical environment variables
      const requiredSecrets = [
        'DATABASE_URL',
        'BACKUP_ENCRYPTION_KEY'
      ];
      
      const missingSecrets = requiredSecrets.filter(secret => !process.env[secret]);
      
      if (missingSecrets.length > 0) {
        logger.warn(`Missing security configuration: ${missingSecrets.join(', ')}`);
        return 'failed';
      }
      
      // Check file permissions on critical files
      const criticalFiles = [
        'server/routes.ts',
        'server/security.ts',
        'server/validation.ts'
      ];
      
      for (const file of criticalFiles) {
        const stats = await fs.stat(file);
        // Check that files are not world-writable
        if (stats.mode & 0o002) {
          logger.warn(`Critical file has insecure permissions: ${file}`);
          return 'degraded';
        }
      }
      
      return 'healthy';
    } catch (error) {
      logger.error('Security health check failed', error);
      return 'failed';
    }
  }

  async executeRecoveryPlan(planName: string): Promise<boolean> {
    const plan = this.recoveryPlans.get(planName);
    
    if (!plan) {
      throw new Error(`Recovery plan not found: ${planName}`);
    }

    logger.warn(`Executing recovery plan: ${planName}`, 'RECOVERY_STARTED', {
      priority: plan.priority,
      estimatedRTO: plan.estimatedRTO
    });

    try {
      for (const procedure of plan.procedures) {
        logger.info(`Executing recovery procedure: ${procedure.name}`);
        
        const success = await this.executeProcedure(procedure);
        
        if (!success) {
          logger.error(`Recovery procedure failed: ${procedure.name}`, null, 'RECOVERY_FAILED');
          return false;
        }
      }

      logger.info(`Recovery plan completed successfully: ${planName}`);
      logger.audit('RECOVERY_COMPLETED', 'system', 'disaster-recovery', planName);
      return true;

    } catch (error) {
      logger.error(`Recovery plan execution failed: ${planName}`, error, 'RECOVERY_ERROR');
      return false;
    }
  }

  private async executeProcedure(procedure: RecoveryProcedure): Promise<boolean> {
    for (const step of procedure.steps) {
      logger.info(`Executing recovery step: ${step.description}`);
      
      try {
        if (step.command) {
          execSync(step.command, { stdio: 'inherit' });
        }
        
        if (step.validation) {
          execSync(step.validation, { stdio: 'inherit' });
        }
        
        logger.info(`Recovery step completed: ${step.id}`);
        
      } catch (error) {
        logger.error(`Recovery step failed: ${step.id}`, error);
        
        if (step.criticalSuccess) {
          logger.error('Critical step failed, aborting recovery procedure');
          
          if (step.rollbackCommand) {
            try {
              logger.info('Executing rollback command');
              execSync(step.rollbackCommand, { stdio: 'inherit' });
            } catch (rollbackError) {
              logger.error('Rollback command failed', rollbackError);
            }
          }
          
          return false;
        }
        
        logger.warn('Non-critical step failed, continuing with recovery');
      }
    }
    
    return true;
  }

  async generateRecoveryReport(): Promise<string> {
    const health = await this.performSystemHealthCheck();
    const backups = await this.backupManager.listBackups();
    
    const report = `
# Heeko QMS Disaster Recovery Report
Generated: ${new Date().toISOString()}

## System Health Status
Overall Status: ${health.overallStatus.toUpperCase()}

### Component Status
- Database: ${health.database}
- Application: ${health.application}
- Storage: ${health.storage}
- Network: ${health.network}
- Backups: ${health.backups}
- Security: ${health.security}

### Issues Detected
${health.issues.length > 0 ? health.issues.map(issue => `- ${issue}`).join('\n') : 'None'}

### Recommendations
${health.recommendations.length > 0 ? health.recommendations.map(rec => `- ${rec}`).join('\n') : 'None'}

## Backup Status
Total Backups Available: ${backups.length}

### Recent Backups (Last 5)
${backups.slice(0, 5).map(backup => `
- ${backup.filename}
  - Created: ${backup.timestamp}
  - Type: ${backup.type}
  - Size: ${(backup.size / 1024 / 1024).toFixed(2)} MB
  - Encrypted: ${backup.encrypted ? 'Yes' : 'No'}
`).join('')}

## Recovery Plans Available
${Array.from(this.recoveryPlans.entries()).map(([name, plan]) => `
### ${name}
- Priority: ${plan.priority}
- RTO: ${plan.estimatedRTO} minutes
- RPO: ${plan.estimatedRPO} minutes
- Procedures: ${plan.procedures.length}
`).join('')}

## Emergency Contacts
- System Administrator: [Configure in environment]
- Database Administrator: [Configure in environment]
- Security Team: [Configure in environment]

## Next Steps
${health.overallStatus === 'operational' 
  ? '✅ System is operational. Continue regular monitoring.'
  : `⚠️ System requires attention. Consider executing recovery plan: ${health.overallStatus === 'critical' ? 'database-recovery' : 'application-recovery'}`
}
`;

    const reportPath = path.join(process.cwd(), 'logs', `recovery-report-${Date.now()}.md`);
    await fs.writeFile(reportPath, report);
    
    logger.info(`Recovery report generated: ${reportPath}`);
    return reportPath;
  }
}

// CLI interface
async function main() {
  const args = process.argv.slice(2);
  const recoveryManager = new DisasterRecoveryManager();

  if (args.includes('--check')) {
    console.log('🔍 Performing system health check...');
    const health = await recoveryManager.performSystemHealthCheck();
    console.log(`Overall Status: ${health.overallStatus}`);
    console.log('Component Status:', {
      database: health.database,
      application: health.application,
      storage: health.storage,
      network: health.network,
      backups: health.backups,
      security: health.security
    });
    
    if (health.issues.length > 0) {
      console.log('\n⚠️  Issues:', health.issues);
    }
    
  } else if (args.includes('--restore')) {
    const planName = args.find(arg => arg.startsWith('--plan='))?.split('=')[1] || 'database-recovery';
    console.log(`🔄 Executing recovery plan: ${planName}`);
    const success = await recoveryManager.executeRecoveryPlan(planName);
    console.log(success ? '✅ Recovery completed' : '❌ Recovery failed');
    
  } else if (args.includes('--report')) {
    console.log('📊 Generating recovery report...');
    const reportPath = await recoveryManager.generateRecoveryReport();
    console.log(`✅ Report generated: ${reportPath}`);
    
  } else {
    console.log(`
Heeko QMS Disaster Recovery System

Usage:
  npm run disaster-recovery --check     # Check system health
  npm run disaster-recovery --restore   # Execute recovery plan
  npm run disaster-recovery --report    # Generate recovery report

Options:
  --plan=<name>                        # Specify recovery plan (default: database-recovery)
  
Available Recovery Plans:
  - database-recovery      # Critical database restoration
  - application-recovery   # Application service recovery  
  - security-recovery      # Security system recovery
`);
  }
}

if (require.main === module) {
  main().catch(console.error);
}

export { DisasterRecoveryManager };