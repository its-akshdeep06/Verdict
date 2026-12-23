import path from "node:path";
import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { DomainError } from "@/lib/api/response";
import { SAFE_UPLOAD_MIME_ALLOWLIST, UNSAFE_EXTENSIONS } from "@/lib/schemas";

export const SUBMISSION_BUCKET = "submission-files";
export const SIGNED_URL_TTL_SECONDS = 120;

const MIME_TO_EXT: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export function sanitizeFilename(rawName: string): string {
  const base = path.basename(rawName).replace(/[^a-zA-Z0-9._-]/g, "_");
  return base.slice(0, 140) || "upload";
}

export function validateUploadMetadata(
  filename: string,
  mimeType: string,
  sizeBytes: number,
  maxAllowedBytes: number,
  acceptedMimeTypes: string[] = [...SAFE_UPLOAD_MIME_ALLOWLIST]
): { safeName: string; ext: string } {
  const safeName = sanitizeFilename(filename);
  const ext = safeName.split(".").pop()?.toLowerCase() ?? "";

  if (!ext || UNSAFE_EXTENSIONS.has(ext)) {
    throw new DomainError(
      422,
      "VALIDATION_ERROR",
      `File type ".${ext || "unknown"}" is rejected for security. Allowed formats: PDF, PNG, JPEG, WEBP.`
    );
  }

  if (
    !(SAFE_UPLOAD_MIME_ALLOWLIST as readonly string[]).includes(mimeType) ||
    !acceptedMimeTypes.includes(mimeType)
  ) {
    throw new DomainError(
      422,
      "VALIDATION_ERROR",
      `MIME type "${mimeType}" is not permitted for this event.`
    );
  }

  if (sizeBytes <= 0 || sizeBytes > maxAllowedBytes) {
    throw new DomainError(
      422,
      "VALIDATION_ERROR",
      `File size exceeds the allowed limit (${Math.round(maxAllowedBytes / (1024 * 1024))} MB).`
    );
  }

  return { safeName, ext: MIME_TO_EXT[mimeType] ?? ext };
}

export function buildStoragePath(
  eventId: string,
  teamId: string,
  submissionId: string,
  ext: string
): string {
  return `${eventId}/${teamId}/${submissionId}/${crypto.randomUUID()}.${ext}`;
}

export async function createSignedUploadUrl(
  supabase: SupabaseClient<Database>,
  storagePath: string
) {
  const { data, error } = await supabase.storage
    .from(SUBMISSION_BUCKET)
    .createSignedUploadUrl(storagePath);

  if (error || !data) {
    throw new DomainError(500, "INTERNAL_ERROR", "Unable to initialize private upload URL.");
  }

  return data;
}

export async function createSignedDownloadUrl(
  supabase: SupabaseClient<Database>,
  storagePath: string,
  downloadFilename: string
) {
  const { data, error } = await supabase.storage
    .from(SUBMISSION_BUCKET)
    .createSignedUrl(storagePath, SIGNED_URL_TTL_SECONDS, {
      download: sanitizeFilename(downloadFilename),
    });

  if (error || !data?.signedUrl) {
    throw new DomainError(404, "NOT_FOUND", "Unable to access requested file.");
  }

  return data.signedUrl;
}
