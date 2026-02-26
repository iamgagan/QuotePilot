#!/usr/bin/env npx tsx
/**
 * Direct TinyFish API test for biBerk goal template debugging.
 *
 * Usage:
 *   npx tsx scripts/test-biberk-live.ts
 *
 * Streams SSE events to stdout so you can watch the agent's progress.
 * Uses the real TinyFish API (costs credits) — not mock mode.
 */

import { buildBiberkGoal } from "../src/lib/tinyfish/goals/biberk";
import type { BusinessProfile } from "../src/types";

// Mario's Pizza test business
const testBusiness = {
  _id: "test",
  userId: null,
  name: "Mario's Pizza LLC",
  entityType: "llc",
  industry: "restaurant",
  zip: "10001",
  state: "NY",
  city: "New York",
  annualRevenue: 500000,
  employeeCount: 8,
  yearsInBusiness: 3,
  hasClaimsHistory: false,
  coverageTypes: ["gl"],
  createdAt: new Date(),
  updatedAt: new Date(),
} as unknown as BusinessProfile;

const API_KEY = process.env.TINYFISH_API_KEY;
const BASE_URL =
  process.env.TINYFISH_BASE_URL ||
  "https://agent.tinyfish.ai/v1/automation/run-sse";

if (!API_KEY) {
  console.error("Missing TINYFISH_API_KEY in environment");
  process.exit(1);
}

const goal = buildBiberkGoal(testBusiness);

// Start URL: send agent directly to the GL quote page (not homepage)
const startUrl =
  "https://www.biberk.com/get-a-quote/general-liability-protection-coverage";

console.log("=== biBerk Live TinyFish Test ===");
console.log(`Start URL: ${startUrl}`);
console.log(`Goal length: ${goal.length} chars`);
console.log("---");
console.log(goal);
console.log("---");
console.log(`Sending request to TinyFish API...`);
console.log(`Timestamp: ${new Date().toISOString()}`);
console.log("");

const body = {
  url: startUrl,
  goal,
  browser_profile: "stealth",
  timeout: 660000, // 11 min server-side timeout (form has 70+ fields)
};

async function run() {
  const startTime = Date.now();

  const controller = new AbortController();
  // 12 minute client timeout — biBerk form has 70+ fields and needs ~10-11 min
  const timeoutId = setTimeout(() => controller.abort(), 720000);

  try {
    const response = await fetch(BASE_URL, {
      method: "POST",
      headers: {
        "X-API-Key": API_KEY!,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      const text = await response.text();
      console.error(`API error: ${response.status} ${response.statusText}`);
      console.error(text);
      process.exit(1);
    }

    console.log(`Response status: ${response.status}`);
    console.log("Streaming SSE events...\n");

    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let eventCount = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;

        try {
          const event = JSON.parse(line.slice(6));
          eventCount++;
          const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

          console.log(
            `[${elapsed}s] Event #${eventCount}: type=${event.type} status=${event.status ?? "N/A"}`
          );

          // For non-PROGRESS events, dump the full event to understand the schema
          if (event.type !== "PROGRESS") {
            console.log(`  FULL EVENT: ${JSON.stringify(event, null, 2)}`);
          }

          // Print ALL fields from PROGRESS events (discover field names)
          const knownFields = ["type", "status"];
          const extraFields = Object.keys(event).filter(
            (k) => !knownFields.includes(k)
          );
          if (extraFields.length > 0) {
            for (const field of extraFields) {
              const val = event[field];
              const display =
                typeof val === "object" ? JSON.stringify(val) : val;
              console.log(`  ${field}: ${display}`);
            }
          }

          // Print result on completion
          if (
            event.type === "COMPLETE" &&
            event.status === "COMPLETED" &&
            event.resultJson
          ) {
            console.log("\n=== RESULT ===");
            console.log(JSON.stringify(event.resultJson, null, 2));
          }

          // Print error if failed
          if (event.error) {
            console.log(`  ERROR: ${event.error}`);
          }
        } catch {
          // Non-JSON line, skip
        }
      }
    }

    const totalTime = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`\nDone. Total time: ${totalTime}s, Events: ${eventCount}`);
  } catch (err) {
    const error = err as Error;
    if (error.name === "AbortError") {
      console.error("\nTIMEOUT: Agent exceeded 12 minute client timeout");
    } else {
      console.error("\nError:", error.message);
    }
  } finally {
    clearTimeout(timeoutId);
  }
}

run();
