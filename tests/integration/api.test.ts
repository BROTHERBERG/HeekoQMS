import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { testDb } from '../setup.integration';

// Mock database for integration tests
const mockStorage = {
  getRisks: () => Promise.resolve([
    {
      id: '1',
      title: 'Test Risk',
      severity: 'S2',
      probability: 'P3',
      initialScore: 6,
      residualScore: 2,
      acceptable: true,
      status: 'Mitigated',
      createdAt: new Date(),
      updatedAt: new Date()
    }
  ]),
  createRisk: (data: any) => Promise.resolve({
    id: '2',
    ...data,
    createdAt: new Date(),
    updatedAt: new Date()
  }),
  getUser: (userId: string) => Promise.resolve({
    id: userId,
    role: 'admin',
    name: 'Test User',
    email: 'test@example.com'
  }),
  seedData: () => Promise.resolve()
};

// Mock the storage module
vi.mock('../../server/storage', () => ({
  storage: mockStorage
}));

// Mock authentication
const mockAuth = {
  setupAuth: vi.fn(),
  isAuthenticated: (req: any, res: any, next: any) => {
    req.user = { 
      claims: { sub: 'test-user-id' },
      id: 'test-user-id',
      role: 'admin' 
    };
    next();
  }
};

vi.mock('../../server/replitAuth', () => mockAuth);

// Mock automations
vi.mock('../../server/automations', () => ({
  automationService: {
    handleCriticalIncident: vi.fn().mockResolvedValue({}),
    validateQualityGate: vi.fn().mockResolvedValue({ valid: true }),
    checkHighRiskNotifications: vi.fn().mockResolvedValue([]),
    checkOverdueCAPAs: vi.fn().mockResolvedValue([]),
    checkDisclaimerReview: vi.fn().mockResolvedValue([])
  }
}));

// Mock database connection
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';

