// MongoDB connection singleton with HMR-safe global guard.
// Source: mongodb.com/developer/languages/javascript/nextjs-with-mongodb (adapted for v7 driver)
//
// IMPORTANT: This file requires the Node.js runtime (uses the `net` module).
// Never import this from Edge Runtime routes. Only use in Node.js API routes
// (those without `export const runtime = "edge"`).
import { MongoClient, MongoClientOptions } from "mongodb";

if (!process.env.MONGODB_URI) {
  throw new Error(
    'MONGODB_URI environment variable is not set. ' +
    'Add it to .env.local for development or the Vercel dashboard for production.'
  );
}

const uri = process.env.MONGODB_URI;
const options: MongoClientOptions = {
  maxPoolSize: 10,               // Max 10 connections per serverless instance
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
};

let clientPromise: Promise<MongoClient>;

if (process.env.NODE_ENV === "development") {
  // In development, attach the clientPromise to the global object so it
  // survives Next.js HMR module reloads. Without this guard, each HMR cycle
  // creates a new MongoClient, exhausting Atlas M0's shared connection limit.
  const globalWithMongo = global as typeof globalThis & {
    _mongoClientPromise?: Promise<MongoClient>;
  };
  if (!globalWithMongo._mongoClientPromise) {
    const client = new MongoClient(uri, options);
    globalWithMongo._mongoClientPromise = client.connect();
  }
  clientPromise = globalWithMongo._mongoClientPromise!;
} else {
  // In production, module-level caching is safe — no HMR in serverless.
  const client = new MongoClient(uri, options);
  clientPromise = client.connect();
}

export default clientPromise;

/**
 * Typed collection helper. Returns a MongoDB Collection with full TypeScript
 * generics so queries are type-safe.
 *
 * Usage:
 *   const quoteRuns = await getCollection<QuoteRun>("quoteRuns");
 *   const result = await quoteRuns.findOne({ _id: id });
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function getCollection<T extends Record<string, any>>(
  name: string
) {
  const client = await clientPromise;
  return client.db(process.env.MONGODB_DB ?? "quotepilot").collection<T>(name);
}
