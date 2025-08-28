import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { insertRiskRegisterSchema, insertDisclaimersIFUSchema, insertTestCasesSchema, insertReleasesSchema, insertIncidentsCAPASchema, insertPMSFeedbackSchema, insertGDPRRegisterSchema, insertDPIASchema, insertAdvisoryMeetingsSchema, insertIntendedUseSchema, insertSettingsSchema } from "@shared/schema";
import { automationService } from "./automations";
import { 
  generalRateLimit, 
  authRateLimit, 
  apiRateLimit, 
  securityHeaders, 
  securityLogger, 
  sanitizeInput,
  csrfProtection,
  limitRequestSize,
  secureFileUpload
} from "./security";
import { 
  validateBody, 
  validateQuery, 
  enhancedRiskRegisterSchema, 
  searchQuerySchema,
  validateContentSecurityPolicy 
} from "./validation";
import { logger, requestLogger, errorLogger } from "./logger";
import { z } from "zod";
import "./types"; // Import type declarations

// Helper function to check user roles
function hasPermission(userRole: string, requiredRoles: string[]): boolean {
  const roleHierarchy = {
    admin: 5,
    cxo: 5,
    tech: 3,
    clinician: 2,
    viewer: 1
  };
  
  const userLevel = roleHierarchy[userRole as keyof typeof roleHierarchy] || 0;
  return requiredRoles.some(role => {
    const requiredLevel = roleHierarchy[role as keyof typeof roleHierarchy] || 0;
    return userLevel >= requiredLevel;
  });
}

