#!/usr/bin/env tsx

/**
 * Automated Backup Scheduler for Heeko QMS
 * Manages scheduled backups, monitoring, and alerting
 * Usage: npm run backup:scheduler [--start] [--stop] [--status]
 */

import { CronJob } from 'cron';
import { DatabaseBackupManager } from './backup-database';
import { DisasterRecoveryManager } from './disaster-recovery';
import { logger } from '../../server/logger';
import fs from 'fs/promises';
import path from 'path';

interface ScheduleConfig {
  fullBackup: string;      // Cron expression for full backups
  incrementalBackup: string; // Cron expression for incremental backups
  healthCheck: string;     // Cron expression for health checks
  cleanup: string;         // Cron expression for cleanup tasks
}

interface BackupJob {
  name: string;
  schedule: string;
  type: 'backup' | 'health' | 'cleanup';
  lastRun?: Date;
  nextRun?: Date;
  status: 'running' | 'stopped' | 'error';
  consecutiveFailures: number;
}

class BackupScheduler {
  private backupManager: DatabaseBackupManager;
  private recoveryManager: DisasterRecoveryManager;
  private jobs: Map<string, CronJob>;
  private jobStatus: Map<string, BackupJob>;
  private isRunning: boolean = false;
  private config: ScheduleConfig;

  constructor() {
    this.backupManager = new DatabaseBackupManager();
    this.recoveryManager = new DisasterRecoveryManager();
    this.jobs = new Map();
    this.jobStatus = new Map();
    
    // Default schedule configuration
    this.config = {
      fullBackup: process.env.FULL_BACKUP_SCHEDULE || '0 2 * * *',        // Daily at 2 AM
      incrementalBackup: process.env.INCREMENTAL_BACKUP_SCHEDULE || '0 */6 * * *', // Every 6 hours
      healthCheck: process.env.HEALTH_CHECK_SCHEDULE || '*/15 * * * *',    // Every 15 minutes
      cleanup: process.env.CLEANUP_SCHEDULE || '0 3 * * 0'                // Weekly at 3 AM Sunday
    };
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn('Backup scheduler is already running');
      return;
    }

