-- Initial schema for Heeko CE QMS
-- Migration 0001: Create all tables

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create enum types
DO $$ BEGIN
  CREATE TYPE severity_level AS ENUM ('S1', 'S2', 'S3', 'S4', 'S5');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE probability_level AS ENUM ('P1', 'P2', 'P3', 'P4', 'P5');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE risk_status AS ENUM ('Open', 'Mitigated', 'Verified', 'Closed');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE disclaimer_type AS ENUM ('Onboarding', 'InAppBanner', 'ExportPDF', 'Website');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE test_type AS ENUM ('Functional', 'Usability', 'Safety', 'Regression');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE test_result AS ENUM ('Pass', 'Fail', 'N/A');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE release_type AS ENUM ('Major', 'Minor', 'Patch');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE release_status AS ENUM ('Build', 'QA', 'Approved', 'Live');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE incident_type AS ENUM ('Critical bug', 'User complaint', 'Safety/Content', 'Security');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE incident_severity AS ENUM ('Minor', 'Major', 'Critical');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE incident_status AS ENUM ('Open', 'In progress', 'Verified', 'Closed');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE pms_source AS ENUM ('Beta user', 'App review', 'Support', 'Advisory Board');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE legal_basis AS ENUM ('Explicit consent');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE data_categories AS ENUM ('Health', 'Profile', 'Usage', 'None');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE security_measures AS ENUM ('Pseudonymization', 'Local encryption', 'Minimization', 'Access control');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE residual_risk AS ENUM ('Low', 'Medium', 'High');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Create tables
