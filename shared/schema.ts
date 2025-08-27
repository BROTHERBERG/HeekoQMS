import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  varchar,
  timestamp,
  boolean,
  integer,
  uuid,
  pgEnum,
  jsonb,
  index
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table for Replit Auth
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)]
);

// User roles enum
export const userRoleEnum = pgEnum("user_role", [
  "admin",
  "cxo", 
  "tech",
  "clinician",
  "viewer"
]);

// User storage table for Replit Auth
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  role: userRoleEnum("role").default("viewer"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Enums for various fields
export const severityEnum = pgEnum("severity", ["S1", "S2", "S3", "S4", "S5"]);
export const probabilityEnum = pgEnum("probability", ["P1", "P2", "P3", "P4", "P5"]);
export const riskStatusEnum = pgEnum("risk_status", ["Open", "Mitigated", "Verified", "Closed"]);
export const releaseTypeEnum = pgEnum("release_type", ["Major", "Minor", "Patch"]);
export const releaseStatusEnum = pgEnum("release_status", ["Build", "QA", "Approved", "Live"]);
export const testTypeEnum = pgEnum("test_type", ["Functional", "Usability", "Safety", "Regression"]);
export const testResultEnum = pgEnum("test_result", ["Pass", "Fail", "N/A"]);
export const incidentTypeEnum = pgEnum("incident_type", ["Critical bug", "User complaint", "Safety/Content", "Security"]);
export const incidentSeverityEnum = pgEnum("incident_severity", ["Minor", "Major", "Critical"]);
export const incidentStatusEnum = pgEnum("incident_status", ["Open", "In progress", "Verified", "Closed"]);
export const pmsFeedbackSourceEnum = pgEnum("pms_feedback_source", ["Beta user", "App review", "Support", "Advisory Board"]);
export const disclaimerTypeEnum = pgEnum("disclaimer_type", ["Onboarding", "InAppBanner", "ExportPDF", "Website"]);
export const legalBasisEnum = pgEnum("legal_basis", ["Explicit consent"]);
export const dataCategoryEnum = pgEnum("data_category", ["Health", "Profile", "Usage", "None"]);
export const securityMeasureEnum = pgEnum("security_measure", ["Pseudonymization", "Local encryption", "Minimization", "Access control"]);
export const residualRiskEnum = pgEnum("residual_risk", ["Low", "Medium", "High"]);

// 1. IntendedUse table
export const intendedUse = pgTable("intended_use", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").default("Heeko – Intended Use"),
  body: text("body").default("Heeko is a wellness & health tracking software ('AI Health Journal'). It lets users collect and review information related to sleep, stress, digestion, activity and lifestyle, and generates summaries to facilitate discussion with a healthcare professional. Heeko does not provide diagnosis or prescriptions. In case of severe or persistent symptoms, users must consult a professional or call emergency services (15/112)."),
  version: text("version").default("v1.0"),
  approvedBy: varchar("approved_by").references(() => users.id),
  approvedAt: timestamp("approved_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 2. RiskRegister table
export const riskRegister = pgTable("risk_register", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  hazard: text("hazard"),
  situation: text("situation"),
  harm: text("harm"),
  severity: severityEnum("severity").notNull(),
  probability: probabilityEnum("probability").notNull(),
  initialScore: integer("initial_score").notNull(),
  mitigations: text("mitigations"),
  verificationEvidence: text("verification_evidence"),
  residualSeverity: severityEnum("residual_severity"),
  residualProbability: probabilityEnum("residual_probability"),
  residualScore: integer("residual_score"),
  acceptable: boolean("acceptable").default(false),
  status: riskStatusEnum("status").default("Open"),
  linkedReleaseId: uuid("linked_release_id"),
  owner: varchar("owner").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 3. DisclaimersIFU table
export const disclaimersIFU = pgTable("disclaimers_ifu", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: disclaimerTypeEnum("type").notNull(),
  text: text("text").notNull(),
  version: text("version").notNull(),
  approvedBy: varchar("approved_by").references(() => users.id),
  approvedAt: timestamp("approved_at"),
  active: boolean("active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 4. TestCases table
export const testCases = pgTable("test_cases", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  type: testTypeEnum("type").notNull(),
  steps: text("steps"),
  expected: text("expected"),
  result: testResultEnum("result"),
  evidence: text("evidence"),
  relatedRequirement: text("related_requirement"),
  testedBy: varchar("tested_by").references(() => users.id),
  testedAt: timestamp("tested_at"),
  releaseId: uuid("release_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 5. Releases table
export const releases = pgTable("releases", {
  id: uuid("id").primaryKey().defaultRandom(),
  version: text("version").notNull(),
  date: timestamp("date").notNull(),
  type: releaseTypeEnum("type").notNull(),
  changelog: text("changelog"),
  qualityGate: boolean("quality_gate").default(false),
  status: releaseStatusEnum("status").default("Build"),
  approvedBy: varchar("approved_by").references(() => users.id),
  approvedAt: timestamp("approved_at"),
  artifacts: jsonb("artifacts"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 6. IncidentsCAPA table
export const incidentsCAPA = pgTable("incidents_capa", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  type: incidentTypeEnum("type").notNull(),
  severity: incidentSeverityEnum("severity").notNull(),
  description: text("description"),
  detectedAt: timestamp("detected_at").notNull(),
  rootCause: text("root_cause"),
  correctiveAction: text("corrective_action"),
  preventiveAction: text("preventive_action"),
  dueDate: timestamp("due_date"),
  owner: varchar("owner").references(() => users.id),
  status: incidentStatusEnum("status").default("Open"),
  relatedRiskId: uuid("related_risk_id"),
  evidence: text("evidence"),
  linkedReleaseId: uuid("linked_release_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 7. PMSFeedback table
export const pmsFeedback = pgTable("pms_feedback", {
  id: uuid("id").primaryKey().defaultRandom(),
  date: timestamp("date").notNull(),
  source: pmsFeedbackSourceEnum("source").notNull(),
  feedback: text("feedback").notNull(),
  action: text("action"),
  owner: varchar("owner").references(() => users.id),
  done: boolean("done").default(false),
  relatedCAPAId: uuid("related_capa_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 8. GDPRRegister table
export const gdprRegister = pgTable("gdpr_register", {
  id: uuid("id").primaryKey().defaultRandom(),
  processingName: text("processing_name").notNull(),
  purpose: text("purpose"),
  legalBasis: legalBasisEnum("legal_basis").notNull(),
  dataCategories: jsonb("data_categories"),
  recipients: text("recipients"),
  transferOutsideEU: boolean("transfer_outside_eu").default(false),
  retention: text("retention"),
  securityMeasures: jsonb("security_measures"),
  dpiaLink: text("dpia_link"),
  dpoSignOff: varchar("dpo_sign_off").references(() => users.id),
  dpoSignOffDate: timestamp("dpo_sign_off_date"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 9. DPIA table
export const dpia = pgTable("dpia", {
  id: uuid("id").primaryKey().defaultRandom(),
  processingName: text("processing_name").notNull(),
  finality: text("finality"),
  dataProcessed: text("data_processed"),
  risks: text("risks"),
  safeguards: text("safeguards"),
  residualRisk: residualRiskEnum("residual_risk"),
  signOff: varchar("sign_off").references(() => users.id),
  signOffDate: timestamp("sign_off_date"),
  linkGDPRId: uuid("link_gdpr_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 10. AdvisoryMeetings table
export const advisoryMeetings = pgTable("advisory_meetings", {
  id: uuid("id").primaryKey().defaultRandom(),
  date: timestamp("date").notNull(),
  participants: text("participants"),
  agenda: text("agenda"),
  decisions: text("decisions"),
  actionsLinear: text("actions_linear"),
  minutesFile: text("minutes_file"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Settings table for app configuration
export const settings = pgTable("settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyName: text("company_name"),
  companyAddress: text("company_address"),
  ceSignerName: text("ce_signer_name"),
  ceSignerTitle: text("ce_signer_title"),
  logoUrl: text("logo_url"),
  emergencyNumbers: text("emergency_numbers").default("15/112"),
  slackWebhook: text("slack_webhook"),
  emailWebhook: text("email_webhook"),
  ceReadinessChecklist: jsonb("ce_readiness_checklist").default(JSON.stringify({
    intendedUseApproved: true,
    riskAnalysisCompleted: true,
    ifuDisclaimersLive: true,
    vvEvidenceAttached: true,
    pmsCadenceRunning: true,
    gdprConsentScc: false
  })),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Relations
export const riskRegisterRelations = relations(riskRegister, ({ one, many }) => ({
  ownerUser: one(users, {
    fields: [riskRegister.owner],
    references: [users.id],
  }),
  linkedRelease: one(releases, {
    fields: [riskRegister.linkedReleaseId],
    references: [releases.id],
  }),
  testCases: many(testCases),
  incidents: many(incidentsCAPA),
}));

export const releasesRelations = relations(releases, ({ one, many }) => ({
  approver: one(users, {
    fields: [releases.approvedBy],
    references: [users.id],
  }),
  impactedRisks: many(riskRegister),
  executedTests: many(testCases),
  incidents: many(incidentsCAPA),
}));

export const testCasesRelations = relations(testCases, ({ one }) => ({
  tester: one(users, {
    fields: [testCases.testedBy],
    references: [users.id],
  }),
  release: one(releases, {
    fields: [testCases.releaseId],
    references: [releases.id],
  }),
}));

export const incidentsCAPARelations = relations(incidentsCAPA, ({ one }) => ({
  ownerUser: one(users, {
    fields: [incidentsCAPA.owner],
    references: [users.id],
  }),
  relatedRisk: one(riskRegister, {
    fields: [incidentsCAPA.relatedRiskId],
    references: [riskRegister.id],
  }),
  linkedRelease: one(releases, {
    fields: [incidentsCAPA.linkedReleaseId],
    references: [releases.id],
  }),
}));

export const pmsFeedbackRelations = relations(pmsFeedback, ({ one }) => ({
  ownerUser: one(users, {
    fields: [pmsFeedback.owner],
    references: [users.id],
  }),
  relatedCAPA: one(incidentsCAPA, {
    fields: [pmsFeedback.relatedCAPAId],
    references: [incidentsCAPA.id],
  }),
}));

export const dpiaRelations = relations(dpia, ({ one }) => ({
  signOffUser: one(users, {
    fields: [dpia.signOff],
    references: [users.id],
  }),
  linkedGDPR: one(gdprRegister, {
    fields: [dpia.linkGDPRId],
    references: [gdprRegister.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).pick({
  email: true,
  firstName: true,
  lastName: true,
  profileImageUrl: true,
  role: true,
});

export const insertRiskRegisterSchema = createInsertSchema(riskRegister).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  initialScore: true,
  residualScore: true,
});

export const insertDisclaimersIFUSchema = createInsertSchema(disclaimersIFU).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertTestCasesSchema = createInsertSchema(testCases).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertReleasesSchema = createInsertSchema(releases).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  qualityGate: true,
});

export const insertIncidentsCAPASchema = createInsertSchema(incidentsCAPA).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertPMSFeedbackSchema = createInsertSchema(pmsFeedback).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertGDPRRegisterSchema = createInsertSchema(gdprRegister).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertDPIASchema = createInsertSchema(dpia).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAdvisoryMeetingsSchema = createInsertSchema(advisoryMeetings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertIntendedUseSchema = createInsertSchema(intendedUse).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSettingsSchema = createInsertSchema(settings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Types
export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;
export type RiskRegister = typeof riskRegister.$inferSelect;
export type InsertRiskRegister = z.infer<typeof insertRiskRegisterSchema>;
export type DisclaimersIFU = typeof disclaimersIFU.$inferSelect;
export type InsertDisclaimersIFU = z.infer<typeof insertDisclaimersIFUSchema>;
export type TestCases = typeof testCases.$inferSelect;
export type InsertTestCases = z.infer<typeof insertTestCasesSchema>;
export type Releases = typeof releases.$inferSelect;
export type InsertReleases = z.infer<typeof insertReleasesSchema>;
export type IncidentsCAPA = typeof incidentsCAPA.$inferSelect;
export type InsertIncidentsCAPA = z.infer<typeof insertIncidentsCAPASchema>;
export type PMSFeedback = typeof pmsFeedback.$inferSelect;
export type InsertPMSFeedback = z.infer<typeof insertPMSFeedbackSchema>;
export type GDPRRegister = typeof gdprRegister.$inferSelect;
export type InsertGDPRRegister = z.infer<typeof insertGDPRRegisterSchema>;
export type DPIA = typeof dpia.$inferSelect;
export type InsertDPIA = z.infer<typeof insertDPIASchema>;
export type AdvisoryMeetings = typeof advisoryMeetings.$inferSelect;
export type InsertAdvisoryMeetings = z.infer<typeof insertAdvisoryMeetingsSchema>;
export type IntendedUse = typeof intendedUse.$inferSelect;
export type InsertIntendedUse = z.infer<typeof insertIntendedUseSchema>;
export type Settings = typeof settings.$inferSelect;
export type InsertSettings = z.infer<typeof insertSettingsSchema>;
