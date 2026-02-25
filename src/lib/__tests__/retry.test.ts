import { describe, it, expect, vi, afterEach } from "vitest";
import { withRetry } from "../retry";

describe("withRetry", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns on first success without retrying", async () => {
    const fn = vi.fn().mockResolvedValue("ok");

    const result = await withRetry(fn, { maxRetries: 3 });

    expect(fn).toHaveBeenCalledTimes(1);
    expect(result).toBe("ok");
  });

  it("retries up to maxRetries times on error then throws", async () => {
    vi.useFakeTimers();
    const fn = vi.fn().mockImplementation(async () => {
      throw new Error("fail");
    });

    const promise = withRetry(fn, { maxRetries: 3, baseDelayMs: 100, jitterFraction: 0 });
    // Attach catch early to suppress unhandled rejection warnings during timer advancement
    promise.catch(() => {});

    // Advance through 3 backoff delays: 100ms, 200ms, 400ms (jitterFraction=0 for predictability)
    await vi.advanceTimersByTimeAsync(100);
    await vi.advanceTimersByTimeAsync(200);
    await vi.advanceTimersByTimeAsync(400);

    await expect(promise).rejects.toThrow("fail");
    // 1 initial attempt + 3 retries = 4 total calls
    expect(fn).toHaveBeenCalledTimes(4);
  });

  it("succeeds on retry after initial failures", async () => {
    vi.useFakeTimers();
    let callCount = 0;
    const fn = vi.fn().mockImplementation(async () => {
      callCount++;
      if (callCount <= 2) throw new Error(`fail ${callCount}`);
      return "success";
    });

    const promise = withRetry(fn, { maxRetries: 3, baseDelayMs: 100, jitterFraction: 0 });

    // Advance through first and second backoff delays
    await vi.advanceTimersByTimeAsync(100);
    await vi.advanceTimersByTimeAsync(200);

    const result = await promise;

    // 2 failures + 1 success = 3 total calls
    expect(fn).toHaveBeenCalledTimes(3);
    expect(result).toBe("success");
  });

  it("calls onRetry callback between attempts with correct attempt number", async () => {
    vi.useFakeTimers();
    let callCount = 0;
    const errors = [new Error("fail 1"), new Error("fail 2")];
    const fn = vi.fn().mockImplementation(async () => {
      if (callCount < 2) throw errors[callCount++];
      return "success";
    });

    const onRetry = vi.fn();

    const promise = withRetry(fn, {
      maxRetries: 3,
      baseDelayMs: 100,
      jitterFraction: 0,
      onRetry,
    });

    // Advance through the two backoff delays
    await vi.advanceTimersByTimeAsync(100);
    await vi.advanceTimersByTimeAsync(200);

    await promise;

    // onRetry called twice: before attempt 2 and before attempt 3
    expect(onRetry).toHaveBeenCalledTimes(2);
    // First call: attempt=1 (retrying after first failure)
    expect(onRetry.mock.calls[0][0]).toBe(1);
    expect(onRetry.mock.calls[0][1]).toBeInstanceOf(Error);
    expect((onRetry.mock.calls[0][1] as Error).message).toBe("fail 1");
    // Second call: attempt=2 (retrying after second failure)
    expect(onRetry.mock.calls[1][0]).toBe(2);
    expect(onRetry.mock.calls[1][1]).toBeInstanceOf(Error);
    expect((onRetry.mock.calls[1][1] as Error).message).toBe("fail 2");
  });

  it("applies exponential backoff delays", async () => {
    vi.useFakeTimers();
    const fn = vi.fn().mockImplementation(async () => {
      throw new Error("fail");
    });

    const promise = withRetry(fn, { maxRetries: 3, baseDelayMs: 2000, jitterFraction: 0 });
    // Attach catch early to suppress unhandled rejection warnings during timer advancement
    promise.catch(() => {});

    // Initial attempt fires immediately — fn called once
    expect(fn).toHaveBeenCalledTimes(1);

    // After first backoff (2000ms), fn is called a second time
    await vi.advanceTimersByTimeAsync(2000);
    expect(fn).toHaveBeenCalledTimes(2);

    // After second backoff (4000ms), fn is called a third time
    await vi.advanceTimersByTimeAsync(4000);
    expect(fn).toHaveBeenCalledTimes(3);

    // After third backoff (8000ms), fn is called a fourth time (final attempt)
    await vi.advanceTimersByTimeAsync(8000);
    expect(fn).toHaveBeenCalledTimes(4);

    await expect(promise).rejects.toThrow("fail");
  });

  it("re-throws the original error after all retries exhausted", async () => {
    vi.useFakeTimers();
    const customError = new Error("custom carrier error");
    const fn = vi.fn().mockImplementation(async () => {
      throw customError;
    });

    const promise = withRetry(fn, { maxRetries: 3, baseDelayMs: 100, jitterFraction: 0 });
    // Attach catch early to suppress unhandled rejection warnings during timer advancement
    promise.catch(() => {});

    // Advance through all backoff delays
    await vi.advanceTimersByTimeAsync(100);
    await vi.advanceTimersByTimeAsync(200);
    await vi.advanceTimersByTimeAsync(400);

    await expect(promise).rejects.toThrow("custom carrier error");
  });
});
