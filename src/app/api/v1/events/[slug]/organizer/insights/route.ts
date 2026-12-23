import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * STRICT BLIND-JUDGING GATE:
 * Organizer can inspect individual submitted evaluations & judge identity
 * ONLY AFTER official reveal (`events.reveal_at <= now()`).
 * Draft evaluations are NEVER returned.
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

    const isRevealed = Boolean(event.reveal_at && new Date(event.reveal_at) <= new Date());
    if (!isRevealed) {
      throw new DomainError(
        403,
        "BLIND_REVIEW_ACTIVE",
        "Blind judging is active. Individual judge scores and comments are sealed until official reveal."
      );
    }

    const [{ data: submissions }, { data: teams }, { data: evaluations }, { data: notes }, { data: rubrics }, { data: eventRules }] =
      await Promise.all([
        ctx.supabase.from("submissions").select("id, docket_id, title, tagline, track_id, team_id").eq("event_id", event.id).neq("status", "Draft"),
        ctx.supabase.from("teams").select("id, name").eq("event_id", event.id),
        ctx.supabase
          .from("evaluations")
          .select("id, submission_id, judge_id, rubric_version_id, status, overall_summary, submitted_at")
          .eq("event_id", event.id)
          .neq("status", "In Progress"),
        ctx.supabase.from("insight_notes").select("*").eq("event_id", event.id).order("created_at", { ascending: false }),
        ctx.supabase.from("rubric_versions").select("id, version_number, status").eq("event_id", event.id).order("version_number", { ascending: false }),
        ctx.supabase.from("event_rules").select("judges_required_per_project").eq("event_id", event.id).maybeSingle(),
      ]);

    const evalIds = (evaluations ?? []).map((e) => e.id);
    const judgeIds = Array.from(new Set((evaluations ?? []).map((e) => e.judge_id)));
    const rubricIds = (rubrics ?? []).map((r) => r.id);

    const [{ data: scores }, { data: profiles }, { data: criteria }] = await Promise.all([
      evalIds.length
        ? ctx.supabase.from("evaluation_scores").select("evaluation_id, criterion_id, score, comment").in("evaluation_id", evalIds)
        : Promise.resolve({ data: [] }),
      judgeIds.length
        ? ctx.supabase.from("profiles").select("id, full_name, title").in("id", [...judgeIds, ...(notes ?? []).map((note) => note.author_id)])
        : Promise.resolve({ data: [] }),
      rubricIds.length
        ? ctx.supabase.from("rubric_criteria").select("*").in("rubric_version_id", rubricIds).order("position", { ascending: true })
        : Promise.resolve({ data: [] }),
    ]);

    const teamMap = new Map((teams ?? []).map((t) => [t.id, t.name]));
    const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

    return apiOk({
      revealed: true,
      requiredJudgesPerProject: eventRules?.judges_required_per_project ?? 3,
      revealAt: event.reveal_at,
      rubrics: (rubrics ?? []).map((r) => ({
        ...r,
        criteria: (criteria ?? []).filter((c) => c.rubric_version_id === r.id),
      })),
      submissions: (submissions ?? []).map((s) => ({
        ...s,
        teamName: teamMap.get(s.team_id) ?? "Team",
      })),
      evaluations: (evaluations ?? []).map((ev) => ({
        ...ev,
        judgeName: profileMap.get(ev.judge_id)?.full_name ?? "Judge",
        judgeTitle: profileMap.get(ev.judge_id)?.title ?? "",
        scores: (scores ?? []).filter((sc) => sc.evaluation_id === ev.id),
      })),
      notes: (notes ?? []).map((note) => ({ ...note, authorName: profileMap.get(note.author_id)?.full_name ?? "Organizer" })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
