import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseJsonBody } from "@/server/http/parse";
import { announcementSchema } from "@/lib/schemas";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["participant", "judge", "organizer"]);

    const { data } = await ctx.supabase
      .from("announcements")
      .select("id, title, body, pinned, author_id, created_at")
      .eq("event_id", event.id)
      .order("pinned", { ascending: false })
      .order("created_at", { ascending: false });

    return apiOk({ announcements: data ?? [] });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);
    const body = await parseJsonBody(request, announcementSchema);

    const { data, error } = await ctx.supabase
      .from("announcements")
      .insert({
        event_id: event.id,
        title: body.title,
        body: body.body,
        pinned: body.pinned,
        author_id: ctx.user.id,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new DomainError(500, "INTERNAL_ERROR", "Unable to post announcement.");
    }

    return apiOk({ announcement: data }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
