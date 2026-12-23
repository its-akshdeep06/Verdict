import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/server/auth/guards";
import { createSignedDownloadUrl, SIGNED_URL_TTL_SECONDS } from "@/server/storage/files";

/**
 * Short-lived signed download URL issued strictly after verifying
 * caller is a team member, assigned non-conflicted judge, or event organizer.
 * RLS enforces identical checks on submission_files and storage.objects.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; fileId: string }> }
) {
  try {
    const { id, fileId } = await context.params;
    const { supabase } = await requireAuthenticatedUser();

    const { data: fileRow } = await supabase
      .from("submission_files")
      .select("id, submission_id, storage_path, original_filename, upload_status")
      .eq("id", fileId)
      .eq("submission_id", id)
      .maybeSingle();

    if (!fileRow || fileRow.upload_status !== "confirmed") {
      throw new DomainError(404, "NOT_FOUND", "File not found or not accessible.");
    }

    const url = await createSignedDownloadUrl(
      supabase,
      fileRow.storage_path,
      fileRow.original_filename
    );

    return apiOk({
      downloadUrl: url,
      expiresInSeconds: SIGNED_URL_TTL_SECONDS,
      filename: fileRow.original_filename,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
