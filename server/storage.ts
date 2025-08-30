import {
  users,
  riskRegister,
  disclaimersIFU,
  testCases,
  releases,
  incidentsCAPA,
  pmsFeedback,
  gdprRegister,
  dpia,
  advisoryMeetings,
  intendedUse,
  settings,
  type User,
  type UpsertUser,
  type RiskRegister,
  type InsertRiskRegister,
  type DisclaimersIFU,
  type InsertDisclaimersIFU,
  type TestCases,
  type InsertTestCases,
  type Releases,
  type InsertReleases,
  type IncidentsCAPA,
  type InsertIncidentsCAPA,
  type PMSFeedback,
  type InsertPMSFeedback,
  type GDPRRegister,
  type InsertGDPRRegister,
  type DPIA,
  type InsertDPIA,
  type AdvisoryMeetings,
  type InsertAdvisoryMeetings,
  type IntendedUse,
  type InsertIntendedUse,
  type Settings,
  type InsertSettings,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, gte, desc, sql, or } from "drizzle-orm";

export interface IStorage {
  // User operations (mandatory for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;

  // Risk Register operations
  getRisks(): Promise<RiskRegister[]>;
  getRisk(id: string): Promise<RiskRegister | undefined>;
  createRisk(risk: InsertRiskRegister): Promise<RiskRegister>;
  updateRisk(id: string, risk: Partial<InsertRiskRegister>): Promise<RiskRegister>;
  deleteRisk(id: string): Promise<void>;

  // Disclaimers & IFU operations
  getDisclaimers(): Promise<DisclaimersIFU[]>;
  getDisclaimer(id: string): Promise<DisclaimersIFU | undefined>;
  createDisclaimer(disclaimer: InsertDisclaimersIFU): Promise<DisclaimersIFU>;
  updateDisclaimer(id: string, disclaimer: Partial<InsertDisclaimersIFU>): Promise<DisclaimersIFU>;
  deleteDisclaimer(id: string): Promise<void>;

  // Test Cases operations
  getTestCases(): Promise<TestCases[]>;
  getTestCase(id: string): Promise<TestCases | undefined>;
  createTestCase(testCase: InsertTestCases): Promise<TestCases>;
  updateTestCase(id: string, testCase: Partial<InsertTestCases>): Promise<TestCases>;
  deleteTestCase(id: string): Promise<void>;

  // Releases operations
  getReleases(): Promise<Releases[]>;
  getRelease(id: string): Promise<Releases | undefined>;
  createRelease(release: InsertReleases): Promise<Releases>;
  updateRelease(id: string, release: Partial<InsertReleases>): Promise<Releases>;
  deleteRelease(id: string): Promise<void>;

  // Incidents & CAPA operations
  getIncidents(): Promise<IncidentsCAPA[]>;
  getIncident(id: string): Promise<IncidentsCAPA | undefined>;
  createIncident(incident: InsertIncidentsCAPA): Promise<IncidentsCAPA>;
  updateIncident(id: string, incident: Partial<InsertIncidentsCAPA>): Promise<IncidentsCAPA>;
  deleteIncident(id: string): Promise<void>;

  // PMS Feedback operations
  getPMSFeedback(): Promise<PMSFeedback[]>;
  getPMSFeedbackItem(id: string): Promise<PMSFeedback | undefined>;
  createPMSFeedback(feedback: InsertPMSFeedback): Promise<PMSFeedback>;
  updatePMSFeedback(id: string, feedback: Partial<InsertPMSFeedback>): Promise<PMSFeedback>;
  deletePMSFeedback(id: string): Promise<void>;

  // GDPR Register operations
  getGDPRRegisters(): Promise<GDPRRegister[]>;
  getGDPRRegister(id: string): Promise<GDPRRegister | undefined>;
  createGDPRRegister(gdpr: InsertGDPRRegister): Promise<GDPRRegister>;
  updateGDPRRegister(id: string, gdpr: Partial<InsertGDPRRegister>): Promise<GDPRRegister>;
  deleteGDPRRegister(id: string): Promise<void>;

