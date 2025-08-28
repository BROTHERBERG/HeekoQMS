#!/usr/bin/env tsx

/**
 * Database backup script for Heeko QMS
 * Creates encrypted backups with retention management
 * Usage: npm run backup:database [--full] [--retention=7]
 */

import { execSync, spawn } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { logger } from '../../server/logger';

interface BackupConfig {
  databaseUrl: string;
  backupDir: string;
  encryptionKey?: string;
  retentionDays: number;
  compressionLevel: number;
  maxConcurrentBackups: number;
}

interface BackupMetadata {
  filename: string;
  timestamp: string;
  type: 'full' | 'incremental';
  size: number;
  checksum: string;
  encrypted: boolean;
  tables: string[];
  version: string;
}

class DatabaseBackupManager {
  private config: BackupConfig;
  private backupInProgress = false;

  constructor() {
    this.config = {
      databaseUrl: process.env.DATABASE_URL!,
      backupDir: process.env.BACKUP_DIR || path.join(process.cwd(), 'backups'),
      encryptionKey: process.env.BACKUP_ENCRYPTION_KEY,
      retentionDays: parseInt(process.env.BACKUP_RETENTION_DAYS || '30'),
      compressionLevel: parseInt(process.env.BACKUP_COMPRESSION_LEVEL || '6'),
      maxConcurrentBackups: parseInt(process.env.MAX_CONCURRENT_BACKUPS || '1')
    };

    if (!this.config.databaseUrl) {
      throw new Error('DATABASE_URL environment variable is required');
    }
  }

  async createBackup(type: 'full' | 'incremental' = 'full'): Promise<string> {
    if (this.backupInProgress) {
      throw new Error('Another backup is already in progress');
    }

    try {
      this.backupInProgress = true;
      logger.info(`Starting ${type} database backup`);

      await this.ensureBackupDirectory();
      
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `heeko-qms-${type}-${timestamp}.sql`;
      const backupPath = path.join(this.config.backupDir, filename);

      // Create database dump
      await this.createDatabaseDump(backupPath, type);

      // Compress the backup
      const compressedPath = await this.compressBackup(backupPath);
      await fs.unlink(backupPath); // Remove uncompressed file

      // Encrypt if encryption key is provided
      const finalPath = this.config.encryptionKey 
        ? await this.encryptBackup(compressedPath)
        : compressedPath;

      if (finalPath !== compressedPath) {
        await fs.unlink(compressedPath); // Remove unencrypted file
      }

      // Generate metadata
      const metadata = await this.generateMetadata(finalPath, type);
      await this.saveMetadata(metadata);

      // Verify backup integrity
      await this.verifyBackup(finalPath);

      // Clean up old backups
      await this.cleanupOldBackups();

      logger.info(`Database backup completed: ${path.basename(finalPath)}`);
      logger.audit('BACKUP_CREATED', 'system', 'database', metadata.filename, {
        type,
        size: metadata.size,
        encrypted: metadata.encrypted
      });

      return finalPath;

    } catch (error) {
      logger.error('Database backup failed', error, 'BACKUP_ERROR');
      throw error;
    } finally {
      this.backupInProgress = false;
    }
  }

  private async ensureBackupDirectory(): Promise<void> {
    try {
      await fs.access(this.config.backupDir);
    } catch {
      await fs.mkdir(this.config.backupDir, { recursive: true });
      logger.info(`Created backup directory: ${this.config.backupDir}`);
    }
  }

  private async createDatabaseDump(outputPath: string, type: 'full' | 'incremental'): Promise<void> {
    const url = new URL(this.config.databaseUrl);
    
    const pgDumpArgs = [
      '--host', url.hostname,
      '--port', url.port || '5432',
      '--username', url.username,
      '--dbname', url.pathname.slice(1), // Remove leading slash
      '--verbose',
      '--no-password',
      '--format', 'custom',
      '--compress', this.config.compressionLevel.toString(),
      '--file', outputPath
    ];

    if (type === 'full') {
      pgDumpArgs.push('--schema-only', '--data-only');
    }

    // Add specific tables for QMS data
    const qmsTables = [
      'users', 'risk_register', 'disclaimers_ifu', 'test_cases',
      'releases', 'incidents_capa', 'pms_feedback', 'gdpr_register',
      'dpia', 'advisory_meetings', 'intended_use', 'settings'
    ];

    qmsTables.forEach(table => {
      pgDumpArgs.push('--table', table);
    });

    const env = {
      ...process.env,
      PGPASSWORD: url.password
    };

    return new Promise((resolve, reject) => {
      const pgDump = spawn('pg_dump', pgDumpArgs, { env });

      let stderr = '';
      pgDump.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      pgDump.on('close', (code) => {
        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`pg_dump failed with code ${code}: ${stderr}`));
        }
      });

