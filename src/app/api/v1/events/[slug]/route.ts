import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiOk, DomainError, handleApiError } from "@/lib/api/response";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();

    const { data: event, error: eventError } = await supabase
      .from("events")
      .select(
        "id, slug, docket_code, name, tagline, description, organizer_org, location, format, status, featured, iana_timezone, contact_email, published_snapshot_id, reveal_at"
      )
      .eq("slug", slug)
      .maybeSingle();

    if (eventError) throw new Error(eventError.message);
    if (!event) throw new DomainError(404, "NOT_FOUND", "Event not found.");

    const [
      { data: schedule, error: scheduleError },
      { data: rules, error: rulesError },
      { data: tracks, error: tracksError },
      { data: scheduleItems, error: scheduleItemsError },
      { data: prizes, error: prizesError },
      { data: faqs, error: faqsError },
    ] = await Promise.all([
      supabase.from("event_schedules").select("*").eq("event_id", event.id).maybeSingle(),
      supabase.from("event_rules").select("*").eq("event_id", event.id).maybeSingle(),
      supabase
        .from("event_tracks")
        .select("id, name, description, instructions, position")
        .eq("event_id", event.id)
        .order("position", { ascending: true }),
      supabase
        .from("event_schedule_items")
        .select("id, phase, title, display_time, description, position")
        .eq("event_id", event.id)
        .order("position", { ascending: true }),
      supabase
        .from("event_prizes")
        .select("id, rank_label, title, amount, notes, position")
        .eq("event_id", event.id)
        .order("position", { ascending: true }),
      supabase
        .from("event_faqs")
        .select("id, question, answer, position")
        .eq("event_id", event.id)
        .order("position", { ascending: true }),
    ]);

    const queryError =
      scheduleError ??
      rulesError ??
      tracksError ??
      scheduleItemsError ??
      prizesError ??
      faqsError;
    if (queryError) throw new Error(queryError.message);

    return apiOk({
      event,
      schedule,
      rules,
      tracks: tracks ?? [],
      scheduleItems: scheduleItems ?? [],
      prizes: prizes ?? [],
      faqs: faqs ?? [],
    });
  } catch (err) {
    return handleApiError(err);
  }
}