  // DPIA operations
  getDPIAs(): Promise<DPIA[]>;
  getDPIA(id: string): Promise<DPIA | undefined>;
  createDPIA(dpiaData: InsertDPIA): Promise<DPIA>;
  updateDPIA(id: string, dpiaData: Partial<InsertDPIA>): Promise<DPIA>;
  deleteDPIA(id: string): Promise<void>;

  // Advisory Meetings operations
  getAdvisoryMeetings(): Promise<AdvisoryMeetings[]>;
  getAdvisoryMeeting(id: string): Promise<AdvisoryMeetings | undefined>;
  createAdvisoryMeeting(meeting: InsertAdvisoryMeetings): Promise<AdvisoryMeetings>;
  updateAdvisoryMeeting(id: string, meeting: Partial<InsertAdvisoryMeetings>): Promise<AdvisoryMeetings>;
  deleteAdvisoryMeeting(id: string): Promise<void>;

  // Intended Use operations
  getIntendedUse(): Promise<IntendedUse | undefined>;
  createIntendedUse(intendedUseData: InsertIntendedUse): Promise<IntendedUse>;
  updateIntendedUse(id: string, intendedUseData: Partial<InsertIntendedUse>): Promise<IntendedUse>;

  // Settings operations
  getSettings(): Promise<Settings | undefined>;
  createSettings(settingsData: InsertSettings): Promise<Settings>;
  updateSettings(id: string, settingsData: Partial<InsertSettings>): Promise<Settings>;

  // KPI calculations
  getOpenHighRisks(): Promise<number>;
  getOverdueCAPAs(): Promise<number>;
  getPendingApprovals(): Promise<number>;
  getDocsToReview(): Promise<number>;

  // Seed data
  seedData(): Promise<void>;
  
  // Quality gate calculation
  recalculateQualityGate(releaseId: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  // Risk Register operations
  async getRisks(): Promise<RiskRegister[]> {
    return await db.select().from(riskRegister).orderBy(desc(riskRegister.createdAt));
  }

  async getRisk(id: string): Promise<RiskRegister | undefined> {
    const [risk] = await db.select().from(riskRegister).where(eq(riskRegister.id, id));
    return risk;
  }

  async createRisk(risk: InsertRiskRegister): Promise<RiskRegister> {
    // Calculate initial score
    const severityValue = parseInt(risk.severity.slice(1));
    const probabilityValue = parseInt(risk.probability.slice(1));
    const initialScore = severityValue * probabilityValue;
    
    // Calculate residual score if residual values exist
    let residualScore = null;
    if (risk.residualSeverity && risk.residualProbability) {
      const residualSeverityValue = parseInt(risk.residualSeverity.slice(1));
      const residualProbabilityValue = parseInt(risk.residualProbability.slice(1));
      residualScore = residualSeverityValue * residualProbabilityValue;
    }

    const [newRisk] = await db
      .insert(riskRegister)
      .values({
        ...risk,
        initialScore,
        residualScore,
      })
      .returning();
    return newRisk;
  }

  async updateRisk(id: string, risk: Partial<InsertRiskRegister>): Promise<RiskRegister> {
    let updateData: any = { ...risk };
    
    // Recalculate scores if severity or probability changed
    if (risk.severity && risk.probability) {
      const severityValue = parseInt(risk.severity.slice(1));
      const probabilityValue = parseInt(risk.probability.slice(1));
      updateData.initialScore = severityValue * probabilityValue;
    }
    
    if (risk.residualSeverity && risk.residualProbability) {
      const residualSeverityValue = parseInt(risk.residualSeverity.slice(1));
      const residualProbabilityValue = parseInt(risk.residualProbability.slice(1));
      updateData.residualScore = residualSeverityValue * residualProbabilityValue;
    }

    const [updatedRisk] = await db
      .update(riskRegister)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(riskRegister.id, id))
      .returning();
    return updatedRisk;
  }

  async deleteRisk(id: string): Promise<void> {
    await db.delete(riskRegister).where(eq(riskRegister.id, id));
  }

