# Heeko QMS Backup and Disaster Recovery

This document outlines the comprehensive backup and disaster recovery procedures for the Heeko QMS system, designed to meet medical device regulatory requirements and ensure business continuity.

## 🎯 Objectives

- **RTO (Recovery Time Objective)**: 30 minutes for critical systems
- **RPO (Recovery Point Objective)**: 1 hour maximum data loss
- **Backup Retention**: 30 days for regular backups, 1 year for quarterly archives
- **Compliance**: ISO 13485, MDR requirements for data integrity and traceability

## 📊 System Architecture

### Backup Components
- **Database Backups**: PostgreSQL dumps with encryption
- **Application State**: Configuration and temporary files
- **Log Files**: Audit trails and system logs
- **Static Assets**: Documentation and uploaded files

### Recovery Components
- **Health Monitoring**: Continuous system health assessment
- **Automated Recovery**: Self-healing for minor issues
- **Manual Recovery**: Structured procedures for major incidents
- **Disaster Recovery**: Complete system restoration

## 🔧 Setup and Configuration

### Environment Variables

```bash
# Database Configuration
DATABASE_URL=postgresql://user:password@host:5432/heeko_qms
TEST_DATABASE_URL=postgresql://user:password@host:5432/heeko_qms_test

# Backup Configuration
BACKUP_DIR=/path/to/backups
BACKUP_ENCRYPTION_KEY=your-256-bit-encryption-key
BACKUP_RETENTION_DAYS=30
BACKUP_COMPRESSION_LEVEL=6
MAX_CONCURRENT_BACKUPS=1

# Scheduling Configuration
FULL_BACKUP_SCHEDULE="0 2 * * *"           # Daily at 2 AM
INCREMENTAL_BACKUP_SCHEDULE="0 */6 * * *"   # Every 6 hours
HEALTH_CHECK_SCHEDULE="*/15 * * * *"        # Every 15 minutes
CLEANUP_SCHEDULE="0 3 * * 0"                # Weekly at 3 AM Sunday

# Notification Configuration
BACKUP_ALERT_WEBHOOK_URL=https://your-webhook-url
BACKUP_ALERT_EMAILS=admin@yourcompany.com,dba@yourcompany.com
MONITORING_WEBHOOK_URL=https://your-monitoring-service
SLACK_WEBHOOK_URL=https://hooks.slack.com/your-webhook

# Retention and Cleanup
LOG_RETENTION_DAYS=30
```

### Prerequisites

1. **PostgreSQL Client Tools**:
   ```bash
   # macOS
   brew install postgresql
   
   # Ubuntu/Debian
   apt-get install postgresql-client
   
   # CentOS/RHEL
   yum install postgresql
   ```

2. **System Tools**:
   ```bash
   # Ensure gzip is available for compression
   which gzip
   
   # Ensure sufficient disk space (recommended: 3x database size)
   df -h
   ```

3. **Permissions**:
   ```bash
   # Create backup directory with appropriate permissions
   mkdir -p /path/to/backups
   chmod 750 /path/to/backups
   chown app:app /path/to/backups
   ```

## 🔄 Backup Operations

### Manual Backup

```bash
# Create a full backup
npm run backup:full

# Create a backup with custom retention
npm run backup:database -- --retention=7

# Create backup with specific settings
BACKUP_ENCRYPTION_KEY=your-key npm run backup:database --full
```

### Automated Backup

```bash
# Start the backup scheduler daemon
npm run backup:start

# Check scheduler status
npm run backup:status

# Stop the scheduler
npm run backup:scheduler -- --stop
```

### Backup Types

#### Full Backup
- **Frequency**: Daily at 2 AM UTC
- **Content**: Complete database dump including schema and data
- **Compression**: gzip level 6
- **Encryption**: AES-256-GCM if key provided
- **Retention**: 30 days

#### Incremental Backup
- **Frequency**: Every 6 hours
- **Content**: Changes since last backup
- **Use Case**: Quick recovery points between full backups
- **Retention**: 7 days

