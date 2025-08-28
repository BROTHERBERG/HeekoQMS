import { storage } from "./storage";
import { eq, and, sql } from "drizzle-orm";
import { riskRegister, incidentsCAPA, releases, disclaimersIFU, testCases } from "@shared/schema";
import { db } from "./db";

export class AutomationService {
  // High-risk notification automation
  async checkHighRiskNotifications(): Promise<string[]> {
    const notifications: string[] = [];
    
    // Get risks with high severity or probability that are still open
    const highRisks = await db
      .select()
      .from(riskRegister)
      .where(
        and(
          sql`(substring(${riskRegister.severity}, 2)::int >= 4 OR substring(${riskRegister.probability}, 2)::int >= 4)`,
          eq(riskRegister.status, "Open")
        )
      );

    if (highRisks.length > 0) {
      notifications.push(`⚠️ ${highRisks.length} high-priority risk(s) require attention:
${highRisks.map((r: any) => `- ${r.title}`).join('\n')}`);
    }

    return notifications;
  }

  // Overdue CAPA notification automation
  async checkOverdueCAPAs(): Promise<string[]> {
    const notifications: string[] = [];
    const today = new Date();
    
    const overdueIncidents = await db
      .select()
      .from(incidentsCAPA)
      .where(
        and(
          sql`${incidentsCAPA.dueDate} < ${today}`,
          sql`${incidentsCAPA.status} != 'Closed'`
        )
      );

    if (overdueIncidents.length > 0) {
      notifications.push(`🔴 ${overdueIncidents.length} CAPA(s) are overdue:
${overdueIncidents.map((i: any) => `- ${i.title} (Due: ${new Date(i.dueDate!).toLocaleDateString()})`).join('\n')}`);
    }

    return notifications;
  }

  // Critical incident auto-risk creation
  async handleCriticalIncident(incidentId: string): Promise<void> {
    const incident = await storage.getIncident(incidentId);
    
    if (incident && incident.severity === "Critical") {
      // Auto-create a related risk
      const riskData = {
        title: `Risk from critical incident: ${incident.title}`,
        hazard: `Critical incident: ${incident.description}`,
        situation: "System or process failure leading to critical incident",
        harm: "Potential recurring issues or system-wide failures",
        severity: "S4" as const,
        probability: "P3" as const,
        mitigations: `Investigation required. Root cause: ${incident.rootCause || 'TBD'}`,
        status: "Open" as const,
        acceptable: false,
      };

      const createdRisk = await storage.createRisk(riskData);
      
      // Link the risk back to the incident
      await storage.updateIncident(incidentId, {
        relatedRiskId: createdRisk.id
      });
    }
  }

  // Quality gate validation
  async validateQualityGate(releaseId: string): Promise<{ passed: boolean; issues: string[] }> {
    const issues: string[] = [];
    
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

    // Check if all tests pass
    const failedTests = linkedTests.filter((test: any) => test.result !== "Pass");
    if (failedTests.length > 0) {
      issues.push(`${failedTests.length} test(s) have not passed`);
    }

    // Check if all risks are handled
    const unhandledRisks = linkedRisks.filter((risk: any) => 
      risk.status !== "Mitigated" && risk.status !== "Verified"
    );
    if (unhandledRisks.length > 0) {
      issues.push(`${unhandledRisks.length} risk(s) are not properly mitigated`);
    }

    // At least one test must be executed
    if (linkedTests.length === 0) {
      issues.push("No tests have been executed for this release");
    }

    const passed = issues.length === 0;
    
    // Update the quality gate status directly in the database
    await db
      .update(releases)
      .set({ qualityGate: passed, updatedAt: new Date() })
      .where(eq(releases.id, releaseId));
    
    return { passed, issues };
  }

  // Monthly disclaimer review reminder
  async checkDisclaimerReview(): Promise<string[]> {
    const notifications: string[] = [];
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);
    
    const staleDisclaimers = await db
      .select()
      .from(disclaimersIFU)
      .where(
        and(
          eq(disclaimersIFU.active, true),
          sql`${disclaimersIFU.approvedAt} < ${twelveMonthsAgo}`
        )
      );

    if (staleDisclaimers.length > 0) {
      notifications.push(`📋 ${staleDisclaimers.length} disclaimer(s) require annual review:
${staleDisclaimers.map((d: any) => `- ${d.type} (Last approved: ${new Date(d.approvedAt!).toLocaleDateString()})`).join('\n')}`);
    }

    return notifications;
  }

  // GDPR compliance guardrails
  async validateGDPRCompliance(gdprId: string): Promise<{ compliant: boolean; violations: string[] }> {
    const violations: string[] = [];
    const gdprRecord = await storage.getGDPRRegister(gdprId);
    
    if (!gdprRecord) {
      return { compliant: false, violations: ["GDPR record not found"] };
    }

    // Check critical compliance rules
    if (gdprRecord.processingName === "Chat LLM request") {
      if (gdprRecord.transferOutsideEU && gdprRecord.legalBasis !== "Explicit consent") {
        violations.push("LLM processing with EU data transfer requires explicit consent");
      }
      
      if (gdprRecord.transferOutsideEU && !gdprRecord.dpiaLink) {
        violations.push("EU data transfer requires SCC documentation");
      }

      const securityMeasures = gdprRecord.securityMeasures as string[] || [];
      if (!securityMeasures.includes("Pseudonymization")) {
        violations.push("LLM processing requires pseudonymization safeguards");
      }
    }

    return { compliant: violations.length === 0, violations };
  }

  // Run all daily automations
  async runDailyAutomations(): Promise<{ notifications: string[]; actions: string[] }> {
    const notifications: string[] = [];
    const actions: string[] = [];

    try {
      // Check high-risk notifications
      const highRiskNotifications = await this.checkHighRiskNotifications();
      notifications.push(...highRiskNotifications);

      // Check overdue CAPAs
      const capaNotifications = await this.checkOverdueCAPAs();
      notifications.push(...capaNotifications);

      // Check disclaimer reviews
      const disclaimerNotifications = await this.checkDisclaimerReview();
      notifications.push(...disclaimerNotifications);

      // Recompute risk scores for all risks (in case of formula changes)
      const allRisks = await storage.getRisks();
      for (const risk of allRisks) {
        if (risk.severity && risk.probability) {
          const updatedScore = parseInt(risk.severity.slice(1)) * parseInt(risk.probability.slice(1));
          if (updatedScore !== risk.initialScore) {
            await storage.updateRisk(risk.id, {});
            actions.push(`Recalculated score for risk: ${risk.title}`);
          }
        }
      }

      actions.push(`Daily automation completed: ${notifications.length} notifications generated`);

    } catch (error) {
      actions.push(`Error in daily automation: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return { notifications, actions };
  }
}

export const automationService = new AutomationService();