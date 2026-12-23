import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/server/auth/guards";
import { parseJsonBody } from "@/server/http/parse";
import { requestUploadUrlSchema } from "@/lib/schemas";
import {
  buildStoragePath,
  createSignedUploadUrl,
  SUBMISSION_BUCKET,
  validateUploadMetadata,
} from "@/server/storage/files";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { supabase, user } = await requireAuthenticatedUser();
    const body = await parseJsonBody(request, requestUploadUrlSchema);

    const { data: sub } = await supabase
      .from("submissions")
      .select("id, event_id, team_id, status")
      .eq("id", id)
      .maybeSingle();

    if (!sub) throw new DomainError(404, "NOT_FOUND", "Submission not found.");

    const { data: team } = await supabase
      .from("teams")
      .select("leader_id")
      .eq("id", sub.team_id)
      .single();

    if (!team || team.leader_id !== user.id) {
      throw new DomainError(403, "FORBIDDEN", "Only the team leader may upload files.");
    }

    if (sub.status === "Submitted" || sub.status === "Locked") {
      throw new DomainError(409, "LOCKED", "Cannot upload files to a locked submission.");
    }

    const { data: rules } = await supabase
      .from("event_rules")
      .select("max_upload_size_mb, accepted_mime_types")
      .eq("event_id", sub.event_id)
      .maybeSingle();

    const maxBytes = (rules?.max_upload_size_mb ?? 15) * 1024 * 1024;
    const { safeName, ext } = validateUploadMetadata(
      body.filename,
      body.mimeType,
      body.sizeBytes,
      maxBytes,
      rules?.accepted_mime_types
    );

    const storagePath = buildStoragePath(sub.event_id, sub.team_id, sub.id, ext);
    const signed = await createSignedUploadUrl(supabase, storagePath);

    const { data: fileRow, error } = await supabase
      .from("submission_files")
      .insert({
        event_id: sub.event_id,
        submission_id: sub.id,
        team_id: sub.team_id,
        storage_bucket: SUBMISSION_BUCKET,
        storage_path: storagePath,
        original_filename: safeName,
        mime_type: body.mimeType,
        size_bytes: body.sizeBytes,
        category: body.category,
        uploaded_by: user.id,
        upload_status: "pending",
      })
      .select("id, original_filename, mime_type, size_bytes, category, upload_status")
      .single();

    if (error || !fileRow) {
      throw new DomainError(500, "INTERNAL_ERROR", "Unable to register upload metadata.");
    }

    return apiOk(
      {
        file: fileRow,
        uploadUrl: signed.signedUrl,
        token: signed.token,
        path: storagePath,
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
