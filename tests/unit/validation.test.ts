import { describe, it, expect } from 'vitest';
import { 
  sanitizeHtml, 
  sanitizeSqlString, 
  sanitizeFilePath, 
  sanitizeUrl,
  createSanitizedStringSchema,
  emailSchema,
  enhancedRiskRegisterSchema
} from '../../server/validation';

describe('Input Validation and Sanitization', () => {
  describe('sanitizeHtml', () => {
    it('should remove script tags', () => {
      const input = '<script>alert("xss")</script>Hello World';
      const result = sanitizeHtml(input);
      expect(result).toBe('Hello World');
    });

    it('should remove iframe tags', () => {
      const input = '<iframe src="evil.com"></iframe>Safe content';
      const result = sanitizeHtml(input);
      expect(result).toBe('Safe content');
    });

    it('should remove javascript: protocols', () => {
      const input = 'javascript:alert("xss")';
      const result = sanitizeHtml(input);
      expect(result).toBe('alert(xss)'); // Quotes are removed by sanitization
    });

    it('should remove event handlers', () => {
      const input = '<div onclick="alert()">Content</div>';
      const result = sanitizeHtml(input);
      expect(result).toBe('<div >Content</div>'); // Space remains after removal
    });

    it('should handle null and undefined inputs', () => {
      expect(sanitizeHtml(null as any)).toBe('');
      expect(sanitizeHtml(undefined as any)).toBe('');
      expect(sanitizeHtml('')).toBe('');
    });

    it('should normalize whitespace', () => {
      const input = '  Multiple   spaces   here  ';
      const result = sanitizeHtml(input);
      expect(result).toBe('Multiple spaces here');
    });
  });

  describe('sanitizeSqlString', () => {
    it('should escape single quotes', () => {
      const input = "Robert'); DROP TABLE users;--";
      const result = sanitizeSqlString(input);
      expect(result).not.toContain("');");
      expect(result).not.toContain('DROP');
      expect(result).not.toContain('--');
    });

    it('should remove SQL keywords', () => {
      const input = 'SELECT * FROM users WHERE id = 1 UNION SELECT password FROM admin';
      const result = sanitizeSqlString(input);
      expect(result.toUpperCase()).not.toContain('SELECT');
      expect(result.toUpperCase()).not.toContain('UNION');
      expect(result.toUpperCase()).not.toContain('FROM');
    });

    it('should remove SQL comments', () => {
      const input = 'test -- comment /* block comment */';
      const result = sanitizeSqlString(input);
      expect(result).not.toContain('--');
      expect(result).not.toContain('/*');
      expect(result).not.toContain('*/');
    });

    it('should handle empty input', () => {
      expect(sanitizeSqlString('')).toBe('');
      expect(sanitizeSqlString(null as any)).toBe('');
      expect(sanitizeSqlString(undefined as any)).toBe('');
    });
  });

  describe('sanitizeFilePath', () => {
    it('should remove directory traversal attempts', () => {
      const input = '../../etc/passwd';
      const result = sanitizeFilePath(input);
      expect(result).not.toContain('../');
      expect(result).toBe('etc/passwd');
    });

    it('should remove invalid filename characters', () => {
      const input = 'file<name>with:invalid|chars?.txt';
      const result = sanitizeFilePath(input);
      expect(result).toBe('filenamewithinvalidchars.txt'); // 'invalid' contains 'i' which is kept
    });

    it('should remove null bytes', () => {
      const input = 'filename\0.txt';
      const result = sanitizeFilePath(input);
      expect(result).toBe('filename.txt');
    });
  });

  describe('sanitizeUrl', () => {
    it('should allow safe protocols', () => {
      expect(sanitizeUrl('https://example.com')).toBe('https://example.com/');
      expect(sanitizeUrl('http://example.com')).toBe('http://example.com/');
      expect(sanitizeUrl('mailto:test@example.com')).toBe('mailto:test@example.com');
    });

    it('should reject dangerous protocols', () => {
      expect(sanitizeUrl('javascript:alert(1)')).toBe('');
      expect(sanitizeUrl('data:text/html,<script>alert(1)</script>')).toBe('');
      expect(sanitizeUrl('ftp://example.com')).toBe('');
    });

    it('should handle invalid URLs', () => {
      expect(sanitizeUrl('not-a-url')).toBe('');
      expect(sanitizeUrl('')).toBe('');
      expect(sanitizeUrl(null as any)).toBe('');
    });
  });

  describe('emailSchema', () => {
    it('should validate correct emails', () => {
      const validEmails = [
        'test@example.com',
        'user.name@domain.co.uk',
        'admin+tag@company.org'
      ];

      validEmails.forEach(email => {
        const result = emailSchema.safeParse(email);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data).toBe(email.toLowerCase());
        }
      });
    });

    it('should reject invalid emails', () => {
      const invalidEmails = [
        'not-an-email',
        '@missing-local.com',
        'missing-at-sign.com',
        'spaces in@email.com'
      ];

      invalidEmails.forEach(email => {
        const result = emailSchema.safeParse(email);
        expect(result.success).toBe(false);
      });
    });

    it('should normalize email case', () => {
      const result = emailSchema.safeParse('Test@Example.COM');
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toBe('test@example.com');
      }
    });
  });

  describe('enhancedRiskRegisterSchema', () => {
    it('should validate correct risk data', () => {
      const validRisk = {
        title: 'Device malfunction risk',
        hazard: 'Electrical failure',
        situation: 'During normal operation',
        harm: 'Minor injury to user',
        severity: 'S2' as const,
        probability: 'P3' as const,
        mitigations: 'Regular maintenance and inspection',
        acceptable: false,
        status: 'Open' as const
      };

      const result = enhancedRiskRegisterSchema.safeParse(validRisk);
      expect(result.success).toBe(true);
    });

    it('should sanitize string fields', () => {
      const riskWithXSS = {
        title: '<script>alert("xss")</script>Valid title',
        severity: 'S1' as const,
        probability: 'P1' as const
      };

      const result = enhancedRiskRegisterSchema.safeParse(riskWithXSS);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.title).toBe('Valid title');
        expect(result.data.title).not.toContain('<script>');
      }
    });

    it('should reject invalid severity/probability values', () => {
      const invalidRisk = {
        title: 'Test risk',
        severity: 'INVALID' as any,
        probability: 'P3' as const
      };

      const result = enhancedRiskRegisterSchema.safeParse(invalidRisk);
      expect(result.success).toBe(false);
    });

    it('should set default values', () => {
      const minimalRisk = {
        title: 'Minimal risk',
        severity: 'S1' as const,
        probability: 'P1' as const
      };

      const result = enhancedRiskRegisterSchema.safeParse(minimalRisk);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.acceptable).toBe(false);
        expect(result.data.status).toBe('Open');
      }
    });
  });

  describe('createSanitizedStringSchema', () => {
    it('should enforce length limits', () => {
      const schema = createSanitizedStringSchema({ min: 2, max: 10 });
      
      expect(schema.safeParse('x').success).toBe(false); // Too short
      expect(schema.safeParse('valid').success).toBe(true);
      expect(schema.safeParse('this-string-is-way-too-long').success).toBe(false); // Too long
    });

    it('should sanitize HTML when allowHtml is false', () => {
      const schema = createSanitizedStringSchema({ allowHtml: false });
      const result = schema.safeParse('<script>alert("xss")</script>Clean text');
      
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toBe('Clean text');
      }
    });

    it('should validate URLs when allowUrls is true', () => {
      const schema = createSanitizedStringSchema({ allowUrls: true });
      const result = schema.safeParse('Check out https://example.com and javascript:alert(1)');
      
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toContain('https://example.com');
        expect(result.data).not.toContain('javascript:alert(1)');
      }
    });
  });
});