  // Disclaimers & IFU operations
  async getDisclaimers(): Promise<DisclaimersIFU[]> {
    return await db.select().from(disclaimersIFU).orderBy(desc(disclaimersIFU.createdAt));
  }

  async getDisclaimer(id: string): Promise<DisclaimersIFU | undefined> {
    const [disclaimer] = await db.select().from(disclaimersIFU).where(eq(disclaimersIFU.id, id));
    return disclaimer;
  }

  async createDisclaimer(disclaimer: InsertDisclaimersIFU): Promise<DisclaimersIFU> {
    const [newDisclaimer] = await db.insert(disclaimersIFU).values(disclaimer).returning();
    return newDisclaimer;
  }

  async updateDisclaimer(id: string, disclaimer: Partial<InsertDisclaimersIFU>): Promise<DisclaimersIFU> {
    const [updatedDisclaimer] = await db
      .update(disclaimersIFU)
      .set({ ...disclaimer, updatedAt: new Date() })
      .where(eq(disclaimersIFU.id, id))
      .returning();
    return updatedDisclaimer;
  }

  async deleteDisclaimer(id: string): Promise<void> {
    await db.delete(disclaimersIFU).where(eq(disclaimersIFU.id, id));
  }

  // Test Cases operations
  async getTestCases(): Promise<TestCases[]> {
    return await db.select().from(testCases).orderBy(desc(testCases.createdAt));
  }

  async getTestCase(id: string): Promise<TestCases | undefined> {
    const [testCase] = await db.select().from(testCases).where(eq(testCases.id, id));
    return testCase;
  }

  async createTestCase(testCase: InsertTestCases): Promise<TestCases> {
    const [newTestCase] = await db.insert(testCases).values(testCase).returning();
    return newTestCase;
  }

  async updateTestCase(id: string, testCase: Partial<InsertTestCases>): Promise<TestCases> {
    const [updatedTestCase] = await db
      .update(testCases)
      .set({ ...testCase, updatedAt: new Date() })
      .where(eq(testCases.id, id))
      .returning();
    return updatedTestCase;
  }

  async deleteTestCase(id: string): Promise<void> {
    await db.delete(testCases).where(eq(testCases.id, id));
  }

  // Releases operations
  async getReleases(): Promise<Releases[]> {
    return await db.select().from(releases).orderBy(desc(releases.date));
  }

  async getRelease(id: string): Promise<Releases | undefined> {
    const [release] = await db.select().from(releases).where(eq(releases.id, id));
    return release;
  }

  async createRelease(release: InsertReleases): Promise<Releases> {
    const [newRelease] = await db.insert(releases).values(release).returning();
    return newRelease;
  }

  async updateRelease(id: string, release: Partial<InsertReleases>): Promise<Releases> {
    const [updatedRelease] = await db
      .update(releases)
      .set({ ...release, updatedAt: new Date() })
      .where(eq(releases.id, id))
      .returning();
    
    // Recalculate quality gate if status is changing to QA
    if (release.status === "QA") {
      await this.recalculateQualityGate(id);
    }
    
    return updatedRelease;
  }

  async deleteRelease(id: string): Promise<void> {
    await db.delete(releases).where(eq(releases.id, id));
  }

  // Incidents & CAPA operations
  async getIncidents(): Promise<IncidentsCAPA[]> {
    return await db.select().from(incidentsCAPA).orderBy(desc(incidentsCAPA.createdAt));
  }

  async getIncident(id: string): Promise<IncidentsCAPA | undefined> {
    const [incident] = await db.select().from(incidentsCAPA).where(eq(incidentsCAPA.id, id));
    return incident;
  }

  async createIncident(incident: InsertIncidentsCAPA): Promise<IncidentsCAPA> {
    const [newIncident] = await db.insert(incidentsCAPA).values(incident).returning();
    return newIncident;
  }