    try {
      logger.info('Starting backup scheduler');
      
      // Create backup directory if it doesn't exist
      await this.ensureDirectories();
      
      // Initialize all scheduled jobs
      await this.initializeJobs();
      
      // Start monitoring
      this.startMonitoring();
      
      this.isRunning = true;
      logger.info('Backup scheduler started successfully');
      
      // Log current schedule
      await this.logScheduleStatus();
      
    } catch (error) {
      logger.error('Failed to start backup scheduler', error);
      throw error;
    }
  }

  async stop(): Promise<void> {
    if (!this.isRunning) {
      logger.warn('Backup scheduler is not running');
      return;
    }

    try {
      logger.info('Stopping backup scheduler');
      
      // Stop all cron jobs
      for (const [name, job] of this.jobs) {
        job.stop();
        this.updateJobStatus(name, { status: 'stopped' });
        logger.info(`Stopped job: ${name}`);
      }
      
      this.isRunning = false;
      logger.info('Backup scheduler stopped');
      
    } catch (error) {
      logger.error('Error stopping backup scheduler', error);
      throw error;
    }
  }

  private async ensureDirectories(): Promise<void> {
    const directories = [
      process.env.BACKUP_DIR || path.join(process.cwd(), 'backups'),
      path.join(process.cwd(), 'logs'),
      path.join(process.cwd(), 'temp')
    ];

    for (const dir of directories) {
      try {
        await fs.access(dir);
      } catch {
        await fs.mkdir(dir, { recursive: true });
        logger.info(`Created directory: ${dir}`);
      }
    }
  }

  private async initializeJobs(): Promise<void> {
    // Full backup job
    const fullBackupJob = new CronJob(
      this.config.fullBackup,
      () => this.executeFullBackup(),
      null,
      false,
      'UTC'
    );
    
    this.jobs.set('full-backup', fullBackupJob);
    this.jobStatus.set('full-backup', {
      name: 'Full Database Backup',
      schedule: this.config.fullBackup,
      type: 'backup',
      status: 'stopped',
      consecutiveFailures: 0,
      nextRun: fullBackupJob.nextDate()?.toDate()
    });

    // Incremental backup job
    const incrementalBackupJob = new CronJob(
      this.config.incrementalBackup,
      () => this.executeIncrementalBackup(),
      null,
      false,
      'UTC'
    );
    
    this.jobs.set('incremental-backup', incrementalBackupJob);
    this.jobStatus.set('incremental-backup', {
      name: 'Incremental Database Backup',
      schedule: this.config.incrementalBackup,
      type: 'backup',
      status: 'stopped',
      consecutiveFailures: 0,
      nextRun: incrementalBackupJob.nextDate()?.toDate()
    });

    // Health check job
    const healthCheckJob = new CronJob(
      this.config.healthCheck,
      () => this.executeHealthCheck(),
      null,
      false,
      'UTC'
    );
    
    this.jobs.set('health-check', healthCheckJob);
    this.jobStatus.set('health-check', {
      name: 'System Health Check',
      schedule: this.config.healthCheck,
      type: 'health',
      status: 'stopped',
      consecutiveFailures: 0,
      nextRun: healthCheckJob.nextDate()?.toDate()
    });

    // Cleanup job
    const cleanupJob = new CronJob(
      this.config.cleanup,
      () => this.executeCleanup(),
      null,
      false,
      'UTC'
    );
    
    this.jobs.set('cleanup', cleanupJob);
    this.jobStatus.set('cleanup', {
      name: 'Backup Cleanup',
      schedule: this.config.cleanup,
      type: 'cleanup',
      status: 'stopped',
      consecutiveFailures: 0,
      nextRun: cleanupJob.nextDate()?.toDate()
    });

    // Start all jobs
    for (const [name, job] of this.jobs) {
      job.start();
      this.updateJobStatus(name, { status: 'running' });
    }
  }

  private async executeFullBackup(): Promise<void> {
    const jobName = 'full-backup';
    
    try {
      logger.info('Starting scheduled full backup');
      this.updateJobStatus(jobName, { lastRun: new Date() });
      
      const backupPath = await this.backupManager.createBackup('full');
      
      logger.info(`Scheduled full backup completed: ${backupPath}`);
      this.updateJobStatus(jobName, { 
        consecutiveFailures: 0,
        nextRun: this.jobs.get(jobName)?.nextDate()?.toDate()
      });
      
      // Send success notification
      await this.sendNotification('backup-success', {
        type: 'Full Backup',
        path: backupPath,
        timestamp: new Date().toISOString()
      });
      
    } catch (error) {
      logger.error('Scheduled full backup failed', error);
      
      const status = this.jobStatus.get(jobName)!;
      const failures = status.consecutiveFailures + 1;
      
      this.updateJobStatus(jobName, { 
        consecutiveFailures: failures,
        status: failures >= 3 ? 'error' : 'running'
      });
      
      // Send failure notification
      await this.sendNotification('backup-failure', {
        type: 'Full Backup',
        error: error.message,
        consecutiveFailures: failures,
        timestamp: new Date().toISOString()
      });
      
      // If too many failures, consider triggering disaster recovery assessment
      if (failures >= 5) {
        logger.error('Multiple backup failures detected, triggering health assessment');
        await this.executeHealthCheck();
      }
    }
  }

  private async executeIncrementalBackup(): Promise<void> {
    const jobName = 'incremental-backup';
    
    try {
      logger.info('Starting scheduled incremental backup');
      this.updateJobStatus(jobName, { lastRun: new Date() });
      
      const backupPath = await this.backupManager.createBackup('incremental');
      
      logger.info(`Scheduled incremental backup completed: ${backupPath}`);
      this.updateJobStatus(jobName, { 
        consecutiveFailures: 0,
        nextRun: this.jobs.get(jobName)?.nextDate()?.toDate()
      });
      
    } catch (error) {
      logger.error('Scheduled incremental backup failed', error);
      
      const status = this.jobStatus.get(jobName)!;
      const failures = status.consecutiveFailures + 1;
      
      this.updateJobStatus(jobName, { 
        consecutiveFailures: failures,
        status: failures >= 3 ? 'error' : 'running'
      });
    }
  }

  private async executeHealthCheck(): Promise<void> {
    const jobName = 'health-check';
    
    try {
      this.updateJobStatus(jobName, { lastRun: new Date() });
      
      const health = await this.recoveryManager.performSystemHealthCheck();
      
      this.updateJobStatus(jobName, { 
        consecutiveFailures: 0,
        nextRun: this.jobs.get(jobName)?.nextDate()?.toDate()
      });
      
      // Alert on degraded or critical status
      if (health.overallStatus === 'critical' || health.overallStatus === 'degraded') {
        await this.sendNotification('health-alert', {
          status: health.overallStatus,
          issues: health.issues,
          timestamp: new Date().toISOString()
        });
      }
      
      // Auto-trigger recovery if critical
      if (health.overallStatus === 'critical') {
        logger.warn('Critical system health detected, consider manual intervention');
        // Note: Auto-recovery disabled for safety - requires manual intervention
      }
      
    } catch (error) {
      logger.error('Scheduled health check failed', error);
      
      const status = this.jobStatus.get(jobName)!;
      this.updateJobStatus(jobName, { 
        consecutiveFailures: status.consecutiveFailures + 1
      });
    }
  }

  private async executeCleanup(): Promise<void> {
    const jobName = 'cleanup';
    
    try {
      logger.info('Starting scheduled cleanup');
      this.updateJobStatus(jobName, { lastRun: new Date() });
      
      // Clean up old backups (this is handled by backup manager)
      // Clean up old logs
      await this.cleanupOldLogs();
      
      // Clean up temporary files
      await this.cleanupTempFiles();
      
      logger.info('Scheduled cleanup completed');
      this.updateJobStatus(jobName, { 
        consecutiveFailures: 0,
        nextRun: this.jobs.get(jobName)?.nextDate()?.toDate()
      });
      
    } catch (error) {
      logger.error('Scheduled cleanup failed', error);
      
      const status = this.jobStatus.get(jobName)!;
      this.updateJobStatus(jobName, { 
        consecutiveFailures: status.consecutiveFailures + 1
      });
    }
  }

  private async cleanupOldLogs(): Promise<void> {
    const logsDir = path.join(process.cwd(), 'logs');
    const retentionDays = parseInt(process.env.LOG_RETENTION_DAYS || '30');
    const cutoffTime = Date.now() - (retentionDays * 24 * 60 * 60 * 1000);
    
    try {
      const files = await fs.readdir(logsDir);
      let deletedCount = 0;
      
      for (const file of files) {
        if (file.endsWith('.log')) {
          const filePath = path.join(logsDir, file);
          const stats = await fs.stat(filePath);
          
          if (stats.mtime.getTime() < cutoffTime) {
            await fs.unlink(filePath);
            deletedCount++;
          }
        }
      }
      
      if (deletedCount > 0) {
        logger.info(`Cleaned up ${deletedCount} old log files`);
      }
    } catch (error) {
      logger.warn('Failed to cleanup old logs', 'CLEANUP_WARNING', { error: error.message });
    }
  }

  private async cleanupTempFiles(): Promise<void> {
    const tempDir = path.join(process.cwd(), 'temp');
    
    try {
      const files = await fs.readdir(tempDir);
      const oneDayAgo = Date.now() - (24 * 60 * 60 * 1000);
      let deletedCount = 0;
      
      for (const file of files) {
        const filePath = path.join(tempDir, file);
        const stats = await fs.stat(filePath);
        
        if (stats.mtime.getTime() < oneDayAgo) {
          await fs.unlink(filePath);
          deletedCount++;
        }
      }
      
      if (deletedCount > 0) {
        logger.info(`Cleaned up ${deletedCount} temporary files`);
      }
    } catch (error) {
      logger.warn('Failed to cleanup temp files', 'CLEANUP_WARNING', { error: error.message });
    }
  }

  private updateJobStatus(jobName: string, updates: Partial<BackupJob>): void {
    const currentStatus = this.jobStatus.get(jobName);
    if (currentStatus) {
      this.jobStatus.set(jobName, { ...currentStatus, ...updates });
    }
  }

  private startMonitoring(): void {
    // Monitor job health every 5 minutes
    setInterval(async () => {
      await this.monitorJobs();
    }, 5 * 60 * 1000);
    
    logger.info('Job monitoring started');
  }

  private async monitorJobs(): Promise<void> {
    for (const [name, status] of this.jobStatus) {
      const job = this.jobs.get(name);
      
      if (!job) continue;
      
      // Check if job is still running when it should be
      if (status.status === 'running' && !job.running) {
        logger.warn(`Job appears to have stopped unexpectedly: ${name}`);
        
        try {
          job.start();
          this.updateJobStatus(name, { status: 'running' });
        } catch (error) {
          logger.error(`Failed to restart job: ${name}`, error);
          this.updateJobStatus(name, { status: 'error' });
        }
      }
      
      // Alert on too many consecutive failures
      if (status.consecutiveFailures >= 3) {
        await this.sendNotification('job-failure-alert', {
          jobName: name,
          consecutiveFailures: status.consecutiveFailures,
          lastRun: status.lastRun?.toISOString()
        });
      }
    }
  }

  private async sendNotification(type: string, data: any): Promise<void> {
    // Integration points for notifications
    const webhookUrl = process.env.BACKUP_ALERT_WEBHOOK_URL;
    const emailRecipients = process.env.BACKUP_ALERT_EMAILS;
    
    const notification = {
      type,
      data,
      timestamp: new Date().toISOString(),
      system: 'Heeko QMS Backup System'
    };
    
    // Log notification
    logger.info(`Notification: ${type}`, 'BACKUP_NOTIFICATION', notification);
    
    // Send webhook notification if configured
    if (webhookUrl) {
      try {
        await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(notification)
        });
      } catch (error) {
        logger.warn('Failed to send webhook notification', 'NOTIFICATION_WARNING', { error: error.message });
      }
    }
    
    // Additional notification methods could be added here
    // - Email notifications
    // - Slack integration
    // - SMS alerts for critical issues
  }

  async getStatus(): Promise<any> {
    const status = {
      isRunning: this.isRunning,
      uptime: this.isRunning ? Date.now() - (this.jobStatus.get('health-check')?.lastRun?.getTime() || Date.now()) : 0,
      jobs: Array.from(this.jobStatus.entries()).map(([name, job]) => ({
        name,
        ...job,
        isActive: this.jobs.get(name)?.running || false
      })),
      config: this.config
    };
    
    return status;
  }

  private async logScheduleStatus(): Promise<void> {
    const status = await this.getStatus();
    
    logger.info('Backup Scheduler Status', 'SCHEDULER_STATUS', {
      isRunning: status.isRunning,
      activeJobs: status.jobs.filter(j => j.isActive).length,
      totalJobs: status.jobs.length,
      nextFullBackup: status.jobs.find(j => j.name === 'full-backup')?.nextRun,
      nextHealthCheck: status.jobs.find(j => j.name === 'health-check')?.nextRun
    });
  }
}

