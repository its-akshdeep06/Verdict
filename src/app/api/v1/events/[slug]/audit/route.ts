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
    const isRevealed = Boolean(
      event.reveal_at && new Date(event.reveal_at).getTime() <= Date.now()
    );

    // During blind judging, do not expose the judge identity or evaluation/entity
    // identifiers that could be correlated with assignments to infer who submitted.
    const columns = isRevealed
      ? "id, actor_user_id, actor_role, action, entity_type, entity_id, reason, old_value, new_value, created_at"
      : "id, actor_role, action, entity_type, reason, created_at";

    const { data, error } = await ctx.supabase
      .from("audit_logs")
      .select(columns)
      .eq("event_id", event.id)
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) throw new Error(error.message);

    return apiOk({
      revealed: isRevealed,
      logs: data ?? [],
    });
  } catch (err) {
    return handleApiError(err);
  }
}
