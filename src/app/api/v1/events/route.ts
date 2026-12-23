import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiOk, handleApiError } from "@/lib/api/response";

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: events, error } = await supabase
      .from("events")
      .select(
        "id, slug, docket_code, name, tagline, description, organizer_org, location, format, status, featured, iana_timezone, created_at"
      )
      .eq("is_public", true)
      .order("featured", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);

    const publicEvents = await Promise.all(
      (events ?? []).map(async (event) => {
        const [{ data: schedule, error: scheduleError }, { data: tracks, error: tracksError }] =
          await Promise.all([
            supabase
              .from("event_schedules")
              .select("event_starts_at")
              .eq("event_id", event.id)
              .maybeSingle(),
            supabase
              .from("event_tracks")
              .select("id, name")
              .eq("event_id", event.id)
              .order("position", { ascending: true }),
          ]);

        if (scheduleError) throw new Error(scheduleError.message);
        if (tracksError) throw new Error(tracksError.message);

        return {
          ...event,
          event_start: schedule?.event_starts_at ?? null,
          tracks: tracks ?? [],
        };
      })
    );

    return apiOk({ events: publicEvents });
  } catch (err) {
    return handleApiError(err);
  }
}
