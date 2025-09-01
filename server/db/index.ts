import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@shared/schema";

// Database connection configuration
let connectionString: string;

if (process.env.NODE_ENV === 'production' && process.env.VERCEL) {
  // Use Vercel's environment variable
  connectionString = process.env.POSTGRES_URL || process.env.DATABASE_URL || "";
} else {
  // Use local development database
  connectionString = process.env.DATABASE_URL || "postgresql://postgres:password@localhost:5435/heekoqms";
}

if (!connectionString) {
  throw new Error("Database connection string not found. Check your environment variables.");
}

// Create connection with different settings for production vs development
let client: postgres.Sql;

if (process.env.NODE_ENV === 'production' && process.env.VERCEL) {
  // Production: Optimize for serverless
  client = postgres(connectionString, {
    max: 1, // Single connection for serverless
    idle_timeout: 0, // Don't timeout in serverless
    max_lifetime: 0, // Don't expire connections
    prepare: false, // Disable prepared statements for better compatibility
    onnotice: () => {}, // Disable notices in production
  });
} else {
  // Development: Use connection pooling
  client = postgres(connectionString, {
    max: 10,
    idle_timeout: 20,
    max_lifetime: 60 * 30,
  });
}

// Create Drizzle instance with schema
export const db = drizzle(client, { schema });

// Health check function
export async function checkDatabaseConnection() {
  try {
    await client`SELECT 1`;
    console.log("✅ Database connection successful");
    return true;
  } catch (error) {
    console.error("❌ Database connection failed:", error);
    return false;
  }
}

// Close connection (useful for testing)
export async function closeConnection() {
  await client.end();
}

export * from "@shared/schema";