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

    const { data: logs } = await ctx.supabase
      .from("audit_logs")
      .select("id, actor_user_id, actor_role, action, entity_type, entity_id, reason, old_value, new_value, created_at")
      .eq("event_id", event.id)
      .order("created_at", { ascending: false })
      .limit(200);

    return apiOk({ logs: logs ?? [] });
  } catch (err) {
    return handleApiError(err);
  }
}
