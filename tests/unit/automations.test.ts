import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock storage
const mockStorage = {
  getIncident: vi.fn(),
  createRisk: vi.fn(),
  updateIncident: vi.fn(),
  getRelease: vi.fn(),
  getTestCases: vi.fn(),
  getRisks: vi.fn(),
  updateRelease: vi.fn(),
  recalculateQualityGate: vi.fn(),
  getGDPRRegister: vi.fn(),
  getDPIA: vi.fn(),
  getDisclaimers: vi.fn(),
  getPMSFeedback: vi.fn(),
  getIncidents: vi.fn()
};

vi.mock('../../server/storage', () => ({
  storage: mockStorage
}));

// Mock logger
const mockLogger = {
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  audit: vi.fn()
};

vi.mock('../../server/logger', () => ({
  logger: mockLogger
}));

describe('Automation Service', () => {
  let automationService: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    
    // Import automation service after mocking dependencies
    const module = await import('../../server/automations');
    automationService = module.automationService;
  });

  describe('handleCriticalIncident', () => {
    it('should create a risk for critical incidents', async () => {
      const mockIncident = {
        id: 'incident-123',
        title: 'Critical Device Failure',
        severity: 'Critical',
        description: 'Device stopped working unexpectedly',
        owner: 'user-123'
      };

      mockStorage.getIncident.mockResolvedValue(mockIncident);
      mockStorage.createRisk.mockResolvedValue({
        id: 'risk-456',
        title: 'Risk from critical incident: Critical Device Failure'
      });
      mockStorage.updateIncident.mockResolvedValue({});

      await automationService.handleCriticalIncident('incident-123');

      expect(mockStorage.getIncident).toHaveBeenCalledWith('incident-123');
      expect(mockStorage.createRisk).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Risk from critical incident: Critical Device Failure',
          severity: 'S3',
          probability: 'P3',
          status: 'Open',
          acceptable: false
        })
      );
      expect(mockStorage.updateIncident).toHaveBeenCalledWith('incident-123', {
        relatedRiskId: 'risk-456'
      });
      expect(mockLogger.audit).toHaveBeenCalled();
    });

    it('should handle non-critical incidents', async () => {
      const mockIncident = {
        id: 'incident-123',
        title: 'Minor Issue',
        severity: 'Low',
        description: 'Minor cosmetic issue'
      };

      mockStorage.getIncident.mockResolvedValue(mockIncident);

      await automationService.handleCriticalIncident('incident-123');

      expect(mockStorage.createRisk).not.toHaveBeenCalled();
      expect(mockStorage.updateIncident).not.toHaveBeenCalled();
    });

    it('should handle missing incidents', async () => {
      mockStorage.getIncident.mockResolvedValue(null);

      await automationService.handleCriticalIncident('nonexistent-incident');

      expect(mockStorage.createRisk).not.toHaveBeenCalled();
      expect(mockStorage.updateIncident).not.toHaveBeenCalled();
    });
  });

  describe('validateQualityGate', () => {
    it('should validate quality gate when all conditions are met', async () => {
      const mockRelease = {
        id: 'release-123',
        version: '1.0.0',
        qualityGate: false
      };

      const mockTestCases = [
        { id: 'test-1', result: 'Pass', releaseId: 'release-123' },
        { id: 'test-2', result: 'Pass', releaseId: 'release-123' }
      ];

      const mockRisks = [
        { id: 'risk-1', status: 'Mitigated', linkedReleaseId: 'release-123' },
        { id: 'risk-2', status: 'Verified', linkedReleaseId: 'release-123' }
      ];

      mockStorage.getRelease.mockResolvedValue(mockRelease);
      mockStorage.getTestCases.mockResolvedValue(mockTestCases);
      mockStorage.getRisks.mockResolvedValue(mockRisks);
      mockStorage.recalculateQualityGate.mockResolvedValue(undefined);

      const result = await automationService.validateQualityGate('release-123');

      expect(result).toEqual({
        valid: true,
        allTestsPass: true,
        allRisksHandled: true,
        testSummary: {
          total: 2,
          passed: 2,
          failed: 0,
          pending: 0
        },
        riskSummary: {
          total: 2,
          handled: 2,
          open: 0
        }
      });

      expect(mockStorage.recalculateQualityGate).toHaveBeenCalledWith('release-123');
    });

    it('should fail quality gate when tests are failing', async () => {
      const mockRelease = {
        id: 'release-123',
        version: '1.0.0',
        qualityGate: false
      };

      const mockTestCases = [
        { id: 'test-1', result: 'Pass', releaseId: 'release-123' },
        { id: 'test-2', result: 'Fail', releaseId: 'release-123' }
      ];

      const mockRisks = [];

      mockStorage.getRelease.mockResolvedValue(mockRelease);
      mockStorage.getTestCases.mockResolvedValue(mockTestCases);
      mockStorage.getRisks.mockResolvedValue(mockRisks);

      const result = await automationService.validateQualityGate('release-123');

      expect(result).toEqual({
        valid: false,
        allTestsPass: false,
        allRisksHandled: true,
        testSummary: {
          total: 2,
          passed: 1,
          failed: 1,
          pending: 0
        },
        riskSummary: {
          total: 0,
          handled: 0,
          open: 0
        }
      });
    });

    it('should fail quality gate when risks are unhandled', async () => {
      const mockRelease = {
        id: 'release-123',
        version: '1.0.0',
        qualityGate: false
      };

      const mockTestCases = [
        { id: 'test-1', result: 'Pass', releaseId: 'release-123' }
      ];

      const mockRisks = [
        { id: 'risk-1', status: 'Open', linkedReleaseId: 'release-123' }
      ];

      mockStorage.getRelease.mockResolvedValue(mockRelease);
      mockStorage.getTestCases.mockResolvedValue(mockTestCases);
      mockStorage.getRisks.mockResolvedValue(mockRisks);

      const result = await automationService.validateQualityGate('release-123');

      expect(result).toEqual({
        valid: false,
        allTestsPass: true,
        allRisksHandled: false,
        testSummary: {
          total: 1,
          passed: 1,
          failed: 0,
          pending: 0
        },
        riskSummary: {
          total: 1,
          handled: 0,
          open: 1
        }
      });
    });
  });

  describe('checkHighRiskNotifications', () => {
    it('should return notifications for high-risk items', async () => {
      const mockRisks = [
        {
          id: 'risk-1',
          title: 'High Risk Item',
          initialScore: 15,
          residualScore: 12,
          status: 'Open'
        },
        {
          id: 'risk-2',
          title: 'Low Risk Item',
          initialScore: 3,
          residualScore: 2,
          status: 'Mitigated'
        }
      ];

      mockStorage.getRisks.mockResolvedValue(mockRisks);

      const notifications = await automationService.checkHighRiskNotifications();

      expect(notifications).toHaveLength(1);
      expect(notifications[0]).toMatchObject({
        type: 'high-risk',
        title: 'High Risk Alert',
        message: expect.stringContaining('High Risk Item'),
        priority: 'high',
        data: expect.objectContaining({
          riskId: 'risk-1'
        })
      });
    });

    it('should handle empty risk list', async () => {
      mockStorage.getRisks.mockResolvedValue([]);

      const notifications = await automationService.checkHighRiskNotifications();

      expect(notifications).toHaveLength(0);
    });
  });

  describe('checkOverdueCAPAs', () => {
    it('should return notifications for overdue CAPAs', async () => {
      const pastDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // 7 days ago
      
      const mockIncidents = [
        {
          id: 'incident-1',
          title: 'Overdue Incident',
          status: 'Open',
          capaDeadline: pastDate,
          severity: 'High'
        },
        {
          id: 'incident-2',
          title: 'Future Incident',
          status: 'Open',
          capaDeadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          severity: 'Medium'
        }
      ];

      mockStorage.getIncidents.mockResolvedValue(mockIncidents);

      const notifications = await automationService.checkOverdueCAPAs();

      expect(notifications).toHaveLength(1);
      expect(notifications[0]).toMatchObject({
        type: 'overdue-capa',
        title: 'Overdue CAPA',
        message: expect.stringContaining('Overdue Incident'),
        priority: 'urgent',
        data: expect.objectContaining({
          incidentId: 'incident-1'
        })
      });
    });
  });

  describe('validateGDPRCompliance', () => {
    it('should validate GDPR compliance', async () => {
      const mockGDPR = {
        id: 'gdpr-1',
        processingName: 'User Data Processing',
        legalBasis: 'Explicit consent',
        transferOutsideEU: false,
        securityMeasures: ['encryption', 'access-control']
      };

      const mockDPIA = {
        id: 'dpia-1',
        processingActivity: 'User Data Processing',
        riskLevel: 'Low',
        mitigations: 'Standard security measures'
      };

      mockStorage.getGDPRRegister.mockResolvedValue(mockGDPR);
      mockStorage.getDPIA.mockResolvedValue(mockDPIA);

      const result = await automationService.validateGDPRCompliance('gdpr-1');

      expect(result).toEqual({
        compliant: true,
        issues: [],
        recommendations: []
      });
    });

    it('should identify GDPR compliance issues', async () => {
      const mockGDPR = {
        id: 'gdpr-1',
        processingName: 'User Data Processing',
        legalBasis: 'Explicit consent',
        transferOutsideEU: true, // Issue: transfers outside EU without proper safeguards
        securityMeasures: [] // Issue: no security measures listed
      };

      mockStorage.getGDPRRegister.mockResolvedValue(mockGDPR);
      mockStorage.getDPIA.mockResolvedValue(null); // Issue: no DPIA

      const result = await automationService.validateGDPRCompliance('gdpr-1');

      expect(result.compliant).toBe(false);
      expect(result.issues.length).toBeGreaterThan(0);
      expect(result.recommendations.length).toBeGreaterThan(0);
    });
  });

  describe('runDailyAutomations', () => {
    it('should run all daily automation checks', async () => {
      mockStorage.getRisks.mockResolvedValue([]);
      mockStorage.getIncidents.mockResolvedValue([]);
      mockStorage.getDisclaimers.mockResolvedValue([]);

      const result = await automationService.runDailyAutomations();

      expect(result).toMatchObject({
        timestamp: expect.any(String),
        highRiskCount: 0,
        overdueCapaCount: 0,
        disclaimerReviewCount: 0,
        totalNotifications: 0
      });

      expect(mockLogger.info).toHaveBeenCalledWith('Daily automations completed');
    });
  });
});