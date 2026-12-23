import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { getWindowState } from "@/lib/schedule";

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
        "id, slug, docket_code, name, tagline, description, organizer_org, location, format, status, featured, iana_timezone, is_public"
      )
      .eq("slug", slug)
      .maybeSingle();

    if (eventError) throw new Error(eventError.message);
    if (!event) throw new DomainError(404, "NOT_FOUND", "Event not found.");

    if (!event.is_public) {
      try {
        await requireEventRole(event.id, ["participant", "judge", "organizer"]);
      } catch {
        throw new DomainError(404, "NOT_FOUND", "Event not found.");
      }
    }

    const [
      { data: schedule, error: scheduleError },
      { data: rules, error: rulesError },
      { data: tracks, error: tracksError },
      { data: scheduleItems, error: scheduleItemsError },
      { data: prizes, error: prizesError },
      { data: faqs, error: faqsError },
    ] = await Promise.all([
      supabase
        .from("event_schedules")
        .select("event_starts_at, submission_opens_at, submission_closes_at, team_formation_closes_at, judging_closes_at")
        .eq("event_id", event.id)
        .maybeSingle(),
      supabase
        .from("event_rules")
        .select("eligibility, solo_allowed, min_team_size, max_team_size, accepted_mime_types, max_upload_size_mb, late_policy, judges_required_per_project, score_scale_max")
        .eq("event_id", event.id)
        .maybeSingle(),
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

    const serverNow = new Date();
    const scheduleWithWindow = schedule
      ? {
          ...schedule,
          submission_window_state: schedule.submission_opens_at && schedule.submission_closes_at
            ? getWindowState(serverNow, schedule.submission_opens_at, schedule.submission_closes_at)
            : "before",
          server_now: serverNow.toISOString(),
        }
      : null;

    return apiOk({
      event: {
        id: event.id,
        slug: event.slug,
        docket_code: event.docket_code,
        name: event.name,
        tagline: event.tagline,
        description: event.description,
        organizer_org: event.organizer_org,
        location: event.location,
        format: event.format,
        status: event.status,
        featured: event.featured,
        iana_timezone: event.iana_timezone,
      },
      schedule: scheduleWithWindow,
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
