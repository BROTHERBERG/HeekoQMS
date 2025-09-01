CREATE TYPE "public"."data_category" AS ENUM('Health', 'Profile', 'Usage', 'None');--> statement-breakpoint
CREATE TYPE "public"."disclaimer_type" AS ENUM('Onboarding', 'InAppBanner', 'ExportPDF', 'Website');--> statement-breakpoint
CREATE TYPE "public"."incident_severity" AS ENUM('Minor', 'Major', 'Critical');--> statement-breakpoint
CREATE TYPE "public"."incident_status" AS ENUM('Open', 'In progress', 'Verified', 'Closed');--> statement-breakpoint
CREATE TYPE "public"."incident_type" AS ENUM('Critical bug', 'User complaint', 'Safety/Content', 'Security');--> statement-breakpoint
CREATE TYPE "public"."legal_basis" AS ENUM('Explicit consent');--> statement-breakpoint
CREATE TYPE "public"."pms_feedback_source" AS ENUM('Beta user', 'App review', 'Support', 'Advisory Board');--> statement-breakpoint
CREATE TYPE "public"."probability" AS ENUM('P1', 'P2', 'P3', 'P4', 'P5');--> statement-breakpoint
CREATE TYPE "public"."release_status" AS ENUM('Build', 'QA', 'Approved', 'Live');--> statement-breakpoint
CREATE TYPE "public"."release_type" AS ENUM('Major', 'Minor', 'Patch');--> statement-breakpoint
CREATE TYPE "public"."residual_risk" AS ENUM('Low', 'Medium', 'High');--> statement-breakpoint
CREATE TYPE "public"."risk_status" AS ENUM('Open', 'Mitigated', 'Verified', 'Closed');--> statement-breakpoint
CREATE TYPE "public"."security_measure" AS ENUM('Pseudonymization', 'Local encryption', 'Minimization', 'Access control');--> statement-breakpoint
CREATE TYPE "public"."severity" AS ENUM('S1', 'S2', 'S3', 'S4', 'S5');--> statement-breakpoint
CREATE TYPE "public"."test_result" AS ENUM('Pass', 'Fail', 'N/A');--> statement-breakpoint
CREATE TYPE "public"."test_type" AS ENUM('Functional', 'Usability', 'Safety', 'Regression');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('admin', 'cxo', 'tech', 'clinician', 'viewer');--> statement-breakpoint
CREATE TABLE "advisory_meetings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"date" timestamp NOT NULL,
	"participants" text,
	"agenda" text,
	"decisions" text,
	"actions_linear" text,
	"minutes_file" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "disclaimers_ifu" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "disclaimer_type" NOT NULL,
	"text" text NOT NULL,
	"version" text NOT NULL,
	"approved_by" varchar,
	"approved_at" timestamp,
	"active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "dpia" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"processing_name" text NOT NULL,
	"finality" text,
	"data_processed" text,
	"risks" text,
	"safeguards" text,
	"residual_risk" "residual_risk",
	"sign_off" varchar,
	"sign_off_date" timestamp,
	"link_gdpr_id" uuid,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "gdpr_register" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"processing_name" text NOT NULL,
	"purpose" text,
	"legal_basis" "legal_basis" NOT NULL,
	"data_categories" jsonb,
	"recipients" text,
	"transfer_outside_eu" boolean DEFAULT false,
	"retention" text,
	"security_measures" jsonb,
	"dpia_link" text,
	"dpo_sign_off" varchar,
	"dpo_sign_off_date" timestamp,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "incidents_capa" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"type" "incident_type" NOT NULL,
	"severity" "incident_severity" NOT NULL,
	"description" text,
	"detected_at" timestamp NOT NULL,
	"root_cause" text,
	"corrective_action" text,
	"preventive_action" text,
	"due_date" timestamp,
	"owner" varchar,
	"status" "incident_status" DEFAULT 'Open',
	"related_risk_id" uuid,
	"evidence" text,
	"linked_release_id" uuid,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "intended_use" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text DEFAULT 'Heeko – Intended Use',
	"body" text DEFAULT 'Heeko is a wellness & health tracking software (''AI Health Journal''). It lets users collect and review information related to sleep, stress, digestion, activity and lifestyle, and generates summaries to facilitate discussion with a healthcare professional. Heeko does not provide diagnosis or prescriptions. In case of severe or persistent symptoms, users must consult a professional or call emergency services (15/112).',
	"version" text DEFAULT 'v1.0',
	"approved_by" varchar,
	"approved_at" timestamp,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "pms_feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"date" timestamp NOT NULL,
	"source" "pms_feedback_source" NOT NULL,
	"feedback" text NOT NULL,
	"action" text,
	"owner" varchar,
	"done" boolean DEFAULT false,
	"related_capa_id" uuid,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "releases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version" text NOT NULL,
	"date" timestamp NOT NULL,
	"type" "release_type" NOT NULL,
	"changelog" text,
	"quality_gate" boolean DEFAULT false,
	"status" "release_status" DEFAULT 'Build',
	"approved_by" varchar,
	"approved_at" timestamp,
	"artifacts" jsonb,
	"notes" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "risk_register" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"hazard" text,
	"situation" text,
	"harm" text,
	"severity" "severity" NOT NULL,
	"probability" "probability" NOT NULL,
	"initial_score" integer NOT NULL,
	"mitigations" text,
	"verification_evidence" text,
	"residual_severity" "severity",
	"residual_probability" "probability",
	"residual_score" integer,
	"acceptable" boolean DEFAULT false,
	"status" "risk_status" DEFAULT 'Open',
	"linked_release_id" uuid,
	"owner" varchar,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"sid" varchar PRIMARY KEY NOT NULL,
	"sess" jsonb NOT NULL,
	"expire" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_name" text,
	"company_address" text,
	"ce_signer_name" text,
	"ce_signer_title" text,
	"logo_url" text,
	"emergency_numbers" text DEFAULT '15/112',
	"slack_webhook" text,
	"email_webhook" text,
	"ce_readiness_checklist" jsonb DEFAULT '{"intendedUseApproved":true,"riskAnalysisCompleted":true,"ifuDisclaimersLive":true,"vvEvidenceAttached":true,"pmsCadenceRunning":true,"gdprConsentScc":false}',
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "test_cases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"type" "test_type" NOT NULL,
	"steps" text,
	"expected" text,
	"result" "test_result",
	"evidence" text,
	"related_requirement" text,
	"tested_by" varchar,
	"tested_at" timestamp,
	"release_id" uuid,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar,
	"first_name" varchar,
	"last_name" varchar,
	"profile_image_url" varchar,
	"role" "user_role" DEFAULT 'viewer',
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "disclaimers_ifu" ADD CONSTRAINT "disclaimers_ifu_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dpia" ADD CONSTRAINT "dpia_sign_off_users_id_fk" FOREIGN KEY ("sign_off") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gdpr_register" ADD CONSTRAINT "gdpr_register_dpo_sign_off_users_id_fk" FOREIGN KEY ("dpo_sign_off") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incidents_capa" ADD CONSTRAINT "incidents_capa_owner_users_id_fk" FOREIGN KEY ("owner") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intended_use" ADD CONSTRAINT "intended_use_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pms_feedback" ADD CONSTRAINT "pms_feedback_owner_users_id_fk" FOREIGN KEY ("owner") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "releases" ADD CONSTRAINT "releases_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "risk_register" ADD CONSTRAINT "risk_register_owner_users_id_fk" FOREIGN KEY ("owner") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_cases" ADD CONSTRAINT "test_cases_tested_by_users_id_fk" FOREIGN KEY ("tested_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "IDX_session_expire" ON "sessions" USING btree ("expire");