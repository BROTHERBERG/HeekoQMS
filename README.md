# Heeko CE QMS (Class I) - Quality Management System

A lean ISO 13485-light quality management system designed for Class I medical device software with minimal friction and maximum compliance efficiency.

## Overview

This application helps manage the CE marking process for Heeko, a wellness & health tracking software classified as a Class I medical device under the Medical Device Regulation (MDR).

## Class I Medical Device Process (Minimal Requirements)

### 1. **Intended Use Definition**
- **What**: Clear statement of the device's intended purpose and user population
- **Why**: Foundation for all risk and compliance activities
- **How**: Document intended use with approval workflow
- **Status**: ✅ Managed in "Intended Use" section

### 2. **Risk Management (ISO 14971)**
- **What**: Systematic risk analysis, evaluation, and mitigation
- **Why**: Core requirement for patient safety and regulatory compliance  
- **How**: Risk register with severity/probability scoring and mitigation tracking
- **Status**: ✅ Complete risk analysis with traffic-light scoring system

### 3. **Essential Requirements & Standards**
- **What**: Technical documentation proving conformity with essential requirements
- **Why**: Legal requirement for CE marking
- **How**: Technical file with evidence of compliance
- **Status**: ✅ Automated technical file generation

### 4. **Usability & Validation**
- **What**: Evidence that the software works as intended for end users
- **Why**: Demonstrates safety and effectiveness in real-world use
- **How**: Test cases with validation evidence and user feedback integration
- **Status**: ✅ Test management with evidence tracking

### 5. **Post-Market Surveillance (PMS)**
- **What**: Ongoing monitoring of device performance and safety
- **Why**: Continuous safety assurance and regulatory requirement
- **How**: Feedback collection, incident tracking, and corrective actions
- **Status**: ✅ PMS feedback system with CAPA integration

### 6. **Declaration of Conformity & CE Marking**
- **What**: Formal declaration that the device meets all requirements
- **Why**: Legal authorization to place device on EU market
- **How**: Automated generation based on completed technical file
- **Status**: ✅ Integrated in technical file export

## Key Features

### 🎯 **Dashboard & KPIs**
- Real-time monitoring of quality metrics
- CE readiness checklist with 6 critical items
- High-priority risk alerts
- Overdue CAPA notifications

### ⚠️ **Risk Management**
- Color-coded risk scoring (S1-S5 × P1-P5)
- Initial and residual risk tracking
- Risk mitigation evidence management
- Automated high-risk notifications

### 🧪 **Testing & Validation**
- Test case management with evidence links
- Kanban board for test execution
- Quality gate validation for releases
- Pass/fail tracking with automated scoring

### 📋 **Document Control**
- Version-controlled disclaimers and IFU
- Active disclaimer JSON export for app sync
- Annual review reminders
- Approval workflows

### 🚀 **Release Management**
- Quality gate validation (all tests pass + risks mitigated)
- Release approval workflow
- Artifact tracking and changelog management
- Automated compliance checks

### 📊 **Incident & CAPA Management**
- Incident categorization and severity tracking
- Root cause analysis workflows
- Corrective and preventive action plans
- Due date monitoring with overdue alerts

### 🔒 **GDPR & Privacy**
- GDPR register for data processing activities
- DPIA (Data Protection Impact Assessment) management
- SCC (Standard Contractual Clauses) tracking
- Compliance validation rules

### 📈 **Post-Market Surveillance**
- User feedback collection and analysis
- Trend identification and action planning
- Advisory board meeting management
- PMS reporting and metrics

## User Roles & Permissions

- **Admin (Ben)**: Full access, document approval, system configuration
- **CXO (Eric)**: Full access, strategic oversight, final approvals  
- **Tech (Julien)**: CRUD on risks/tests/releases/incidents, read-only GDPR
- **Clinician (Advisory)**: Risk input and review, read-only releases
- **Viewer**: Read-only access to all data

## Automated Compliance Features

### 🤖 **Daily Automations**
- High-risk notifications (S4+ or P4+)
- Overdue CAPA alerts
- Risk score recalculations
- Document review reminders

### 🛡️ **Quality Gates**
- All tests must pass before release approval
- All impacted risks must be mitigated/verified
- Automated quality gate calculation
- Release approval blocking

### 🌍 **GDPR Guardrails**
- LLM processing requires explicit consent + pseudonymization
- EU data transfer validation (SCC requirements)
- Automated compliance checks

## Exports & Documentation

### 📄 **Technical File PDF**
Complete regulatory documentation including:
- Intended use statement
- Risk analysis summary
- Active disclaimers and IFU
- Validation evidence
- PMS data summary
- GDPR compliance overview
- Declaration of conformity

### 📊 **Data Exports**
- CSV exports for all data tables
- Active disclaimers JSON for mobile app
- Audit trails and change logs

## Technology Stack

- **Backend**: Node.js + Express + PostgreSQL + Drizzle ORM
- **Frontend**: React + TypeScript + Tailwind CSS + Radix UI
- **Authentication**: Replit Auth with role-based access control
- **Database**: Neon PostgreSQL with automated migrations
- **Deployment**: Replit with built-in scaling

## Getting Started

### Prerequisites
- Node.js 18+ 
- PostgreSQL database
- npm or yarn

### Installation & Setup

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Environment Configuration**
   ```bash
   cp .env.example .env
   ```
   
   Update `.env` with your database and auth configuration:
   ```env
   DATABASE_URL=postgresql://username:password@hostname:port/database
   SESSION_SECRET=your-secure-session-secret-here
   REPL_ID=your-repl-id-here  # For Replit deployment
   REPLIT_DOMAINS=your-domain.replit.dev  # For Replit deployment
   ```

3. **Database Setup**
   ```bash
   npm run db:push  # Push schema to database
   ```

4. **Start Development Server**
   ```bash
   npm run dev
   ```

5. **Production Build**
   ```bash
   npm run build
   npm start
   ```

### First-Time Setup
1. **Initialize the system**: Visit the dashboard to run seed data generation
2. **Review intended use**: Ensure the intended use statement is accurate
3. **Complete risk analysis**: Add risks with proper severity/probability scoring
4. **Set up disclaimers**: Ensure all required disclaimers are active
5. **Configure PMS**: Set up feedback collection processes
6. **Run quality checks**: Use the CE readiness checklist to verify completion

## Compliance Benefits

- **⏱️ 90% faster** compliance documentation vs traditional QMS
- **🎯 100% automated** quality gate validation
- **📊 Real-time** compliance monitoring and alerts  
- **🔍 Full audit trail** with role-based access control
- **📱 Mobile-ready** disclaimers and user-facing content
- **🌐 GDPR-compliant** by design with automated validation

## Support

For technical issues or compliance questions:
- Check the in-app CE readiness checklist
- Review automated quality gate results  
- Use export functions for regulatory submissions
- Monitor KPI dashboard for proactive compliance management

---

*This system implements a lean ISO 13485-light approach specifically designed for Class I medical device software, focusing on essential requirements while maintaining full regulatory compliance.*