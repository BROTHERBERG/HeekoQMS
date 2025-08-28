import * as schema from "@shared/schema";

// For production Vercel deployment without DATABASE_URL, use mock database
let shouldUseMock = false;
if (!process.env.DATABASE_URL) {
  console.warn("DATABASE_URL not set, using mock database for development");
  process.env.DATABASE_URL = "file:./mock.db";
  shouldUseMock = true;
}

// Database connection setup
let db: any;
let pool: any;

try {
  if ((process.env.NODE_ENV === 'development' && process.env.DATABASE_URL.startsWith('file:')) || shouldUseMock) {
    // SQLite for local testing - simplified mock
    console.log('Using mock database for local testing');
    
    // Create a more complete mock database for testing
    const mockData: { [key: string]: any[] } = {
      users: [],
      settings: [],
      risks: [],
      disclaimers: [],
      testCases: [],
      releases: [],
      incidents: [],
      pmsFeedback: [],
      gdprRegister: [],
      dpias: [],
      advisoryMeetings: [],
      intendedUse: []
    };

    const createChainableMethods = (data: any) => ({
      from: (table: any) => ({
        where: (condition: any) => ({
          limit: (num: number) => Promise.resolve(data.slice(0, num)),
          execute: () => Promise.resolve(data)
        }),
        limit: (num: number) => Promise.resolve(data.slice(0, num)),
        execute: () => Promise.resolve(data)
      }),
      into: (table: any) => ({
        values: (values: any) => ({
          returning: () => Promise.resolve([{ ...values, id: Math.floor(Math.random() * 1000) }]),
          execute: () => Promise.resolve([{ ...values, id: Math.floor(Math.random() * 1000) }])
        }),
        execute: () => Promise.resolve([{ id: Math.floor(Math.random() * 1000) }])
      }),
      set: (values: any) => ({
        where: (condition: any) => ({
          returning: () => Promise.resolve([{ ...values, id: 1 }]),
          execute: () => Promise.resolve([{ ...values, id: 1 }])
        }),
        execute: () => Promise.resolve([{ ...values, id: 1 }])
      }),
      where: (condition: any) => ({
        execute: () => Promise.resolve([])
      }),
      execute: () => Promise.resolve([])
    });

    const mockDb = {
      select: (fields?: any) => createChainableMethods([]),
      insert: (table: any) => ({
        values: (values: any) => ({
          returning: () => Promise.resolve([{ ...values, id: Math.floor(Math.random() * 1000) }]),
          execute: () => Promise.resolve([{ ...values, id: Math.floor(Math.random() * 1000) }])
        })
      }),
      update: (table: any) => createChainableMethods([]),
      delete: (table: any) => createChainableMethods([]),
      execute: (query: any) => Promise.resolve([])
    };
    
    db = mockDb;
    pool = { end: () => Promise.resolve() };
  } else {
    // Production Neon serverless connection
    const { Pool, neonConfig } = await import('@neondatabase/serverless');
    const { drizzle } = await import('drizzle-orm/neon-serverless');
    const ws = await import('ws');
    
    neonConfig.webSocketConstructor = ws.default;
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    db = drizzle({ client: pool, schema });
  }
} catch (error) {
  console.error('Database connection error:', error);
  throw new Error('Failed to initialize database connection');
}

export { db, pool };