### Backup Verification

Each backup undergoes automatic verification:
- File size validation (non-zero)
- Checksum generation (SHA-256)
- Compression integrity check
- Encryption validation if enabled
- Metadata generation

## 🏥 Disaster Recovery

### System Health Monitoring

The system continuously monitors:
- Database connectivity and integrity
- Application service status
- Storage and disk space
- Network connectivity
- Backup system health
- Security system status

```bash
# Check system health
npm run recovery:check

# Generate detailed recovery report
npm run recovery:report
```

### Recovery Plans

#### 1. Database Recovery (Critical)
- **Priority**: Critical
- **RTO**: 30 minutes
- **RPO**: 60 minutes

**Automatic Steps**:
1. Stop application services
2. Create emergency backup of current state
3. Restore from latest verified backup
4. Apply pending migrations
5. Validate data integrity
6. Restart services
7. Perform health checks

```bash
# Execute database recovery
npm run disaster-recovery -- --restore --plan=database-recovery
```

#### 2. Application Recovery (Critical)
- **Priority**: Critical  
- **RTO**: 15 minutes
- **RPO**: 0 minutes

**Automatic Steps**:
1. Clear application cache
2. Restart application services
3. Validate API endpoints
4. Verify authentication system
5. Check critical functionality

```bash
# Execute application recovery
npm run disaster-recovery -- --restore --plan=application-recovery
```

#### 3. Security Recovery (Critical)
- **Priority**: Critical
- **RTO**: 10 minutes
- **RPO**: 0 minutes

**Automatic Steps**:
1. Rotate all security keys and secrets
2. Validate encryption systems
3. Run security audit
4. Verify access controls

```bash
# Execute security recovery
npm run disaster-recovery -- --restore --plan=security-recovery
```

### Manual Recovery Procedures

For complex scenarios requiring human intervention:

#### Database Corruption
1. **Assessment**:
   ```bash
   # Check database status
   psql $DATABASE_URL -c "SELECT version();"
   psql $DATABASE_URL -c "SELECT pg_size_pretty(pg_database_size('heeko_qms'));"
   ```

2. **Backup Current State**:
   ```bash
   # Emergency backup before recovery
   pg_dump $DATABASE_URL > emergency_backup_$(date +%Y%m%d_%H%M%S).sql
   ```

3. **Restore from Backup**:
   ```bash
   # Find latest good backup
   npm run backup:status
   
   # Restore (DESTRUCTIVE - will overwrite current database)
   dropdb heeko_qms_corrupted
   createdb heeko_qms_new
   pg_restore -d heeko_qms_new /path/to/backup.sql
   ```

#### Complete System Failure
1. **New Environment Setup**:
   ```bash
   # Clone repository
   git clone https://github.com/yourorg/heeko-qms.git
   cd heeko-qms
   
   # Install dependencies
   npm ci
   
   # Set environment variables
   cp .env.example .env
   # Edit .env with production values
   ```

2. **Database Restoration**:
   ```bash
   # Create new database
   createdb heeko_qms
   
   # Restore from backup
   pg_restore -d heeko_qms /path/to/latest/backup.sql.gz
   
   # Run migrations if needed
   npm run db:migrate
   ```

3. **Application Startup**:
   ```bash
   # Build application
   npm run build
   
   # Start services
   npm start
   
   # Verify functionality
   npm run recovery:check
   ```

## 📋 Standard Operating Procedures

### Daily Operations

1. **Morning Health Check** (9 AM):
   ```bash
   npm run recovery:check
   ```

2. **Review Backup Status**:
   ```bash
   npm run backup:status
   ```

3. **Check Disk Usage**:
   ```bash
   df -h /path/to/backups
   ```

### Weekly Operations

1. **Generate Recovery Report** (Monday):
   ```bash
   npm run recovery:report
   ```

2. **Test Recovery Procedures** (Friday):
   - Verify backup integrity
   - Test restoration on staging environment
   - Update emergency contact information

