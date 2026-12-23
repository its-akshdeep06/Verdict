import { NextResponse } from "next/server";

export type ApiErrorCode =
  | "UNAUTHORIZED"
  | "EMAIL_NOT_VERIFIED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "LOCKED"
  | "WINDOW_CLOSED"
  | "BLIND_REVIEW_ACTIVE"
  | "GATE_BLOCKED"
  | "CONFIG_MISSING"
  | "INTERNAL_ERROR";

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiFailure {
  ok: false;
  error: {
    code: ApiErrorCode;
    message: string;
    fieldErrors?: Record<string, string[]>;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export class DomainError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode;
  public readonly fieldErrors?: Record<string, string[]>;

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    fieldErrors?: Record<string, string[]>
  ) {
    super(message);
    this.name = "DomainError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export function apiOk<T>(data: T, status = 200) {
  return NextResponse.json<ApiSuccess<T>>({ ok: true, data }, { status });
}

export function apiError(
  status: number,
  code: ApiErrorCode,
  message: string,
  fieldErrors?: Record<string, string[]>
) {
  return NextResponse.json<ApiFailure>(
    {
      ok: false,
      error: {
        code,
        message,
        ...(fieldErrors ? { fieldErrors } : {}),
      },
    },
    { status }
  );
}

/**
 * Never leak raw PostgreSQL/Supabase internal messages to callers.
 */
export function handleApiError(err: unknown) {
  if (err instanceof DomainError) {
    return apiError(err.status, err.code, err.message, err.fieldErrors);
  }

  // Safe structured logging server-side (never include request secrets/passwords)
  const msg = err instanceof Error ? err.message : "Unknown error";
  console.error("[VERDICT API]", msg);

  if (msg.includes("Missing Supabase public configuration")) {
    return apiError(
      503,
      "CONFIG_MISSING",
      "Backend environment is not configured yet."
    );
  }

  return apiError(
    500,
    "INTERNAL_ERROR",
    "The request could not be completed. Please try again."
  );
}
