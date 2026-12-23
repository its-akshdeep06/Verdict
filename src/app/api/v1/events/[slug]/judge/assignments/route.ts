import { apiOk, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getJudgingWindowState } from "@/lib/schedule";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["judge"]);

    const [{ data: assignments }, { data: schedule }, { data: tieBreakAssignments }] =
      await Promise.all([
        ctx.supabase
          .from("judge_assignments")
          .select("id, submission_id, status, conflict_state, extension_deadline_at, assigned_at")
          .eq("event_id", event.id)
          .eq("judge_id", ctx.user.id)
          .neq("conflict_state", "Declared"),
        ctx.supabase
          .from("event_schedules")
          .select("*")
          .eq("event_id", event.id)
          .maybeSingle(),
        ctx.supabase
          .from("tie_break_assignments")
          .select("round_id")
          .eq("judge_id", ctx.user.id),
      ]);

    const subIds = (assignments ?? []).map((a) => a.submission_id);
    const { data: submissions } = subIds.length
      ? await ctx.supabase
          .from("submissions")
          .select("id, docket_id, title, tagline, track_id, team_id, status")
          .in("id", subIds)
      : { data: [] };

    const teamIds = Array.from(new Set((submissions ?? []).map((s) => s.team_id)));
    const { data: teams } = teamIds.length
      ? await ctx.supabase.from("teams").select("id, name").in("id", teamIds)
      : { data: [] };

    const subMap = new Map((submissions ?? []).map((s) => [s.id, s]));
    const teamMap = new Map((teams ?? []).map((t) => [t.id, t.name]));

    const scheduleDates = schedule
      ? {
          registrationOpensAt: schedule.registration_opens_at,
          registrationClosesAt: schedule.registration_closes_at,
          teamFormationClosesAt: schedule.team_formation_closes_at,
          eventStartsAt: schedule.event_starts_at,
          eventEndsAt: schedule.event_ends_at,
          submissionOpensAt: schedule.submission_opens_at,
          submissionClosesAt: schedule.submission_closes_at,
          judgingStartsAt: schedule.judging_starts_at,
          judgingClosesAt: schedule.judging_closes_at,
          resultsAnnouncementAt: schedule.results_announcement_at,
        }
      : null;

    return apiOk({
      event: {
        id: event.id,
        slug: event.slug,
        name: event.name,
        status: event.status,
        ianaTimezone: event.iana_timezone,
        isRevealed: Boolean(event.reveal_at && new Date(event.reveal_at) <= new Date()),
      },
      schedule: scheduleDates,
      assignments: (assignments ?? []).map((a) => {
        const sub = subMap.get(a.submission_id);
        return {
          id: a.id,
          submissionId: a.submission_id,
          status: a.status,
          extensionDeadlineAt: a.extension_deadline_at,
          judgingWindow: scheduleDates
            ? getJudgingWindowState(scheduleDates, new Date(), a.extension_deadline_at)
            : "open",
          submission: sub
            ? {
                id: sub.id,
                docketId: sub.docket_id,
                title: sub.title,
                tagline: sub.tagline,
                trackId: sub.track_id,
                teamName: teamMap.get(sub.team_id) ?? "Assigned Team",
              }
            : null,
        };
      }),
      hasOpenTieBreakAssignment: (tieBreakAssignments ?? []).length > 0,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