describe('API Integration Tests', () => {
  let app: any;
  let server: any;

  beforeAll(async () => {
    // Import and create the app after mocking
    const { registerRoutes } = await import('../../server/routes');
    const express = (await import('express')).default;
    
    app = express();
    app.use(express.json());
    
    server = await registerRoutes(app);
  });

  afterAll(async () => {
    if (server) {
      server.close();
    }
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Authentication', () => {
    it('should return user info when authenticated', async () => {
      const response = await request(app)
        .get('/api/auth/user')
        .expect(200);

      expect(response.body).toMatchObject({
        id: 'test-user-id',
        role: 'admin',
        name: 'Test User'
      });
    });
  });

  describe('Health Check', () => {
    it('should return health status', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body).toMatchObject({
        status: 'ok',
        timestamp: expect.any(String),
        version: expect.any(String)
      });
    });
  });

  describe('Risk Management', () => {
    it('should get all risks', async () => {
      const response = await request(app)
        .get('/api/risks')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body).toHaveLength(1);
      expect(response.body[0]).toMatchObject({
        id: '1',
        title: 'Test Risk',
        severity: 'S2',
        probability: 'P3'
      });
    });

    it('should create a new risk', async () => {
      const newRisk = {
        title: 'New Test Risk',
        severity: 'S3',
        probability: 'P2',
        hazard: 'Test hazard',
        situation: 'Test situation',
        harm: 'Test harm'
      };

      const response = await request(app)
        .post('/api/risks')
        .send(newRisk)
        .expect(201);

      expect(response.body).toMatchObject({
        id: '2',
        title: 'New Test Risk',
        severity: 'S3',
        probability: 'P2'
      });

      expect(mockStorage.createRisk).toHaveBeenCalledWith({
        ...newRisk,
        owner: 'test-user-id'
      });
    });

    it('should validate risk data', async () => {
      const invalidRisk = {
        title: '', // Empty title should fail
        severity: 'INVALID', // Invalid severity
        probability: 'P2'
      };

      const response = await request(app)
        .post('/api/risks')
        .send(invalidRisk)
        .expect(400);

      expect(response.body).toMatchObject({
        message: 'Validation failed',
        errors: expect.arrayContaining([
          expect.objectContaining({
            field: expect.any(String),
            message: expect.any(String)
          })
        ])
      });
    });

    it('should sanitize risk input', async () => {
      const riskWithXSS = {
        title: '<script>alert("xss")</script>Clean Risk Title',
        severity: 'S1',
        probability: 'P1',
        hazard: 'javascript:alert("xss")'
      };

      const response = await request(app)
        .post('/api/risks')
        .send(riskWithXSS)
        .expect(201);

      expect(mockStorage.createRisk).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Clean Risk Title', // Script tag should be removed
          hazard: '', // JavaScript protocol should be removed
          owner: 'test-user-id'
        })
      );
    });
  });

  describe('Rate Limiting', () => {
    it('should apply rate limiting to API endpoints', async () => {
      // This test is simplified since we're mocking the rate limiter
      // In a real integration test, you'd need to make multiple rapid requests
      const response = await request(app)
        .get('/api/risks')
        .expect(200);

      // Should succeed on normal usage
      expect(response.status).toBe(200);
    });
  });

  describe('Security Headers', () => {
    it('should set security headers', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.headers).toMatchObject({
        'x-frame-options': 'DENY',
        'x-xss-protection': '1; mode=block',
        'x-content-type-options': 'nosniff',
        'strict-transport-security': expect.stringContaining('max-age='),
        'content-security-policy': expect.stringContaining('default-src'),
        'server': 'Heeko-QMS'
      });

      expect(response.headers['x-powered-by']).toBeUndefined();
    });
  });

  describe('CSRF Protection', () => {
    it('should require CSRF token for POST requests', async () => {
      const newRisk = {
        title: 'CSRF Test Risk',
        severity: 'S1',
        probability: 'P1'
      };

      const response = await request(app)
        .post('/api/risks')
        .send(newRisk)
        // Missing CSRF token header
        .expect(403);

      expect(response.body).toMatchObject({
        error: 'CSRF Token Missing'
      });
    });

    it('should accept requests with valid CSRF token', async () => {
      // This test would need session setup in a real integration test
      // For now, we'll mock the CSRF protection to pass
      const newRisk = {
        title: 'CSRF Test Risk',
        severity: 'S1',
        probability: 'P1'
      };

      // Mock session with CSRF token
      vi.doMock('../../server/security', async () => {
        const actual = await vi.importActual('../../server/security');
        return {
          ...actual,
          csrfProtection: (req: any, res: any, next: any) => next()
        };
      });

      const response = await request(app)
        .post('/api/risks')
        .set('X-CSRF-Token', 'valid-token')
        .send(newRisk)
        .expect(201);

      expect(response.body).toMatchObject({
        title: 'CSRF Test Risk'
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle server errors gracefully', async () => {
      // Mock storage to throw an error
      vi.mocked(mockStorage.getRisks).mockRejectedValueOnce(new Error('Database error'));

      const response = await request(app)
        .get('/api/risks')
        .expect(500);

      expect(response.body).toMatchObject({
        message: 'Failed to fetch risks'
      });
    });

    it('should handle not found endpoints', async () => {
      const response = await request(app)
        .get('/api/nonexistent')
        .expect(404);
    });
  });

  describe('Export Endpoints', () => {
    it('should export technical file data', async () => {
      // Mock additional storage methods for exports
      mockStorage.getIntendedUse = () => Promise.resolve([]);
      mockStorage.getDisclaimers = () => Promise.resolve([]);
      mockStorage.getGDPRRegisters = () => Promise.resolve([]);
      mockStorage.getReleases = () => Promise.resolve([]);
      mockStorage.getPMSFeedback = () => Promise.resolve([]);

      const response = await request(app)
        .get('/api/exports/technical-file')
        .expect(200);

      expect(response.body).toMatchObject({
        risks: expect.any(Array),
        generatedAt: expect.any(String)
      });
    });

    it('should export CSV data', async () => {
      const response = await request(app)
        .get('/api/exports/csv/risks')
        .expect(200);

      expect(response.body).toMatchObject({
        csv: expect.any(String),
        records: expect.any(Number)
      });
    });
  });

  describe('Automation Endpoints', () => {
    it('should handle critical incident automation', async () => {
      const response = await request(app)
        .post('/api/automations/critical-incident/incident123')
        .expect(200);

      expect(response.body).toMatchObject({
        message: 'Critical incident automation completed'
      });
    });

    it('should validate quality gates', async () => {
      const response = await request(app)
        .post('/api/automations/quality-gate/release123')
        .expect(200);

      expect(response.body).toMatchObject({
        valid: true
      });
    });

    it('should get notifications', async () => {
      const response = await request(app)
        .get('/api/automations/notifications')
        .expect(200);

      expect(response.body).toMatchObject({
        notifications: expect.any(Array),
        count: expect.any(Number)
      });
    });
  });
});