import { DomainError } from "@/lib/api/response";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

/**
 * Lightweight sliding-window rate limiter for single-instance / dev protection
 * of join-code guesses and invite endpoints.
 * NOTE: On multi-instance serverless deployments (Vercel), pair with Upstash Redis
 * or Edge rate limiting for globally strict enforcement.
 */
export function enforceRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): void {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || now > existing.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }

  if (existing.count >= maxRequests) {
    throw new DomainError(
      429,
      "RATE_LIMITED",
      "Too many requests. Please wait a moment and try again."
    );
  }

  existing.count += 1;
}
