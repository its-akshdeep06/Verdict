import { apiOk, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/server/auth/guards";

export async function GET() {
  try {
    const { supabase, user } = await requireAuthenticatedUser();

    const [{ data: profile }, { data: memberships }] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, email, full_name, title, organization")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("event_memberships")
        .select("event_id, role, status, joined_at")
        .eq("user_id", user.id)
        .eq("status", "active"),
    ]);

    const memberEventIds = (memberships ?? []).map((membership) => membership.event_id);
    const { data: memberEventRows, error: memberEventsError } = memberEventIds.length
      ? await supabase
          .from("events")
          .select("id, slug, docket_code, name, tagline, description, organizer_org, location, format, status, featured, iana_timezone")
          .in("id", memberEventIds)
      : { data: [], error: null };

    if (memberEventsError) throw new Error(memberEventsError.message);

    const [{ data: scheduleRows, error: scheduleRowsError }, { data: trackRows, error: trackRowsError }] = memberEventIds.length
      ? await Promise.all([
          supabase.from("event_schedules").select("event_id, event_starts_at").in("event_id", memberEventIds),
          supabase.from("event_tracks").select("event_id, id, name").in("event_id", memberEventIds).order("position", { ascending: true }),
        ])
      : [{ data: [], error: null }, { data: [], error: null }];

    if (scheduleRowsError) throw new Error(scheduleRowsError.message);
    if (trackRowsError) throw new Error(trackRowsError.message);

    const memberEvents = (memberEventRows ?? []).map((event) => ({
      ...event,
      event_start: scheduleRows?.find((schedule) => schedule.event_id === event.id)?.event_starts_at ?? null,
      tracks: (trackRows ?? []).filter((track) => track.event_id === event.id).map(({ id, name }) => ({ id, name })),
    }));

    return apiOk({
      id: user.id,
      email: user.email,
      emailVerified: user.emailVerified,
      fullName: profile?.full_name ?? user.email.split("@")[0],
      title: profile?.title ?? null,
      organization: profile?.organization ?? null,
      memberships: (memberships ?? []).map((m) => ({
        eventId: m.event_id,
        role: m.role,
        joinedAt: m.joined_at,
      })),
      memberEvents,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