### Monthly Operations

1. **Backup Retention Review**:
   - Archive quarterly backups to long-term storage
   - Update retention policies if needed
   - Review backup costs and optimization

2. **Disaster Recovery Drill**:
   - Simulate major system failure
   - Execute recovery procedures
   - Document lessons learned
   - Update procedures as needed

3. **Compliance Review**:
   - Verify regulatory compliance
   - Update documentation
   - Review access logs

## 🔐 Security Considerations

### Backup Security
- All backups encrypted with AES-256-GCM
- Encryption keys stored separately from backups
- Access controls on backup directories
- Audit logging for all backup operations

### Recovery Security
- Principle of least privilege
- Multi-factor authentication for recovery operations
- Audit trail for all recovery activities
- Validation of restored data integrity

### Compliance
- ISO 13485 traceability requirements
- MDR data integrity obligations  
- GDPR data protection compliance
- FDA 21 CFR Part 11 for electronic records

## ⚠️ Emergency Contacts

### Internal Team
- **System Administrator**: [Configure in environment]
- **Database Administrator**: [Configure in environment]  
- **Security Team**: [Configure in environment]
- **Quality Assurance**: [Configure in environment]

### External Support
- **Cloud Provider Support**: [Configure in environment]
- **Database Vendor Support**: [Configure in environment]
- **Security Incident Response**: [Configure in environment]

## 📊 Monitoring and Alerting

### Automated Alerts

The system automatically sends alerts for:
- Backup failures (after 1 failure)
- System health degradation
- Storage space warnings (>80% full)
- Security incidents
- Recovery operations

### Alert Channels
- **Webhook**: Real-time notifications to monitoring systems
- **Email**: Detailed reports to administrators
- **Slack**: Instant messaging for urgent issues
- **SMS**: Critical alerts requiring immediate attention

### Metrics and KPIs

Track the following metrics:
- **Backup Success Rate**: Target >99.5%
- **Recovery Time**: Target <30 minutes
- **Data Loss**: Target <1 hour RPO
- **System Availability**: Target >99.9%
- **Mean Time to Recovery (MTTR)**: Target <15 minutes

## 🔧 Troubleshooting

### Common Issues

#### Backup Failures
```bash
# Check disk space
df -h /path/to/backups

# Check database connectivity  
pg_isready -d $DATABASE_URL

# Check permissions
ls -la /path/to/backups

# Review error logs
tail -f logs/error.log
```

#### Recovery Issues
```bash
# Verify backup integrity
npm run disaster-recovery -- --validate-backup backup-file.sql.gz

# Check system dependencies
npm run recovery:check

# Review recovery logs
tail -f logs/recovery.log
```

### Performance Optimization

```bash
# Optimize backup compression
export BACKUP_COMPRESSION_LEVEL=9  # Higher compression, slower

# Parallel backup operations
export MAX_CONCURRENT_BACKUPS=2

# Adjust database connection pool
export DATABASE_MAX_CONNECTIONS=20
```

## 📈 Continuous Improvement

### Regular Reviews
- Monthly backup and recovery procedure reviews
- Quarterly disaster recovery drills
- Annual compliance audits
- Technology stack updates

### Metrics Analysis
- Backup performance trends
- Recovery time improvements
- Storage cost optimization
- Compliance gap analysis

### Documentation Updates
- Keep procedures current with system changes
- Update emergency contact information
- Maintain compliance documentation
- Record lessons learned from incidents

---

## 🚀 Quick Reference

### Emergency Commands
```bash
# Immediate health check
npm run recovery:check

# Emergency backup
npm run backup:full

# System recovery
npm run disaster-recovery -- --restore

# Status overview
npm run backup:status && npm run recovery:report
```

### Support Information
- **Documentation**: https://docs.yourcompany.com/heeko-qms
- **Emergency Hotline**: [Configure in environment]
- **Issue Tracking**: https://github.com/yourorg/heeko-qms/issues
- **Status Page**: https://status.yourcompany.com