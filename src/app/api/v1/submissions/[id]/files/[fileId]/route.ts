import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/server/auth/guards";
import { SUBMISSION_BUCKET } from "@/server/storage/files";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; fileId: string }> }
) {
  try {
    const { id, fileId } = await context.params;
    const { supabase, user } = await requireAuthenticatedUser();

    const { data: fileRow } = await supabase
      .from("submission_files")
      .select("id, team_id, storage_path")
      .eq("id", fileId)
      .eq("submission_id", id)
      .maybeSingle();

    if (!fileRow) throw new DomainError(404, "NOT_FOUND", "File not found.");

    const [{ data: team }, { data: sub }] = await Promise.all([
      supabase.from("teams").select("leader_id").eq("id", fileRow.team_id).single(),
      supabase.from("submissions").select("status").eq("id", id).single(),
    ]);

    if (!team || team.leader_id !== user.id) {
      throw new DomainError(403, "FORBIDDEN", "Only the team leader may remove files.");
    }
    if (sub?.status === "Submitted" || sub?.status === "Locked") {
      throw new DomainError(409, "LOCKED", "Cannot delete files from a locked submission.");
    }

    await supabase.storage.from(SUBMISSION_BUCKET).remove([fileRow.storage_path]);
    await supabase.from("submission_files").delete().eq("id", fileId);

    return apiOk({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
