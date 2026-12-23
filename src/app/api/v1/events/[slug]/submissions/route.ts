import { apiOk, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);

    const [{ data: submissions }, { data: teams }, { data: files }] = await Promise.all([
      ctx.supabase
        .from("submissions")
        .select("*")
        .eq("event_id", event.id)
        .order("updated_at", { ascending: false }),
      ctx.supabase
        .from("teams")
        .select("id, name, track_id")
        .eq("event_id", event.id),
      ctx.supabase
        .from("submission_files")
        .select("id, submission_id, original_filename, mime_type, size_bytes, category, upload_status, created_at")
        .eq("event_id", event.id)
        .eq("upload_status", "confirmed"),
    ]);

    const teamMap = new Map((teams ?? []).map((t) => [t.id, t.name]));

    return apiOk({
      submissions: (submissions ?? []).map((s) => ({
        ...s,
        teamName: teamMap.get(s.team_id) ?? "Team",
        files: (files ?? []).filter((f) => f.submission_id === s.id),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
