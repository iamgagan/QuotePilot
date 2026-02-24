/**
 * Centralized environment variable configuration with fail-fast validation.
 *
 * This module throws at import time if required variables are missing.
 * This is intentional — fail fast at server start rather than silent 500 errors on first request.
 *
 * NOTE: For Phase 1, this module is defined but not yet imported by any server-side code.
 * MongoDB singleton reads process.env directly. Imports start in Phase 2.
 * This means `npm run dev` works even without .env.local populated.
 */

export function getEnv(key: string, fallback?: string): string {
  const value = process.env[key];
  if (value !== undefined && value !== "") {
    return value;
  }
  if (fallback !== undefined) {
    return fallback;
  }
  throw new Error(
    `Environment variable "${key}" is required but not set. ` +
      `Add it to .env.local for development or Vercel dashboard for production.`
  );
}

export const env = {
  mongodbUri: getEnv("MONGODB_URI"),
  mongodbDb: getEnv("MONGODB_DB", "quotepilot"),
  tinyfishApiKey: getEnv("TINYFISH_API_KEY"),
  tinyfishMockMode: process.env.TINYFISH_MOCK_MODE === "true",
} as const;
