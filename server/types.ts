import { Request } from 'express';

// Extend Express Request type to include validation data
declare global {
  namespace Express {
    interface Request {
      validatedData?: any;
      validatedQuery?: any;
      userRole?: string;
      requestId?: string;
    }
    
    interface User {
      claims?: {
        sub?: string;
      };
    }
  }
}

// Extend session type for CSRF
declare module 'express-session' {
  interface SessionData {
    csrfToken?: string;
  }
}

export {};