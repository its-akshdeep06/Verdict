import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiOk, DomainError, handleApiError } from "@/lib/api/response";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();

    const { data: event, error } = await supabase
      .from("events")
      .select(
        "id, slug, docket_code, name, tagline, description, organizer_org, location, format, status, featured, iana_timezone, contact_email, published_snapshot_id, reveal_at"
      )
      .eq("slug", slug)
      .maybeSingle();

    if (error || !event) {
      throw new DomainError(404, "NOT_FOUND", "Event not found.");
    }

    const [{ data: schedule }, { data: rules }, { data: tracks }] =
      await Promise.all([
        supabase
          .from("event_schedules")
          .select("*")
          .eq("event_id", event.id)
          .maybeSingle(),
        supabase
          .from("event_rules")
          .select("*")
          .eq("event_id", event.id)
          .maybeSingle(),
        supabase
          .from("event_tracks")
          .select("id, name, description, instructions, position")
          .eq("event_id", event.id)
          .order("position", { ascending: true }),
      ]);

    return apiOk({
      event,
      schedule,
      rules,
      tracks: tracks ?? [],
    });
  } catch (err) {
    return handleApiError(err);
  }
}
