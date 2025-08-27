import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { insertRiskRegisterSchema, insertDisclaimersIFUSchema, insertTestCasesSchema, insertReleasesSchema, insertIncidentsCAPASchema, insertPMSFeedbackSchema, insertGDPRRegisterSchema, insertDPIASchema, insertAdvisoryMeetingsSchema, insertIntendedUseSchema, insertSettingsSchema } from "@shared/schema";
import { z } from "zod";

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
  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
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
  app.get('/api/kpis', isAuthenticated, async (req, res) => {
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
  app.get('/api/risks', isAuthenticated, async (req, res) => {
    try {
      const risks = await storage.getRisks();
      res.json(risks);
    } catch (error) {
      console.error("Error fetching risks:", error);
      res.status(500).json({ message: "Failed to fetch risks" });
    }
  });

  app.get('/api/risks/:id', isAuthenticated, async (req, res) => {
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

  app.post('/api/risks', isAuthenticated, requireRole(['admin', 'cxo', 'tech', 'clinician']), async (req, res) => {
    try {
      const validatedData = insertRiskRegisterSchema.parse(req.body);
      const userId = req.user.claims.sub;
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

  app.put('/api/risks/:id', isAuthenticated, requireRole(['admin', 'cxo', 'tech', 'clinician']), async (req, res) => {
    try {
      const validatedData = insertRiskRegisterSchema.partial().parse(req.body);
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

  app.delete('/api/risks/:id', isAuthenticated, requireRole(['admin', 'cxo', 'tech']), async (req, res) => {
    try {
      await storage.deleteRisk(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting risk:", error);
      res.status(500).json({ message: "Failed to delete risk" });
    }
  });

  // Disclaimers & IFU routes
  app.get('/api/disclaimers', isAuthenticated, async (req, res) => {
    try {
      const disclaimers = await storage.getDisclaimers();
      res.json(disclaimers);
    } catch (error) {
      console.error("Error fetching disclaimers:", error);
      res.status(500).json({ message: "Failed to fetch disclaimers" });
    }
  });

  app.post('/api/disclaimers', isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const validatedData = insertDisclaimersIFUSchema.parse(req.body);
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

  app.put('/api/disclaimers/:id', isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const validatedData = insertDisclaimersIFUSchema.partial().parse(req.body);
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
  app.get('/api/test-cases', isAuthenticated, async (req, res) => {
    try {
      const testCases = await storage.getTestCases();
      res.json(testCases);
    } catch (error) {
      console.error("Error fetching test cases:", error);
      res.status(500).json({ message: "Failed to fetch test cases" });
    }
  });

  app.post('/api/test-cases', isAuthenticated, requireRole(['admin', 'cxo', 'tech']), async (req, res) => {
    try {
      const validatedData = insertTestCasesSchema.parse(req.body);
      const userId = req.user.claims.sub;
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

  app.put('/api/test-cases/:id', isAuthenticated, requireRole(['admin', 'cxo', 'tech']), async (req, res) => {
    try {
      const validatedData = insertTestCasesSchema.partial().parse(req.body);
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
  app.get('/api/releases', isAuthenticated, async (req, res) => {
    try {
      const releases = await storage.getReleases();
      res.json(releases);
    } catch (error) {
      console.error("Error fetching releases:", error);
      res.status(500).json({ message: "Failed to fetch releases" });
    }
  });

  app.post('/api/releases', isAuthenticated, requireRole(['admin', 'cxo', 'tech']), async (req, res) => {
    try {
      const validatedData = insertReleasesSchema.parse(req.body);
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

  app.put('/api/releases/:id', isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const validatedData = insertReleasesSchema.partial().parse(req.body);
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
  app.get('/api/incidents', isAuthenticated, async (req, res) => {
    try {
      const incidents = await storage.getIncidents();
      res.json(incidents);
    } catch (error) {
      console.error("Error fetching incidents:", error);
      res.status(500).json({ message: "Failed to fetch incidents" });
    }
  });

  app.post('/api/incidents', isAuthenticated, requireRole(['admin', 'cxo', 'tech']), async (req, res) => {
    try {
      const validatedData = insertIncidentsCAPASchema.parse(req.body);
      const userId = req.user.claims.sub;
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

  app.put('/api/incidents/:id', isAuthenticated, requireRole(['admin', 'cxo', 'tech']), async (req, res) => {
    try {
      const validatedData = insertIncidentsCAPASchema.partial().parse(req.body);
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
  app.get('/api/pms-feedback', isAuthenticated, async (req, res) => {
    try {
      const feedback = await storage.getPMSFeedback();
      res.json(feedback);
    } catch (error) {
      console.error("Error fetching PMS feedback:", error);
      res.status(500).json({ message: "Failed to fetch PMS feedback" });
    }
  });

  app.post('/api/pms-feedback', isAuthenticated, requireRole(['admin', 'cxo', 'tech', 'clinician']), async (req, res) => {
    try {
      const validatedData = insertPMSFeedbackSchema.parse(req.body);
      const userId = req.user.claims.sub;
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
  app.get('/api/gdpr-register', isAuthenticated, async (req, res) => {
    try {
      const gdpr = await storage.getGDPRRegisters();
      res.json(gdpr);
    } catch (error) {
      console.error("Error fetching GDPR register:", error);
      res.status(500).json({ message: "Failed to fetch GDPR register" });
    }
  });

  app.post('/api/gdpr-register', isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const validatedData = insertGDPRRegisterSchema.parse(req.body);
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
  app.get('/api/dpia', isAuthenticated, async (req, res) => {
    try {
      const dpias = await storage.getDPIAs();
      res.json(dpias);
    } catch (error) {
      console.error("Error fetching DPIAs:", error);
      res.status(500).json({ message: "Failed to fetch DPIAs" });
    }
  });

  app.post('/api/dpia', isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const validatedData = insertDPIASchema.parse(req.body);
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
  app.get('/api/advisory-meetings', isAuthenticated, async (req, res) => {
    try {
      const meetings = await storage.getAdvisoryMeetings();
      res.json(meetings);
    } catch (error) {
      console.error("Error fetching advisory meetings:", error);
      res.status(500).json({ message: "Failed to fetch advisory meetings" });
    }
  });

  app.post('/api/advisory-meetings', isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const validatedData = insertAdvisoryMeetingsSchema.parse(req.body);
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
  app.get('/api/intended-use', isAuthenticated, async (req, res) => {
    try {
      const intendedUse = await storage.getIntendedUse();
      res.json(intendedUse);
    } catch (error) {
      console.error("Error fetching intended use:", error);
      res.status(500).json({ message: "Failed to fetch intended use" });
    }
  });

  app.post('/api/intended-use', isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const validatedData = insertIntendedUseSchema.parse(req.body);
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

  app.put('/api/intended-use/:id', isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const validatedData = insertIntendedUseSchema.partial().parse(req.body);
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
  app.get('/api/settings', isAuthenticated, requireRole(['admin', 'cxo']), async (req, res) => {
    try {
      const settings = await storage.getSettings();
      res.json(settings);
    } catch (error) {
      console.error("Error fetching settings:", error);
      res.status(500).json({ message: "Failed to fetch settings" });
    }
  });

  app.post('/api/settings', isAuthenticated, requireRole(['admin']), async (req, res) => {
    try {
      const validatedData = insertSettingsSchema.parse(req.body);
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

  app.put('/api/settings/:id', isAuthenticated, requireRole(['admin']), async (req, res) => {
    try {
      const validatedData = insertSettingsSchema.partial().parse(req.body);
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

  const httpServer = createServer(app);

  return httpServer;
}
