import { apiOk, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * STRICT JUDGE PRIVACY RULE:
 * /judge/insights returns ONLY the signed-in judge's OWN evaluations/receipts
 * and neutral judging-round status.
 * Peer scores, peer comments, peer averages, and distributions are PERMANENTLY
 * excluded — even after official reveal.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["judge"]);

    const { data: ownEvals } = await ctx.supabase
      .from("evaluations")
      .select("id, assignment_id, submission_id, rubric_version_id, status, overall_summary, submitted_at, updated_at")
      .eq("event_id", event.id)
      .eq("judge_id", ctx.user.id)
      .order("updated_at", { ascending: false });

    const subIds = (ownEvals ?? []).map((e) => e.submission_id);
    const evalIds = (ownEvals ?? []).map((e) => e.id);
    const rubricIds = Array.from(new Set((ownEvals ?? []).map((e) => e.rubric_version_id)));

    const [{ data: submissions }, { data: scores }, { data: criteria }] = await Promise.all([
      subIds.length
        ? ctx.supabase.from("submissions").select("id, docket_id, title, tagline").in("id", subIds)
        : Promise.resolve({ data: [] }),
      evalIds.length
        ? ctx.supabase.from("evaluation_scores").select("evaluation_id, criterion_id, score, comment").in("evaluation_id", evalIds)
        : Promise.resolve({ data: [] }),
      rubricIds.length
        ? ctx.supabase.from("rubric_criteria").select("id, rubric_version_id, name, weight, max_score, position").in("rubric_version_id", rubricIds).order("position", { ascending: true })
        : Promise.resolve({ data: [] }),
    ]);

    const subMap = new Map((submissions ?? []).map((s) => [s.id, s]));

    return apiOk({
      event: {
        id: event.id,
        name: event.name,
        status: event.status,
      },
      ownEvaluations: (ownEvals ?? []).map((ev) => ({
        id: ev.id,
        submissionId: ev.submission_id,
        submission: subMap.get(ev.submission_id) ?? null,
        status: ev.status,
        overallSummary: ev.overall_summary,
        submittedAt: ev.submitted_at,
        updatedAt: ev.updated_at,
        criteriaScores: (scores ?? [])
          .filter((sc) => sc.evaluation_id === ev.id)
          .map((sc) => {
            const c = (criteria ?? []).find((cr) => cr.id === sc.criterion_id);
            return {
              criterionId: sc.criterion_id,
              name: c?.name ?? "Criterion",
              weight: c?.weight ?? 0,
              maxScore: c?.max_score ?? 10,
              score: Number(sc.score),
              comment: sc.comment,
            };
          }),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
