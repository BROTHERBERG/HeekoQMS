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

// Create connection with proper configuration for serverless
const client = postgres(connectionString, {
  max: process.env.NODE_ENV === 'production' ? 1 : 10, // Limit connections in serverless
  idle_timeout: 20, // Close idle connections after 20s
  max_lifetime: 60 * 30, // Close connections after 30 minutes
});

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