// Middleware to check permissions
function requireRole(roles: string[]) {
  return async (req: any, res: any, next: any) => {
    const userId = req.user?.claims?.sub;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const user = await storage.getUser(userId);
    if (!user || !hasPermission(user.role || "viewer", roles)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }

    req.userRole = user.role;
    next();
  };
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Security middleware (applied to all routes)
  app.use(securityHeaders);
  app.use(requestLogger);
  app.use(securityLogger);
  app.use(generalRateLimit);
  app.use(sanitizeInput);
  app.use(limitRequestSize(1024 * 1024)); // 1MB limit for most requests
  
  // Auth middleware
  await setupAuth(app);
  
  // Health check endpoint (no rate limiting)
  app.get('/health', (req, res) => {
    res.json({ 
      status: 'ok', 
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0'
    });
  });

  // Auth routes with authentication rate limiting
  app.get('/api/auth/user', authRateLimit, isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Initialize seed data on first request
  app.get('/api/init', async (req, res) => {
    try {
      await storage.seedData();
      res.json({ message: "Application initialized successfully" });
    } catch (error) {
      console.error("Error initializing application:", error);
      res.status(500).json({ message: "Failed to initialize application" });
    }
  });

  // KPI endpoints
  app.get('/api/kpis', apiRateLimit, isAuthenticated, async (req, res) => {
    try {
      const [openHighRisks, overdueCAPAs, pendingApprovals, docsToReview] = await Promise.all([
        storage.getOpenHighRisks(),
        storage.getOverdueCAPAs(),
        storage.getPendingApprovals(),
        storage.getDocsToReview()
      ]);

      res.json({
        openHighRisks,
        overdueCAPAs,
        pendingApprovals,
        docsToReview
      });
    } catch (error) {
      console.error("Error fetching KPIs:", error);
      res.status(500).json({ message: "Failed to fetch KPIs" });
    }
  });

  // Risk Register routes
  app.get('/api/risks', apiRateLimit, isAuthenticated, async (req, res) => {
    try {
      const risks = await storage.getRisks();
      res.json(risks);
    } catch (error) {
      console.error("Error fetching risks:", error);
      res.status(500).json({ message: "Failed to fetch risks" });
    }
  });

  app.get('/api/risks/:id', apiRateLimit, isAuthenticated, async (req, res) => {
    try {
      const risk = await storage.getRisk(req.params.id);
      if (!risk) {
        return res.status(404).json({ message: "Risk not found" });
      }
      res.json(risk);
    } catch (error) {
      console.error("Error fetching risk:", error);
      res.status(500).json({ message: "Failed to fetch risk" });
    }
  });

  app.post('/api/risks', apiRateLimit, csrfProtection, validateBody(enhancedRiskRegisterSchema), isAuthenticated, requireRole(['admin', 'cxo', 'tech', 'clinician']), async (req, res) => {
    try {
      const validatedData = req.validatedData || insertRiskRegisterSchema.parse(req.body);
      const userId = req.user?.claims?.sub;
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      const risk = await storage.createRisk({ ...validatedData, owner: userId });
      res.status(201).json(risk);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error creating risk:", error);
      res.status(500).json({ message: "Failed to create risk" });
    }
  });

  app.put('/api/risks/:id', apiRateLimit, csrfProtection, validateBody(enhancedRiskRegisterSchema.partial()), isAuthenticated, requireRole(['admin', 'cxo', 'tech', 'clinician']), async (req, res) => {
    try {
      const validatedData = req.validatedData || insertRiskRegisterSchema.partial().parse(req.body);
      const risk = await storage.updateRisk(req.params.id, validatedData);
      res.json(risk);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error updating risk:", error);
      res.status(500).json({ message: "Failed to update risk" });
    }
  });

  app.delete('/api/risks/:id', apiRateLimit, csrfProtection, isAuthenticated, requireRole(['admin', 'cxo', 'tech']), async (req, res) => {
    try {
      await storage.deleteRisk(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting risk:", error);
      res.status(500).json({ message: "Failed to delete risk" });
    }
  });

  // Disclaimers & IFU routes
  app.get('/api/disclaimers', apiRateLimit, isAuthenticated, async (req, res) => {
    try {
      const disclaimers = await storage.getDisclaimers();
      res.json(disclaimers);
    } catch (error) {
      console.error("Error fetching disclaimers:", error);
      res.status(500).json({ message: "Failed to fetch disclaimers" });
    }
  });

  app.post('/api/disclaimers', apiRateLimit, csrfProtection, validateBody(insertDisclaimersIFUSchema), isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const validatedData = req.validatedData || insertDisclaimersIFUSchema.parse(req.body);
      const disclaimer = await storage.createDisclaimer(validatedData);
      res.status(201).json(disclaimer);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error creating disclaimer:", error);
      res.status(500).json({ message: "Failed to create disclaimer" });
    }
  });

  app.put('/api/disclaimers/:id', apiRateLimit, csrfProtection, validateBody(insertDisclaimersIFUSchema.partial()), isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const validatedData = req.validatedData || insertDisclaimersIFUSchema.partial().parse(req.body);
      const disclaimer = await storage.updateDisclaimer(req.params.id, validatedData);
      res.json(disclaimer);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error updating disclaimer:", error);
      res.status(500).json({ message: "Failed to update disclaimer" });
    }
  });

  // Test Cases routes
  app.get('/api/test-cases', apiRateLimit, isAuthenticated, async (req, res) => {
    try {
      const testCases = await storage.getTestCases();
      res.json(testCases);
    } catch (error) {
      console.error("Error fetching test cases:", error);
      res.status(500).json({ message: "Failed to fetch test cases" });
    }
  });

  app.post('/api/test-cases', apiRateLimit, csrfProtection, validateBody(insertTestCasesSchema), isAuthenticated, requireRole(['admin', 'cxo', 'tech']), async (req, res) => {
    try {
      const validatedData = req.validatedData || insertTestCasesSchema.parse(req.body);
      const userId = req.user?.claims?.sub;
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      const testCase = await storage.createTestCase({ ...validatedData, testedBy: userId });
      res.status(201).json(testCase);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error creating test case:", error);
      res.status(500).json({ message: "Failed to create test case" });
    }
  });

  app.put('/api/test-cases/:id', apiRateLimit, csrfProtection, validateBody(insertTestCasesSchema.partial()), isAuthenticated, requireRole(['admin', 'cxo', 'tech']), async (req, res) => {
    try {
      const validatedData = req.validatedData || insertTestCasesSchema.partial().parse(req.body);
      const testCase = await storage.updateTestCase(req.params.id, validatedData);
      res.json(testCase);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error updating test case:", error);
      res.status(500).json({ message: "Failed to update test case" });
    }
  });

  // Releases routes
  app.get('/api/releases', apiRateLimit, isAuthenticated, async (req, res) => {
    try {
      const releases = await storage.getReleases();
      res.json(releases);
    } catch (error) {
      console.error("Error fetching releases:", error);
      res.status(500).json({ message: "Failed to fetch releases" });
    }
  });

  app.post('/api/releases', apiRateLimit, csrfProtection, validateBody(insertReleasesSchema), isAuthenticated, requireRole(['admin', 'cxo', 'tech']), async (req, res) => {
    try {
      const validatedData = req.validatedData || insertReleasesSchema.parse(req.body);
      const release = await storage.createRelease(validatedData);
      res.status(201).json(release);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error creating release:", error);
      res.status(500).json({ message: "Failed to create release" });
    }
  });

  app.put('/api/releases/:id', apiRateLimit, csrfProtection, validateBody(insertReleasesSchema.partial()), isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const validatedData = req.validatedData || insertReleasesSchema.partial().parse(req.body);
      const release = await storage.updateRelease(req.params.id, validatedData);
      res.json(release);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error updating release:", error);
      res.status(500).json({ message: "Failed to update release" });
    }
  });

  // Incidents & CAPA routes
  app.get('/api/incidents', apiRateLimit, isAuthenticated, async (req, res) => {
    try {
      const incidents = await storage.getIncidents();
      res.json(incidents);
    } catch (error) {
      console.error("Error fetching incidents:", error);
      res.status(500).json({ message: "Failed to fetch incidents" });
    }
  });

  app.post('/api/incidents', apiRateLimit, csrfProtection, validateBody(insertIncidentsCAPASchema), isAuthenticated, requireRole(['admin', 'cxo', 'tech']), async (req, res) => {
    try {
      const validatedData = req.validatedData || insertIncidentsCAPASchema.parse(req.body);
      const userId = req.user?.claims?.sub;
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      const incident = await storage.createIncident({ ...validatedData, owner: userId });
      res.status(201).json(incident);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error creating incident:", error);
      res.status(500).json({ message: "Failed to create incident" });
    }
  });

  app.put('/api/incidents/:id', apiRateLimit, csrfProtection, validateBody(insertIncidentsCAPASchema.partial()), isAuthenticated, requireRole(['admin', 'cxo', 'tech']), async (req, res) => {
    try {
      const validatedData = req.validatedData || insertIncidentsCAPASchema.partial().parse(req.body);
      const incident = await storage.updateIncident(req.params.id, validatedData);
      res.json(incident);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error updating incident:", error);
      res.status(500).json({ message: "Failed to update incident" });
    }
  });

  // PMS Feedback routes
  app.get('/api/pms-feedback', apiRateLimit, isAuthenticated, async (req, res) => {
    try {
      const feedback = await storage.getPMSFeedback();
      res.json(feedback);
    } catch (error) {
      console.error("Error fetching PMS feedback:", error);
      res.status(500).json({ message: "Failed to fetch PMS feedback" });
    }
  });

  app.post('/api/pms-feedback', apiRateLimit, csrfProtection, validateBody(insertPMSFeedbackSchema), isAuthenticated, requireRole(['admin', 'cxo', 'tech', 'clinician']), async (req, res) => {
    try {
      const validatedData = req.validatedData || insertPMSFeedbackSchema.parse(req.body);
      const userId = req.user?.claims?.sub;
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      const feedback = await storage.createPMSFeedback({ ...validatedData, owner: userId });
      res.status(201).json(feedback);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error creating PMS feedback:", error);
      res.status(500).json({ message: "Failed to create PMS feedback" });
    }
  });

  // GDPR Register routes
  app.get('/api/gdpr-register', apiRateLimit, isAuthenticated, async (req, res) => {
    try {
      const gdpr = await storage.getGDPRRegisters();
      res.json(gdpr);
    } catch (error) {
      console.error("Error fetching GDPR register:", error);
      res.status(500).json({ message: "Failed to fetch GDPR register" });
    }
  });

  app.post('/api/gdpr-register', apiRateLimit, csrfProtection, validateBody(insertGDPRRegisterSchema), isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const validatedData = req.validatedData || insertGDPRRegisterSchema.parse(req.body);
      const gdpr = await storage.createGDPRRegister(validatedData);
      res.status(201).json(gdpr);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error creating GDPR register:", error);
      res.status(500).json({ message: "Failed to create GDPR register" });
    }
  });

  // DPIA routes
  app.get('/api/dpia', apiRateLimit, isAuthenticated, async (req, res) => {
    try {
      const dpias = await storage.getDPIAs();
      res.json(dpias);
    } catch (error) {
      console.error("Error fetching DPIAs:", error);
      res.status(500).json({ message: "Failed to fetch DPIAs" });
    }
  });

  app.post('/api/dpia', apiRateLimit, csrfProtection, validateBody(insertDPIASchema), isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const validatedData = req.validatedData || insertDPIASchema.parse(req.body);
      const dpia = await storage.createDPIA(validatedData);
      res.status(201).json(dpia);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error creating DPIA:", error);
      res.status(500).json({ message: "Failed to create DPIA" });
    }
  });

  // Advisory Meetings routes
  app.get('/api/advisory-meetings', apiRateLimit, isAuthenticated, async (req, res) => {
    try {
      const meetings = await storage.getAdvisoryMeetings();
      res.json(meetings);
    } catch (error) {
      console.error("Error fetching advisory meetings:", error);
      res.status(500).json({ message: "Failed to fetch advisory meetings" });
    }
  });

  app.post('/api/advisory-meetings', apiRateLimit, csrfProtection, validateBody(insertAdvisoryMeetingsSchema), isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const validatedData = req.validatedData || insertAdvisoryMeetingsSchema.parse(req.body);
      const meeting = await storage.createAdvisoryMeeting(validatedData);
      res.status(201).json(meeting);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error creating advisory meeting:", error);
      res.status(500).json({ message: "Failed to create advisory meeting" });
    }
  });

  // Intended Use routes
  app.get('/api/intended-use', apiRateLimit, isAuthenticated, async (req, res) => {
    try {
      const intendedUse = await storage.getIntendedUse();
      res.json(intendedUse);
    } catch (error) {
      console.error("Error fetching intended use:", error);
      res.status(500).json({ message: "Failed to fetch intended use" });
    }
  });

  app.post('/api/intended-use', apiRateLimit, csrfProtection, validateBody(insertIntendedUseSchema), isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const validatedData = req.validatedData || insertIntendedUseSchema.parse(req.body);
      const intendedUse = await storage.createIntendedUse(validatedData);
      res.status(201).json(intendedUse);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error creating intended use:", error);
      res.status(500).json({ message: "Failed to create intended use" });
    }
  });

  app.put('/api/intended-use/:id', apiRateLimit, csrfProtection, validateBody(insertIntendedUseSchema.partial()), isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const validatedData = req.validatedData || insertIntendedUseSchema.partial().parse(req.body);
      const intendedUse = await storage.updateIntendedUse(req.params.id, validatedData);
      res.json(intendedUse);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error updating intended use:", error);
      res.status(500).json({ message: "Failed to update intended use" });
    }
  });

  // Settings routes
  app.get('/api/settings', apiRateLimit, isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const settings = await storage.getSettings();
      res.json(settings);
    } catch (error) {
      console.error("Error fetching settings:", error);
      res.status(500).json({ message: "Failed to fetch settings" });
    }
  });

  app.post('/api/settings', apiRateLimit, csrfProtection, validateBody(insertSettingsSchema), isAuthenticated, requireRole(['admin']), async (req, res) => {
    try {
      const validatedData = req.validatedData || insertSettingsSchema.parse(req.body);
      const settings = await storage.createSettings(validatedData);
      res.status(201).json(settings);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error creating settings:", error);
      res.status(500).json({ message: "Failed to create settings" });
    }
  });

  app.put('/api/settings/:id', apiRateLimit, csrfProtection, validateBody(insertSettingsSchema.partial()), isAuthenticated, requireRole(['admin']), async (req, res) => {
    try {
      const validatedData = req.validatedData || insertSettingsSchema.partial().parse(req.body);
      const settings = await storage.updateSettings(req.params.id, validatedData);
      res.json(settings);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error updating settings:", error);
      res.status(500).json({ message: "Failed to update settings" });
    }
  });

  // Export routes
  app.get('/api/exports/technical-file', apiRateLimit, isAuthenticated, async (req, res) => {
    try {
      // Generate Technical File PDF data structure
      const [intendedUse, risks, disclaimers, gdprData, releases, pmsData] = await Promise.all([
        storage.getIntendedUse(),
        storage.getRisks(),
        storage.getDisclaimers(),
        storage.getGDPRRegisters(),
        storage.getReleases(),
        storage.getPMSFeedback()
      ]);

      const technicalFileData = {
        intendedUse,
        risks: risks.map(risk => ({
          id: risk.id,
          title: risk.title,
          initialScore: risk.initialScore,
          residualScore: risk.residualScore,
          acceptable: risk.acceptable,
          status: risk.status
        })),
        disclaimers: disclaimers.filter(d => d.active),
        gdpr: gdprData,
        latestRelease: releases[0],
        pmsLastQuarter: pmsData.filter(p => {
          const threeMonthsAgo = new Date();
          threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
          return new Date(p.date) >= threeMonthsAgo;
        }),
        generatedAt: new Date()
      };

      res.json(technicalFileData);
    } catch (error) {
      console.error("Error generating technical file:", error);
      res.status(500).json({ message: "Failed to generate technical file" });
    }
  });

  app.get('/api/exports/disclaimers-json', apiRateLimit, isAuthenticated, async (req, res) => {
    try {
      const disclaimers = await storage.getDisclaimers();
      const activeDisclaimers = disclaimers.filter(d => d.active);
      
      res.json({
        disclaimers: activeDisclaimers.map(d => ({
          type: d.type,
          text: d.text,
          version: d.version
        })),
        exportedAt: new Date()
      });
    } catch (error) {
      console.error("Error exporting disclaimers:", error);
      res.status(500).json({ message: "Failed to export disclaimers" });
    }
  });

  app.get('/api/exports/csv/:table', apiRateLimit, isAuthenticated, async (req, res) => {
    try {
      const { table } = req.params;
      let data;
      
      switch (table) {
        case 'risks':
          data = await storage.getRisks();
          break;
        case 'test-cases':
          data = await storage.getTestCases();
          break;
        case 'incidents':
          data = await storage.getIncidents();
          break;
        case 'pms-feedback':
          data = await storage.getPMSFeedback();
          break;
        default:
          return res.status(400).json({ message: "Invalid table specified" });
      }

      // Convert to CSV format
      if (data.length === 0) {
        return res.json({ csv: "", records: 0 });
      }

      const headers = Object.keys(data[0]).join(',');
      const rows = data.map(row => 
        Object.values(row).map(value => 
          typeof value === 'string' && value.includes(',') 
            ? `"${value.replace(/"/g, '""')}"` 
            : value
        ).join(',')
      );
      
      const csv = [headers, ...rows].join('\n');
      
      res.json({ csv, records: data.length });
    } catch (error) {
      console.error("Error exporting CSV:", error);
      res.status(500).json({ message: "Failed to export CSV" });
    }
  });

  // Automation routes
  app.post('/api/automations/critical-incident/:id', apiRateLimit, csrfProtection, isAuthenticated, requireRole(['admin', 'cxo', 'tech']), async (req, res) => {
    try {
      await automationService.handleCriticalIncident(req.params.id);
      res.json({ message: "Critical incident automation completed" });
    } catch (error) {
      console.error("Error in critical incident automation:", error);
      res.status(500).json({ message: "Failed to process critical incident automation" });
    }
  });

  app.post('/api/automations/quality-gate/:id', apiRateLimit, csrfProtection, isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const result = await automationService.validateQualityGate(req.params.id);
      res.json(result);
    } catch (error) {
      console.error("Error validating quality gate:", error);
      res.status(500).json({ message: "Failed to validate quality gate" });
    }
  });

  app.get('/api/automations/notifications', apiRateLimit, isAuthenticated, async (req, res) => {
    try {
      const [highRisk, overdue, disclaimers] = await Promise.all([
        automationService.checkHighRiskNotifications(),
        automationService.checkOverdueCAPAs(), 
        automationService.checkDisclaimerReview()
      ]);

      const notifications = [...highRisk, ...overdue, ...disclaimers];
      res.json({ notifications, count: notifications.length });
    } catch (error) {
      console.error("Error getting notifications:", error);
      res.status(500).json({ message: "Failed to get notifications" });
    }
  });

  app.post('/api/automations/gdpr-validate/:id', apiRateLimit, csrfProtection, isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const result = await automationService.validateGDPRCompliance(req.params.id);
      res.json(result);
    } catch (error) {
      console.error("Error validating GDPR compliance:", error);
      res.status(500).json({ message: "Failed to validate GDPR compliance" });
    }
  });

  app.post('/api/automations/daily-run', apiRateLimit, csrfProtection, isAuthenticated, requireRole(['admin']), async (req, res) => {
    try {
      const result = await automationService.runDailyAutomations();
      res.json(result);
    } catch (error) {
      console.error("Error running daily automations:", error);
      res.status(500).json({ message: "Failed to run daily automations" });
    }
  });

  // Error handling middleware (should be last)
  app.use(errorLogger);
  
  const httpServer = createServer(app);

  return httpServer;
}