// CLI interface
async function main() {
  const args = process.argv.slice(2);
  const scheduler = new BackupScheduler();

  if (args.includes('--start')) {
    console.log('🚀 Starting backup scheduler...');
    await scheduler.start();
    console.log('✅ Backup scheduler started');
    
    // Keep process running
    process.on('SIGINT', async () => {
      console.log('\n🛑 Stopping backup scheduler...');
      await scheduler.stop();
      process.exit(0);
    });
    
    // Keep alive
    setInterval(() => {}, 1000);
    
  } else if (args.includes('--stop')) {
    console.log('🛑 Stopping backup scheduler...');
    await scheduler.stop();
    console.log('✅ Backup scheduler stopped');
    
  } else if (args.includes('--status')) {
    console.log('📊 Backup Scheduler Status:');
    const status = await scheduler.getStatus();
    console.log(JSON.stringify(status, null, 2));
    
  } else {
    console.log(`
Heeko QMS Backup Scheduler

Usage:
  npm run backup:scheduler --start    # Start the scheduler daemon
  npm run backup:scheduler --stop     # Stop the scheduler
  npm run backup:scheduler --status   # Show scheduler status

Environment Variables:
  FULL_BACKUP_SCHEDULE           # Cron expression (default: "0 2 * * *")
  INCREMENTAL_BACKUP_SCHEDULE    # Cron expression (default: "0 */6 * * *")
  HEALTH_CHECK_SCHEDULE          # Cron expression (default: "*/15 * * * *")
  CLEANUP_SCHEDULE               # Cron expression (default: "0 3 * * 0")
  BACKUP_ALERT_WEBHOOK_URL       # Webhook for notifications
  BACKUP_ALERT_EMAILS            # Email recipients for alerts
`);
  }
}

if (require.main === module) {
  main().catch(console.error);
}

export { BackupScheduler };