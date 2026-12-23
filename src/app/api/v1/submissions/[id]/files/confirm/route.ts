import { z } from "zod";
import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/server/auth/guards";
import { parseJsonBody } from "@/server/http/parse";
import { SUBMISSION_BUCKET } from "@/server/storage/files";

const confirmSchema = z.object({ fileId: z.string().uuid() });

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { supabase, user } = await requireAuthenticatedUser();
    const body = await parseJsonBody(request, confirmSchema);

    const { data: fileRow } = await supabase
      .from("submission_files")
      .select("id, team_id, storage_path, upload_status")
      .eq("id", body.fileId)
      .eq("submission_id", id)
      .maybeSingle();

    if (!fileRow) throw new DomainError(404, "NOT_FOUND", "File record not found.");

    const { data: team } = await supabase
      .from("teams")
      .select("leader_id")
      .eq("id", fileRow.team_id)
      .single();

    if (!team || team.leader_id !== user.id) {
      throw new DomainError(403, "FORBIDDEN", "Only the team leader may confirm uploads.");
    }

    // Verify object actually landed in private Storage bucket
    const folder = fileRow.storage_path.split("/").slice(0, -1).join("/");
    const fileName = fileRow.storage_path.split("/").pop() ?? "";
    const { data: listing } = await supabase.storage
      .from(SUBMISSION_BUCKET)
      .list(folder, { search: fileName });

    const exists = (listing ?? []).some((obj) => obj.name === fileName);
    if (!exists) {
      await supabase
        .from("submission_files")
        .update({ upload_status: "rejected" })
        .eq("id", fileRow.id);
      throw new DomainError(409, "CONFLICT", "Uploaded file bytes were not found in private storage.");
    }

    const { data: updated, error } = await supabase
      .from("submission_files")
      .update({ upload_status: "confirmed" })
      .eq("id", fileRow.id)
      .select("id, original_filename, mime_type, size_bytes, category, upload_status, created_at")
      .single();

    if (error) throw new DomainError(500, "INTERNAL_ERROR", "Unable to confirm file upload.");
    return apiOk({ file: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
