import { DomainError, type ApiErrorCode } from "@/lib/api/response";

const CODE_STATUS_MAP: Record<string, { status: number; code: ApiErrorCode }> = {
  UNAUTHORIZED: { status: 401, code: "UNAUTHORIZED" },
  EMAIL_NOT_VERIFIED: { status: 403, code: "EMAIL_NOT_VERIFIED" },
  FORBIDDEN: { status: 403, code: "FORBIDDEN" },
  NOT_FOUND: { status: 404, code: "NOT_FOUND" },
  CONFLICT: { status: 409, code: "CONFLICT" },
  LOCKED: { status: 409, code: "LOCKED" },
  WINDOW_CLOSED: { status: 409, code: "WINDOW_CLOSED" },
  BLIND_REVIEW_ACTIVE: { status: 403, code: "BLIND_REVIEW_ACTIVE" },
  GATE_BLOCKED: { status: 409, code: "GATE_BLOCKED" },
  TRACK_IN_USE: { status: 409, code: "CONFLICT" },
  TRACK_ID_CONFLICT: { status: 409, code: "CONFLICT" },
  DUPLICATE_TRACK_NAME: { status: 422, code: "VALIDATION_ERROR" },
  DUPLICATE_TRACK_ID: { status: 422, code: "VALIDATION_ERROR" },
  INVALID_TRACKS: { status: 422, code: "VALIDATION_ERROR" },
  VALIDATION_ERROR: { status: 422, code: "VALIDATION_ERROR" },
};

/**
 * Translates PostgreSQL RPC raised exception strings ("CODE: message")
 * into typed DomainError instances without leaking raw database internals.
 */
export function throwMappedRpcError(error: { message: string } | null): never {
  const raw = error?.message ?? "Database operation failed.";
  const match = /^([A-Z_]+):\s*(.+)$/.exec(raw.trim());
  if (match && CODE_STATUS_MAP[match[1]]) {
    const mapped = CODE_STATUS_MAP[match[1]];
    throw new DomainError(mapped.status, mapped.code, match[2]);
  }
  const exact = CODE_STATUS_MAP[raw.trim()];
  if (exact) {
    throw new DomainError(exact.status, exact.code, raw.trim());
  }
  throw new DomainError(500, "INTERNAL_ERROR", "The operation could not be completed.");
}