CREATE TABLE IF NOT EXISTS intended_use (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL DEFAULT 'Heeko – Intended Use',
    body TEXT NOT NULL,
    version TEXT NOT NULL DEFAULT 'v1.0',
    approved_by TEXT,
    approved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS risk_register (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    hazard TEXT,
    situation TEXT,
    harm TEXT,
    severity severity_level NOT NULL,
    probability probability_level NOT NULL,
    initial_score INTEGER GENERATED ALWAYS AS (
        CASE severity
            WHEN 'S1' THEN 1
            WHEN 'S2' THEN 2
            WHEN 'S3' THEN 3
            WHEN 'S4' THEN 4
            WHEN 'S5' THEN 5
        END *
        CASE probability
            WHEN 'P1' THEN 1
            WHEN 'P2' THEN 2
            WHEN 'P3' THEN 3
            WHEN 'P4' THEN 4
            WHEN 'P5' THEN 5
        END
    ) STORED,
    mitigations TEXT,
    verification_evidence TEXT,
    residual_severity severity_level,
    residual_probability probability_level,
    residual_score INTEGER GENERATED ALWAYS AS (
        CASE 
            WHEN residual_severity IS NULL OR residual_probability IS NULL THEN NULL
            ELSE (
                CASE residual_severity
                    WHEN 'S1' THEN 1
                    WHEN 'S2' THEN 2
                    WHEN 'S3' THEN 3
                    WHEN 'S4' THEN 4
                    WHEN 'S5' THEN 5
                END *
                CASE residual_probability
                    WHEN 'P1' THEN 1
                    WHEN 'P2' THEN 2
                    WHEN 'P3' THEN 3
                    WHEN 'P4' THEN 4
                    WHEN 'P5' THEN 5
                END
            )
        END
    ) STORED,
    acceptable BOOLEAN DEFAULT FALSE,
    status risk_status DEFAULT 'Open',
    linked_release_id UUID,
    owner TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS disclaimers_ifu (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    type disclaimer_type NOT NULL,
    text TEXT NOT NULL,
    version TEXT NOT NULL,
    approved_by TEXT,
    approved_at TIMESTAMP WITH TIME ZONE,
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS test_cases (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    type test_type NOT NULL,
    steps TEXT,
    expected TEXT,
    result test_result,
    evidence TEXT,
    related_requirement TEXT,
    tested_by TEXT,
    tested_at TIMESTAMP WITH TIME ZONE,
    release_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS releases (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    version TEXT NOT NULL,
    date TIMESTAMP WITH TIME ZONE NOT NULL,
    type release_type NOT NULL,
    changelog TEXT,
    quality_gate BOOLEAN DEFAULT FALSE,
    status release_status DEFAULT 'Build',
    approved_by TEXT,
    approved_at TIMESTAMP WITH TIME ZONE,
    artifacts JSONB,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS incidents_capa (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    type incident_type NOT NULL,
    severity incident_severity NOT NULL,
    description TEXT NOT NULL,
    detected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    root_cause TEXT,
    corrective_action TEXT,
    preventive_action TEXT,
    due_date DATE,
    owner TEXT,
    status incident_status DEFAULT 'Open',
    related_risk_id UUID,
    evidence TEXT,
    linked_release_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pms_feedback (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    date DATE NOT NULL,
    source pms_source NOT NULL,
    feedback TEXT NOT NULL,
    action TEXT,
    owner TEXT,
    done BOOLEAN DEFAULT FALSE,
    related_capa_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS gdpr_register (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    processing_name TEXT NOT NULL,
    purpose TEXT,
    legal_basis legal_basis NOT NULL,
    data_categories TEXT[], -- Array of data categories
    recipients TEXT,
    transfer_outside_eu BOOLEAN DEFAULT FALSE,
    retention TEXT,
    security_measures TEXT[], -- Array of security measures
    dpia_link TEXT,
    dpo_sign_off TEXT,
    dpo_sign_off_date TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dpia (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    processing_name TEXT NOT NULL,
    finality TEXT,
    data_processed TEXT,
    risks TEXT,
    safeguards TEXT,
    residual_risk residual_risk,
    sign_off TEXT,
    sign_off_date TIMESTAMP WITH TIME ZONE,
    link_gdpr_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS advisory_meetings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    date TIMESTAMP WITH TIME ZONE NOT NULL,
    participants TEXT,
    agenda TEXT,
    decisions TEXT,
    actions_linear TEXT,
    minutes_file TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_name TEXT,
    company_address TEXT,
    ce_signer_name TEXT,
    ce_signer_title TEXT,
    logo_url TEXT,
    emergency_numbers TEXT DEFAULT '15/112',
    slack_webhook TEXT,
    email_webhook TEXT,
    ce_readiness_checklist JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add foreign key constraints
ALTER TABLE test_cases ADD CONSTRAINT fk_test_cases_release 
    FOREIGN KEY (release_id) REFERENCES releases(id) ON DELETE SET NULL;

ALTER TABLE risk_register ADD CONSTRAINT fk_risk_register_release 
    FOREIGN KEY (linked_release_id) REFERENCES releases(id) ON DELETE SET NULL;

ALTER TABLE incidents_capa ADD CONSTRAINT fk_incidents_risk 
    FOREIGN KEY (related_risk_id) REFERENCES risk_register(id) ON DELETE SET NULL;

ALTER TABLE incidents_capa ADD CONSTRAINT fk_incidents_release 
    FOREIGN KEY (linked_release_id) REFERENCES releases(id) ON DELETE SET NULL;

ALTER TABLE pms_feedback ADD CONSTRAINT fk_pms_capa 
    FOREIGN KEY (related_capa_id) REFERENCES incidents_capa(id) ON DELETE SET NULL;

ALTER TABLE dpia ADD CONSTRAINT fk_dpia_gdpr 
    FOREIGN KEY (link_gdpr_id) REFERENCES gdpr_register(id) ON DELETE SET NULL;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_risk_register_status ON risk_register(status);
CREATE INDEX IF NOT EXISTS idx_risk_register_severity ON risk_register(severity, probability);
CREATE INDEX IF NOT EXISTS idx_test_cases_release ON test_cases(release_id);
CREATE INDEX IF NOT EXISTS idx_test_cases_result ON test_cases(result);
CREATE INDEX IF NOT EXISTS idx_releases_status ON releases(status);
CREATE INDEX IF NOT EXISTS idx_releases_date ON releases(date DESC);
CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents_capa(status);
CREATE INDEX IF NOT EXISTS idx_incidents_due_date ON incidents_capa(due_date);
CREATE INDEX IF NOT EXISTS idx_pms_feedback_date ON pms_feedback(date DESC);
CREATE INDEX IF NOT EXISTS idx_disclaimers_active ON disclaimers_ifu(active);

-- Create triggers for updated_at timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_intended_use_updated_at BEFORE UPDATE ON intended_use FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_risk_register_updated_at BEFORE UPDATE ON risk_register FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_disclaimers_ifu_updated_at BEFORE UPDATE ON disclaimers_ifu FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_test_cases_updated_at BEFORE UPDATE ON test_cases FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_releases_updated_at BEFORE UPDATE ON releases FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_incidents_capa_updated_at BEFORE UPDATE ON incidents_capa FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_pms_feedback_updated_at BEFORE UPDATE ON pms_feedback FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_gdpr_register_updated_at BEFORE UPDATE ON gdpr_register FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_dpia_updated_at BEFORE UPDATE ON dpia FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_advisory_meetings_updated_at BEFORE UPDATE ON advisory_meetings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_settings_updated_at BEFORE UPDATE ON settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();