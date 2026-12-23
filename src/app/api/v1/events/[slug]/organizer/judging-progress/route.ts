import { apiOk, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Pre-reveal safe progress endpoint (NO scores, NO comments, NO tie hints!). */
export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);

    const [{ data: rules }, { data: progress }, { data: submissions }, { data: teams }, { data: assignments }] =
      await Promise.all([
        ctx.supabase.from("event_rules").select("judges_required_per_project").eq("event_id", event.id).maybeSingle(),
        ctx.supabase.rpc("get_judging_progress_counts" as never, { p_event_id: event.id } as never),
        ctx.supabase.from("submissions").select("id, docket_id, title, team_id, status").eq("event_id", event.id).neq("status", "Draft"),
        ctx.supabase.from("teams").select("id, name").eq("event_id", event.id),
        ctx.supabase.from("judge_assignments").select("id, judge_id, submission_id, status, conflict_state, extension_deadline_at").eq("event_id", event.id),
      ]);

    const teamMap = new Map((teams ?? []).map((t) => [t.id, t.name]));
    const judgeIds = Array.from(new Set((assignments ?? []).map((a) => a.judge_id)));
    const { data: profiles } = judgeIds.length
      ? await ctx.supabase.from("profiles").select("id, full_name").in("id", judgeIds)
      : { data: [] };
    const judgeNameMap = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

    const required = rules?.judges_required_per_project ?? 3;
    const progressRows = (progress as Array<{
      submission_id: string;
      assigned_count: number;
      submitted_count: number;
      in_progress_count: number;
      conflict_count: number;
    }>) ?? [];

    return apiOk({
      requiredJudgesPerProject: required,
      projects: (submissions ?? []).map((s) => {
        const p = progressRows.find((r) => r.submission_id === s.id);
        const received = Number(p?.submitted_count ?? 0);
        return {
          submissionId: s.id,
          docketId: s.docket_id,
          title: s.title,
          teamName: teamMap.get(s.team_id) ?? "Team",
          required,
          assigned: Number(p?.assigned_count ?? 0),
          received,
          pending: Math.max(0, required - received),
          conflicts: Number(p?.conflict_count ?? 0),
          complete: received >= required,
          assignments: (assignments ?? [])
            .filter((a) => a.submission_id === s.id)
            .map((a) => ({
              id: a.id,
              judgeId: a.judge_id,
              judgeName: judgeNameMap.get(a.judge_id) ?? "Judge",
              status: a.status,
              conflictState: a.conflict_state,
              extensionDeadlineAt: a.extension_deadline_at,
            })),
        };
      }),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
