/**
 * TinyFish API client wrapper with live SSE streaming and mock mode.
 *
 * Architecture:
 * - runSSE(): Primary method — dispatches to runMock() or runLive() based on mockMode flag
 * - run(): Convenience wrapper — calls runSSE() without a streaming callback
 * - runLive(): Full HTTP fetch with AbortController timeout and X-API-Key auth
 * - runMock(): Returns fixture data after a simulated 2-5s delay (no HTTP calls)
 *
 * Auth: TinyFish uses X-API-Key header (NOT Authorization: Bearer — the SPEC.md
 * draft had the wrong header; the verified cookbook uses X-API-Key).
 *
 * Endpoint: https://agent.tinyfish.ai/v1/automation/run-sse (env-overridable via
 * TINYFISH_BASE_URL for test environments).
 *
 * Credit logging is NOT done inside this client — per architecture decisions,
 * the calling code (orchestration layer, Phase 4) handles credit logging after
 * the client returns. This keeps concerns separated.
 */

import { parseSSEStream } from "./stream-parser";

// ---- Public Interfaces ----

export interface TinyFishRequest {
  /** Target URL for the TinyFish agent to navigate to */
  url: string;
  /** Natural language goal string — step-by-step instructions for the agent */
  goal: string;
  /** Browser profile: "stealth" for bot-protected sites, "lite" for simple pages */
  browser_profile?: "stealth" | "lite";
  /** Proxy config for geo-restricted sites */
  proxy_config?: { enabled: boolean; country_code: string };
  /** Request-level timeout override (ms). Client-level AbortController still applies. */
  timeout?: number;
  /**
   * Carrier ID for mock fixture lookup. Used only in mock mode — ignored by live path.
   * Must match a key in CARRIER_FIXTURES (e.g. "hartford", "hiscox", "biberk").
   */
  carrierId?: string;
}

export interface TinyFishEvent {
  type: string;
  status?: string;
  resultJson?: Record<string, unknown>;
  error?: string;
  /** Unique run identifier from TinyFish */
  runId?: string;
  /** Live browser view URL (from STREAMING_URL event) */
  streamingUrl?: string;
  /** Human-readable description of current step (from PROGRESS events) */
  purpose?: string;
  timestamp?: string;
}

export interface TinyFishResult {
  resultJson: Record<string, unknown>;
  rawEvents: TinyFishEvent[];
}

// ---- Internal Constants ----

/** Default 5 minutes — per architecture decision in CONTEXT.md.
 * Carriers with long forms (e.g. biBerk) can override via request.timeout. */
const DEFAULT_TIMEOUT_MS = 5 * 60 * 1000;

/**
 * TinyFish Web Agent API client.
 *
 * Instantiate with your API key and whether to run in mock mode:
 *
 * ```typescript
 * const client = new TinyFishClient(
 *   process.env.TINYFISH_API_KEY!,
 *   process.env.TINYFISH_MOCK_MODE === "true"
 * );
 * ```
 */
export class TinyFishClient {
  private readonly apiKey: string;
  private readonly mockMode: boolean;
  /** Overridable via TINYFISH_BASE_URL env var for tests */
  private readonly baseUrl: string;

  constructor(apiKey: string, mockMode: boolean) {
    this.apiKey = apiKey;
    this.mockMode = mockMode;
    this.baseUrl =
      process.env.TINYFISH_BASE_URL ||
      "https://agent.tinyfish.ai/v1/automation/run-sse";
  }

  /**
   * Run a TinyFish agent with SSE streaming.
   *
   * In mock mode: returns fixture data after a 2-5 second simulated delay.
   * In live mode: POSTs to TinyFish API, streams SSE events until COMPLETE.
   *
   * @param request - Agent request configuration
   * @param onEvent - Optional callback invoked for each SSE event received
   * @returns Resolved result with resultJson and rawEvents array
   */
  async runSSE(
    request: TinyFishRequest,
    onEvent?: (event: TinyFishEvent) => void
  ): Promise<TinyFishResult> {
    if (this.mockMode) {
      return this.runMock(request, onEvent);
    }
    return this.runLive(request, onEvent);
  }

  /**
   * Convenience wrapper — runs the agent and returns the final result.
   * Equivalent to runSSE() without a streaming callback.
   */
  async run(request: TinyFishRequest): Promise<TinyFishResult> {
    return this.runSSE(request);
  }

  // ---- Private Methods ----

  private async runLive(
    request: TinyFishRequest,
    onEvent?: (event: TinyFishEvent) => void
  ): Promise<TinyFishResult> {
    const timeoutMs = request.timeout ?? DEFAULT_TIMEOUT_MS;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const body: Record<string, unknown> = {
        url: request.url,
        goal: request.goal,
      };
      if (request.browser_profile !== undefined) {
        body.browser_profile = request.browser_profile;
      }
      if (request.proxy_config !== undefined) {
        body.proxy_config = request.proxy_config;
      }
      if (request.timeout !== undefined) {
        body.timeout = request.timeout;
      }
      // carrierId is a QuotePilot internal field — never sent to TinyFish

      const response = await fetch(this.baseUrl, {
        method: "POST",
        headers: {
          // IMPORTANT: TinyFish uses X-API-Key, NOT Authorization: Bearer
          // The SPEC.md draft had the wrong header — verified against TinyFish cookbook
          "X-API-Key": this.apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(
          `TinyFish API error: ${response.status} ${response.statusText}`
        );
      }

      return await parseSSEStream(response, onEvent);
    } catch (err) {
      const error = err as Error;
      if (error.name === "AbortError") {
        throw Object.assign(
          new Error(`TinyFish agent timed out after ${Math.round(timeoutMs / 60000)} minutes`),
          { type: "TIMEOUT" }
        );
      }
      // Preserve the original error but tag it with NETWORK_ERROR type
      // (unless it already has a type from parseSSEStream — e.g. AGENT_FAILED)
      if (!(err as { type?: string }).type) {
        throw Object.assign(error, { type: "NETWORK_ERROR" });
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private async runMock(
    request: TinyFishRequest,
    onEvent?: (event: TinyFishEvent) => void
  ): Promise<TinyFishResult> {
    const carrierId = request.carrierId ?? "unknown";

    // Dynamic imports keep mock code tree-shakeable from production bundles
    const { getMockDelay } = await import("./mock/delay");
    const { getMockFixture } = await import("./mock/fixtures");

    // Simulate realistic 2-5s agent latency (throws if TINYFISH_MOCK_FAIL matches)
    await getMockDelay(carrierId);

    const fixture = getMockFixture(carrierId);

    // Simulate STREAMING_URL event so dashboard gets a streamingUrl in mock mode
    const streamingUrlEvent: TinyFishEvent = {
      type: "STREAMING_URL",
      runId: `mock-${carrierId}-${Date.now()}`,
      streamingUrl: `https://mock-stream.tinyfish.local/stream/${carrierId}`,
      timestamp: new Date().toISOString(),
    };
    onEvent?.(streamingUrlEvent);

    // Simulate a PROGRESS event
    const progressEvent: TinyFishEvent = {
      type: "PROGRESS",
      runId: streamingUrlEvent.runId,
      purpose: `Filling form for ${carrierId}`,
      timestamp: new Date().toISOString(),
    };
    onEvent?.(progressEvent);

    const event: TinyFishEvent = {
      type: "COMPLETE",
      status: "COMPLETED",
      resultJson: fixture,
    };

    onEvent?.(event);

    return {
      resultJson: fixture,
      rawEvents: [streamingUrlEvent, progressEvent, event],
    };
  }
}
