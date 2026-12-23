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
    const { supabase, user } = await requireAuthenticatedUser();

    const { data: fileRow } = await supabase
      .from("submission_files")
      .select("id, submission_id, storage_path, original_filename, upload_status")
      .eq("id", fileId)
      .eq("submission_id", id)
      .maybeSingle();

    if (!fileRow || fileRow.upload_status !== "confirmed") {
      throw new DomainError(404, "NOT_FOUND", "File not found or not accessible.");
    }

    const { data: judgeAssignment, error: judgeAssignmentError } = await supabase
      .from("judge_assignments")
      .select("id")
      .eq("submission_id", id)
      .eq("judge_id", user.id)
      .maybeSingle();
    if (judgeAssignmentError) {
      throw new DomainError(500, "INTERNAL_ERROR", "Unable to verify file access.");
    }
    const dotIndex = fileRow.original_filename.lastIndexOf(".");
    const extension = dotIndex > 0 ? fileRow.original_filename.slice(dotIndex) : "";
    const filename = judgeAssignment ? "supporting-file-" + fileRow.id.slice(0, 8) + extension : fileRow.original_filename;
    const url = await createSignedDownloadUrl(supabase, fileRow.storage_path, filename);

    return apiOk({
      downloadUrl: url,
      expiresInSeconds: SIGNED_URL_TTL_SECONDS,
      filename,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