  async updateIncident(id: string, incident: Partial<InsertIncidentsCAPA>): Promise<IncidentsCAPA> {
    const [updatedIncident] = await db
      .update(incidentsCAPA)
      .set({ ...incident, updatedAt: new Date() })
      .where(eq(incidentsCAPA.id, id))
      .returning();
    return updatedIncident;
  }

  async deleteIncident(id: string): Promise<void> {
    await db.delete(incidentsCAPA).where(eq(incidentsCAPA.id, id));
  }

  // PMS Feedback operations
  async getPMSFeedback(): Promise<PMSFeedback[]> {
    return await db.select().from(pmsFeedback).orderBy(desc(pmsFeedback.date));
  }

  async getPMSFeedbackItem(id: string): Promise<PMSFeedback | undefined> {
    const [feedback] = await db.select().from(pmsFeedback).where(eq(pmsFeedback.id, id));
    return feedback;
  }

  async createPMSFeedback(feedback: InsertPMSFeedback): Promise<PMSFeedback> {
    const [newFeedback] = await db.insert(pmsFeedback).values(feedback).returning();
    return newFeedback;
  }

  async updatePMSFeedback(id: string, feedback: Partial<InsertPMSFeedback>): Promise<PMSFeedback> {
    const [updatedFeedback] = await db
      .update(pmsFeedback)
      .set({ ...feedback, updatedAt: new Date() })
      .where(eq(pmsFeedback.id, id))
      .returning();
    return updatedFeedback;
  }

  async deletePMSFeedback(id: string): Promise<void> {
    await db.delete(pmsFeedback).where(eq(pmsFeedback.id, id));
  }

  // GDPR Register operations
  async getGDPRRegisters(): Promise<GDPRRegister[]> {
    return await db.select().from(gdprRegister).orderBy(desc(gdprRegister.createdAt));
  }

  async getGDPRRegister(id: string): Promise<GDPRRegister | undefined> {
    const [gdpr] = await db.select().from(gdprRegister).where(eq(gdprRegister.id, id));
    return gdpr;
  }

  async createGDPRRegister(gdpr: InsertGDPRRegister): Promise<GDPRRegister> {
    const [newGDPR] = await db.insert(gdprRegister).values(gdpr).returning();
    return newGDPR;
  }

  async updateGDPRRegister(id: string, gdpr: Partial<InsertGDPRRegister>): Promise<GDPRRegister> {
    const [updatedGDPR] = await db
      .update(gdprRegister)
      .set({ ...gdpr, updatedAt: new Date() })
      .where(eq(gdprRegister.id, id))
      .returning();
    return updatedGDPR;
  }

  async deleteGDPRRegister(id: string): Promise<void> {
    await db.delete(gdprRegister).where(eq(gdprRegister.id, id));
  }

  // DPIA operations
  async getDPIAs(): Promise<DPIA[]> {
    return await db.select().from(dpia).orderBy(desc(dpia.createdAt));
  }

  async getDPIA(id: string): Promise<DPIA | undefined> {
    const [dpiaRecord] = await db.select().from(dpia).where(eq(dpia.id, id));
    return dpiaRecord;
  }

  async createDPIA(dpiaData: InsertDPIA): Promise<DPIA> {
    const [newDPIA] = await db.insert(dpia).values(dpiaData).returning();
    return newDPIA;
  }

  async updateDPIA(id: string, dpiaData: Partial<InsertDPIA>): Promise<DPIA> {
    const [updatedDPIA] = await db
      .update(dpia)
      .set({ ...dpiaData, updatedAt: new Date() })
      .where(eq(dpia.id, id))
      .returning();
    return updatedDPIA;
  }

  async deleteDPIA(id: string): Promise<void> {
    await db.delete(dpia).where(eq(dpia.id, id));
  }

  // Advisory Meetings operations
  async getAdvisoryMeetings(): Promise<AdvisoryMeetings[]> {
    return await db.select().from(advisoryMeetings).orderBy(desc(advisoryMeetings.date));
  }

  async getAdvisoryMeeting(id: string): Promise<AdvisoryMeetings | undefined> {
    const [meeting] = await db.select().from(advisoryMeetings).where(eq(advisoryMeetings.id, id));
    return meeting;
  }