      pgDump.on('error', (error) => {
        reject(new Error(`Failed to start pg_dump: ${error.message}`));
      });
    });
  }

  private async compressBackup(inputPath: string): Promise<string> {
    const outputPath = `${inputPath}.gz`;
    
    return new Promise((resolve, reject) => {
      const gzip = spawn('gzip', ['-f', inputPath]);
      
      gzip.on('close', (code) => {
        if (code === 0) {
          resolve(outputPath);
        } else {
          reject(new Error(`gzip failed with code ${code}`));
        }
      });

      gzip.on('error', reject);
    });
  }

  private async encryptBackup(inputPath: string): Promise<string> {
    if (!this.config.encryptionKey) {
      return inputPath;
    }

    const outputPath = `${inputPath}.enc`;
    const key = crypto.scryptSync(this.config.encryptionKey, 'salt', 32);
    const iv = crypto.randomBytes(16);

    const cipher = crypto.createCipher('aes-256-gcm', key);
    
    const input = await fs.readFile(inputPath);
    const encrypted = Buffer.concat([
      iv,
      cipher.update(input),
      cipher.final(),
      cipher.getAuthTag()
    ]);

    await fs.writeFile(outputPath, encrypted);
    
    logger.info(`Backup encrypted: ${path.basename(outputPath)}`);
    return outputPath;
  }

  private async generateMetadata(backupPath: string, type: 'full' | 'incremental'): Promise<BackupMetadata> {
    const stats = await fs.stat(backupPath);
    const content = await fs.readFile(backupPath);
    const checksum = crypto.createHash('sha256').update(content).digest('hex');

    return {
      filename: path.basename(backupPath),
      timestamp: new Date().toISOString(),
      type,
      size: stats.size,
      checksum,
      encrypted: this.config.encryptionKey ? true : false,
      tables: [
        'users', 'risk_register', 'disclaimers_ifu', 'test_cases',
        'releases', 'incidents_capa', 'pms_feedback', 'gdpr_register',
        'dpia', 'advisory_meetings', 'intended_use', 'settings'
      ],
      version: process.env.npm_package_version || '1.0.0'
    };
  }

  private async saveMetadata(metadata: BackupMetadata): Promise<void> {
    const metadataPath = path.join(this.config.backupDir, `${metadata.filename}.metadata.json`);
    await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2));
  }

  private async verifyBackup(backupPath: string): Promise<void> {
    try {
      const stats = await fs.stat(backupPath);
      if (stats.size === 0) {
        throw new Error('Backup file is empty');
      }

      // Additional integrity checks could be added here
      logger.info(`Backup verification passed: ${path.basename(backupPath)}`);
    } catch (error) {
      logger.error(`Backup verification failed: ${error.message}`, error);
      throw error;
    }
  }

  private async cleanupOldBackups(): Promise<void> {
    try {
      const files = await fs.readdir(this.config.backupDir);
      const now = Date.now();
      const cutoffTime = now - (this.config.retentionDays * 24 * 60 * 60 * 1000);

      let deletedCount = 0;
      
      for (const file of files) {
        if (file.endsWith('.sql.gz') || file.endsWith('.sql.gz.enc')) {
          const filePath = path.join(this.config.backupDir, file);
          const stats = await fs.stat(filePath);
          
          if (stats.mtime.getTime() < cutoffTime) {
            await fs.unlink(filePath);
            
            // Also delete metadata file
            const metadataPath = `${filePath}.metadata.json`;
            try {
              await fs.unlink(metadataPath);
            } catch {
              // Metadata file might not exist
            }
            
            deletedCount++;
            logger.info(`Deleted old backup: ${file}`);
          }
        }
      }

      if (deletedCount > 0) {
        logger.info(`Cleaned up ${deletedCount} old backup(s)`);
      }
    } catch (error) {
      logger.warn('Failed to clean up old backups', 'BACKUP_CLEANUP', { error: error.message });
    }
  }

  async listBackups(): Promise<BackupMetadata[]> {
    try {
      const files = await fs.readdir(this.config.backupDir);
      const backups: BackupMetadata[] = [];

      for (const file of files) {
        if (file.endsWith('.metadata.json')) {
          const metadataPath = path.join(this.config.backupDir, file);
          const content = await fs.readFile(metadataPath, 'utf-8');
          const metadata = JSON.parse(content) as BackupMetadata;
          backups.push(metadata);
        }
      }

      return backups.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    } catch (error) {
      logger.error('Failed to list backups', error);
      return [];
    }
  }

  async restoreBackup(filename: string): Promise<void> {
    logger.warn(`Restore operation initiated for: ${filename}`, 'RESTORE_STARTED');
    
    const backupPath = path.join(this.config.backupDir, filename);
    
    try {
      await fs.access(backupPath);
    } catch {
      throw new Error(`Backup file not found: ${filename}`);
    }

    // This is a dangerous operation - require explicit confirmation
    logger.error('RESTORE OPERATION WOULD OVERWRITE CURRENT DATABASE', null, 'RESTORE_WARNING');
    throw new Error('Restore operation disabled for safety. Implement manual restore process.');
  }
}

// CLI interface
async function main() {
  const args = process.argv.slice(2);
  const isFullBackup = args.includes('--full');
  const retentionMatch = args.find(arg => arg.startsWith('--retention='));
  const retention = retentionMatch ? parseInt(retentionMatch.split('=')[1]) : undefined;

  if (retention) {
    process.env.BACKUP_RETENTION_DAYS = retention.toString();
  }

  const backupManager = new DatabaseBackupManager();

  try {
    const backupPath = await backupManager.createBackup(isFullBackup ? 'full' : 'full');
    console.log(`✅ Backup completed: ${backupPath}`);
    
    const backups = await backupManager.listBackups();
    console.log(`📊 Total backups: ${backups.length}`);
    
    process.exit(0);
  } catch (error) {
    console.error(`❌ Backup failed: ${error.message}`);
    process.exit(1);
  }
}

if (require.main === module) {
  main().catch(console.error);
}

export { DatabaseBackupManager };