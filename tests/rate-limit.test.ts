import { describe, it, expect } from "vitest";
import { checkRateLimit } from "@/lib/rate-limit";

describe("In-memory sliding window rate limiter", () => {
  it("allows requests up to the limit, blocks excess, and resets after window", () => {
    const key = `test-key-${Date.now()}`;
    const start = 1_000_000;

    expect(checkRateLimit(key, 2, 10_000, start).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000, start + 1000).allowed).toBe(true);

    const blocked = checkRateLimit(key, 2, 10_000, start + 2000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);

    // After 10s window elapses
    const recovered = checkRateLimit(key, 2, 10_000, start + 11_000);
    expect(recovered.allowed).toBe(true);
  });
});