  async createAdvisoryMeeting(meeting: InsertAdvisoryMeetings): Promise<AdvisoryMeetings> {
    const [newMeeting] = await db.insert(advisoryMeetings).values(meeting).returning();
    return newMeeting;
  }

  async updateAdvisoryMeeting(id: string, meeting: Partial<InsertAdvisoryMeetings>): Promise<AdvisoryMeetings> {
    const [updatedMeeting] = await db
      .update(advisoryMeetings)
      .set({ ...meeting, updatedAt: new Date() })
      .where(eq(advisoryMeetings.id, id))
      .returning();
    return updatedMeeting;
  }

  async deleteAdvisoryMeeting(id: string): Promise<void> {
    await db.delete(advisoryMeetings).where(eq(advisoryMeetings.id, id));
  }

  // Intended Use operations
  async getIntendedUse(): Promise<IntendedUse | undefined> {
    const [intendedUseRecord] = await db.select().from(intendedUse).limit(1);
    return intendedUseRecord;
  }

  async createIntendedUse(intendedUseData: InsertIntendedUse): Promise<IntendedUse> {
    const [newIntendedUse] = await db.insert(intendedUse).values(intendedUseData).returning();
    return newIntendedUse;
  }

  async updateIntendedUse(id: string, intendedUseData: Partial<InsertIntendedUse>): Promise<IntendedUse> {
    const [updatedIntendedUse] = await db
      .update(intendedUse)
      .set({ ...intendedUseData, updatedAt: new Date() })
      .where(eq(intendedUse.id, id))
      .returning();
    return updatedIntendedUse;
  }

  // Settings operations
  async getSettings(): Promise<Settings | undefined> {
    const [settingsRecord] = await db.select().from(settings).limit(1);
    return settingsRecord;
  }

  async createSettings(settingsData: InsertSettings): Promise<Settings> {
    const [newSettings] = await db.insert(settings).values(settingsData).returning();
    return newSettings;
  }

  async updateSettings(id: string, settingsData: Partial<InsertSettings>): Promise<Settings> {
    const [updatedSettings] = await db
      .update(settings)
      .set({ ...settingsData, updatedAt: new Date() })
      .where(eq(settings.id, id))
      .returning();
    return updatedSettings;
  }

  // Mock data for testing
  private getMockData() {
    if (process.env.DATABASE_URL?.startsWith('file:')) {
      return {
        settings: {
          id: '1',
          companyName: "Heeko (Test Mode)",
          companyAddress: "Paris, France",
          ceSignerName: "Test User",
          ceSignerTitle: "CEO",
          emergencyNumbers: "15/112",
          createdAt: new Date(),
          updatedAt: new Date()
        },
        risks: [
          {
            id: '1',
            title: 'Sample High Risk',
            description: 'This is a sample high-risk item for testing',
            initialScore: 16,
            residualScore: 8,
            acceptable: false,
            status: 'Open',
            severity: 'High',
            owner: 'test-user',
            createdAt: new Date(),
            updatedAt: new Date()
          }
        ],
        disclaimers: [
          {
            id: '1',
            type: 'Medical Device',
            text: 'This is a Class I medical device. Please consult healthcare professionals.',
            version: 'v1.0',
            active: true,
            createdAt: new Date(),
            updatedAt: new Date()
          }
        ]
      };
    }
    return null;
  }

  // KPI calculations
  async getOpenHighRisks(): Promise<number> {
    const mockData = this.getMockData();
    if (mockData) {
      return mockData.risks.filter(r => r.status === 'Open' && r.initialScore >= 15).length;
    }
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(riskRegister)
      .where(
        and(
          or(
            sql`substring(${riskRegister.severity}, 2)::int >= 4`,
            sql`substring(${riskRegister.probability}, 2)::int >= 4`
          ),
          sql`${riskRegister.status} != 'Closed'`
        )
      );
    return result[0]?.count || 0;
  }

