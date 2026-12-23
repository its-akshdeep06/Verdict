import { apiOk, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Organizer operational control room.
 * CRITICAL BLIND-REVIEW RULE:
 * Before official reveal, returns ONLY operational counts (teams, submissions,
 * assignments, conflicts, completed/pending evaluation counts).
 * NEVER computes or returns tie counts, rankings, scores, or comments pre-reveal!
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);

    const [
      { data: schedule },
      { count: participantCount },
      { count: teamCount },
      { data: submissions },
      { data: judges },
      { data: progress },
      { data: auditLogs },
    ] = await Promise.all([
      ctx.supabase.from("event_schedules").select("*").eq("event_id", event.id).maybeSingle(),
      ctx.supabase
        .from("event_memberships")
        .select("*", { count: "exact", head: true })
        .eq("event_id", event.id)
        .eq("role", "participant")
        .eq("status", "active"),
      ctx.supabase
        .from("teams")
        .select("*", { count: "exact", head: true })
        .eq("event_id", event.id)
        .neq("status", "Empty"),
      ctx.supabase
        .from("submissions")
        .select("id, status")
        .eq("event_id", event.id),
      ctx.supabase
        .from("judge_profiles")
        .select("id, user_id, title, role_status")
        .eq("event_id", event.id),
      ctx.supabase.rpc("get_judging_progress_counts" as never, { p_event_id: event.id } as never),
      ctx.supabase
        .from("audit_logs")
        .select("id, actor_role, action, entity_type, entity_id, reason, old_value, new_value, created_at")
        .eq("event_id", event.id)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    const progressRows = (progress as Array<{
      submission_id: string;
      assigned_count: number;
      submitted_count: number;
      in_progress_count: number;
      conflict_count: number;
    }>) ?? [];

    const totalAssigned = progressRows.reduce((s, r) => s + Number(r.assigned_count), 0);
    const totalCompleted = progressRows.reduce((s, r) => s + Number(r.submitted_count), 0);
    const totalConflicts = progressRows.reduce((s, r) => s + Number(r.conflict_count), 0);
    const finalizedSubmissions = (submissions ?? []).filter(
      (s) => s.status !== "Draft"
    ).length;

    return apiOk({
      event: {
        id: event.id,
        slug: event.slug,
        name: event.name,
        docketCode: event.docket_code,
        status: event.status,
        ianaTimezone: event.iana_timezone,
        isRevealed: Boolean(event.reveal_at && new Date(event.reveal_at) <= new Date()),
      },
      schedule,
      counts: {
        participants: participantCount ?? 0,
        teams: teamCount ?? 0,
        submissionsTotal: (submissions ?? []).length,
        submissionsFinalized: finalizedSubmissions,
        judges: (judges ?? []).length,
        assignmentsTotal: totalAssigned,
        evaluationsCompleted: totalCompleted,
        evaluationsPending: Math.max(0, totalAssigned - totalCompleted),
        conflictsDeclared: totalConflicts,
      },
      recentAudit: auditLogs ?? [],
    });
  } catch (err) {
    return handleApiError(err);
  }
}