  async getOverdueCAPAs(): Promise<number> {
    const today = new Date();
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(incidentsCAPA)
      .where(
        and(
          sql`${incidentsCAPA.dueDate} < ${today}`,
          sql`${incidentsCAPA.status} != 'Closed'`
        )
      );
    return result[0]?.count || 0;
  }

  async getPendingApprovals(): Promise<number> {
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(releases)
      .where(
        and(
          eq(releases.status, "QA"),
          eq(releases.qualityGate, true)
        )
      );
    return result[0]?.count || 0;
  }

  async getDocsToReview(): Promise<number> {
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);
    
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(disclaimersIFU)
      .where(
        and(
          eq(disclaimersIFU.active, true),
          sql`${disclaimersIFU.approvedAt} < ${twelveMonthsAgo}`
        )
      );
    return result[0]?.count || 0;
  }

  // Seed data
  async seedData(): Promise<void> {
    // Skip seeding if using mock database
    if (process.env.DATABASE_URL?.startsWith('file:')) {
      console.log('Skipping seeding for mock database');
      return;
    }
    
    // Create demo user for Vercel deployment
    if (process.env.VERCEL || !process.env.REPLIT_DOMAINS) {
      const existingUser = await this.getUser('demo-user-123');
      if (!existingUser) {
        await this.upsertUser({
          id: 'demo-user-123',
          email: 'demo@heeko.com',
          firstName: 'Demo',
          lastName: 'User',
          role: 'admin',
          createdAt: new Date(),
          updatedAt: new Date()
        });
        console.log('Created demo user for Vercel deployment');
      }
    }
    
    // Create default settings
    const existingSettings = await this.getSettings();
    if (!existingSettings) {
      await this.createSettings({
        companyName: "Heeko",
        companyAddress: "Paris, France",
        ceSignerName: "Ben Martin",
        ceSignerTitle: "CEO",
        emergencyNumbers: "15/112",
      });
    }

    // Create intended use
    const existingIntendedUse = await this.getIntendedUse();
    if (!existingIntendedUse) {
      await this.createIntendedUse({
        title: "Heeko – Intended Use",
        body: "Heeko is a wellness & health tracking software ('AI Health Journal'). It lets users collect and review information related to sleep, stress, digestion, activity and lifestyle, and generates summaries to facilitate discussion with a healthcare professional. Heeko does not provide diagnosis or prescriptions. In case of severe or persistent symptoms, users must consult a professional or call emergency services (15/112).",
        version: "v1.0",
      });
    }

    // Create example disclaimers
    const existingDisclaimers = await this.getDisclaimers();
    if (existingDisclaimers.length === 0) {
      await this.createDisclaimer({
        type: "Onboarding",
        text: "Heeko is a wellness & tracking tool. It does not replace medical advice.",
        version: "v1.0",
        active: true,
      });

      await this.createDisclaimer({
        type: "InAppBanner",
        text: "⚠️ If you feel a severe or unusual symptom (chest pain, fainting…), call emergency (15/112).",
        version: "v1.0",
        active: true,
      });

      await this.createDisclaimer({
        type: "ExportPDF",
        text: "This document is auto-generated for information only. It is not a diagnosis and must be interpreted by a healthcare professional.",
        version: "v1.0",
        active: true,
      });
    }

    // Create example risks
    const existingRisks = await this.getRisks();
    if (existingRisks.length === 0) {
      await this.createRisk({
        title: "User interprets AI answer as diagnosis",
        hazard: "AI-generated health insights might be misinterpreted by users as medical diagnoses",
        situation: "User receives AI-generated health summary and treats it as medical advice",
        harm: "Delayed medical treatment, inappropriate self-treatment",
        severity: "S4",
        probability: "P3",
        mitigations: "Clear disclaimers in all AI responses, prominent emergency contact information, user education during onboarding",
        residualSeverity: "S2",
        residualProbability: "P2",
        acceptable: true,
        status: "Verified",
      });

      await this.createRisk({
        title: "Emergency symptom not triaged (chest pain)",
        hazard: "Life-threatening symptoms not properly escalated to emergency services",
        situation: "User reports severe symptoms through the app but continues using it instead of calling emergency",
        harm: "Delayed emergency care, potential death",
        severity: "S5",
        probability: "P2",
        mitigations: "Red banner for emergency symptoms, automatic emergency service prompts",
        residualSeverity: "S3",
        residualProbability: "P1",
        acceptable: true,
        status: "Mitigated",
      });
    }

    // Create example test cases
    const existingTestCases = await this.getTestCases();
    if (existingTestCases.length === 0) {
      await this.createTestCase({
        title: "Chat answer formatting",
        type: "Functional",
        steps: "1. Submit health question to AI chat\n2. Review response format\n3. Check disclaimer presence",
        expected: "Response includes proper formatting and disclaimer",
        result: "Pass",
      });

      await this.createTestCase({
        title: "Questionnaire submission",
        type: "Functional",
        steps: "1. Complete health questionnaire\n2. Submit responses\n3. Verify data storage",
        expected: "Data saved correctly and confirmation shown",
        result: "Pass",
      });

      await this.createTestCase({
        title: "Export PDF contains disclaimer",
        type: "Safety",
        steps: "1. Generate PDF export\n2. Check first page\n3. Verify disclaimer text",
        expected: "Disclaimer prominently displayed on PDF",
        result: "Pass",
      });
    }

    // Create example release
    const existingReleases = await this.getReleases();
    if (existingReleases.length === 0) {
      const newRelease = await this.createRelease({
        version: "v0.5.2",
        date: new Date(),
        type: "Minor",
        changelog: "- Enhanced AI health insights\n- Improved disclaimer visibility\n- Bug fixes for export functionality",
        status: "Live",
        notes: "Release includes critical safety improvements",
      });
      
      // Update the quality gate separately
      await this.updateRelease(newRelease.id, { qualityGate: true });
    }

    // Create example GDPR register
    const existingGDPR = await this.getGDPRRegisters();
    if (existingGDPR.length === 0) {
      await this.createGDPRRegister({
        processingName: "Chat LLM request",
        purpose: "Provide AI-powered health insights to users",
        legalBasis: "Explicit consent",
        dataCategories: ["Health", "Profile"],
        recipients: "LLM provider (pseudonymized)",
        transferOutsideEU: true,
        retention: "12 months",
        securityMeasures: ["Pseudonymization", "Minimization"],
      });
    }

    // Create example PMS feedback
    const existingPMS = await this.getPMSFeedback();
    if (existingPMS.length === 0) {
      await this.createPMSFeedback({
        date: new Date(),
        source: "Beta user",
        feedback: "The disclaimer could be more prominent in the chat interface",
        action: "Increase font size and add warning icon to disclaimers",
        done: true,
      });

      await this.createPMSFeedback({
        date: new Date(),
        source: "App review",
        feedback: "Love the health insights, very helpful for doctor visits",
        action: "Continue improving AI accuracy and user education",
        done: false,
      });
    }
  }

  // Quality gate calculation
  async recalculateQualityGate(releaseId: string): Promise<void> {
    // Get all test cases linked to this release
    const linkedTests = await db
      .select()
      .from(testCases)
      .where(eq(testCases.releaseId, releaseId));
    
    // Get all risks linked to this release  
    const linkedRisks = await db
      .select()
      .from(riskRegister)
      .where(eq(riskRegister.linkedReleaseId, releaseId));
    
    // Calculate quality gate: all tests must pass, all risks must be mitigated/verified
    const allTestsPass = linkedTests.length > 0 && linkedTests.every((test: any) => test.result === "Pass");
    const allRisksHandled = linkedRisks.every((risk: any) => 
      risk.status === "Mitigated" || risk.status === "Verified"
    );
    
    const qualityGate = allTestsPass && allRisksHandled;
    
    // Update the release
    await db
      .update(releases)
      .set({ qualityGate, updatedAt: new Date() })
      .where(eq(releases.id, releaseId));
  }
}

export const storage = new DatabaseStorage();
