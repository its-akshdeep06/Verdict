import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/server/auth/guards";
import { parseJsonBody } from "@/server/http/parse";
import { saveEvaluationSchema } from "@/lib/schemas";
import { getJudgingWindowState } from "@/lib/schedule";

/**
 * Saves a private evaluation DRAFT for the assigned judge.
 * - ALLOWED before judging starts (pre-window private drafts)!
 * - BLOCKED after judging deadline unless an authorized per-assignment extension exists.
 * - BLOCKED if already Submitted/Locked.
 * - Drafts are NEVER visible to organizers or peers and NEVER count in results.
 */
export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { supabase, user } = await requireAuthenticatedUser();
    const body = await parseJsonBody(request, saveEvaluationSchema);

    const { data: asg } = await supabase
      .from("judge_assignments")
      .select("id, event_id, judge_id, submission_id, conflict_state, extension_deadline_at")
      .eq("id", id)
      .maybeSingle();

    if (!asg || asg.judge_id !== user.id) {
      throw new DomainError(404, "NOT_FOUND", "Assignment not found.");
    }
    if (asg.conflict_state === "Declared") {
      throw new DomainError(403, "CONFLICT", "Review blocked due to declared conflict.");
    }

    const { data: schedule } = await supabase
      .from("event_schedules")
      .select("*")
      .eq("event_id", asg.event_id)
      .single();

    if (schedule) {
      const win = getJudgingWindowState(
        {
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
        },
        new Date(),
        asg.extension_deadline_at
      );

      // Drafts allowed in "before" and "open"; blocked once "closed"!
      if (win === "closed") {
        throw new DomainError(
          409,
          "WINDOW_CLOSED",
          "The judging deadline has passed. Draft edits are blocked unless an organizer authorizes an extension."
        );
      }
    }

    const { data: existing } = await supabase
      .from("evaluations")
      .select("id, status, rubric_version_id")
      .eq("assignment_id", id)
      .maybeSingle();

    if (existing?.status === "Submitted") {
      throw new DomainError(
        409,
        "LOCKED",
        "This evaluation is locked. Request an organizer-authorized correction to make changes."
      );
    }

    let rubricVersionId = existing?.rubric_version_id;
    if (!rubricVersionId) {
      const { data: rv } = await supabase
        .from("rubric_versions")
        .select("id")
        .eq("event_id", asg.event_id)
        .in("status", ["active", "locked"])
        .order("version_number", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!rv) {
        throw new DomainError(409, "GATE_BLOCKED", "No active rubric version configured for this event.");
      }
      rubricVersionId = rv.id;
    }

    let evaluationId = existing?.id;
    if (!evaluationId) {
      const { data: inserted, error } = await supabase
        .from("evaluations")
        .insert({
          event_id: asg.event_id,
          assignment_id: asg.id,
          rubric_version_id: rubricVersionId,
          judge_id: user.id,
          submission_id: asg.submission_id,
          status: "In Progress",
          overall_summary: body.overallSummary ?? null,
        })
        .select("id")
        .single();
      if (error || !inserted) {
        throw new DomainError(500, "INTERNAL_ERROR", "Unable to save evaluation draft.");
      }
      evaluationId = inserted.id;
    } else {
      await supabase
        .from("evaluations")
        .update({
          overall_summary: body.overallSummary ?? null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", evaluationId);
    }

    const { data: validCriteria } = await supabase
      .from("rubric_criteria")
      .select("id, max_score")
      .eq("rubric_version_id", rubricVersionId);

    const critMap = new Map((validCriteria ?? []).map((c) => [c.id, c.max_score]));
    const rowsToUpsert = Object.entries(body.scoresByCriterion)
      .filter(([cId, val]) => {
        const max = critMap.get(cId);
        return typeof max === "number" && val >= 1 && val <= max;
      })
      .map(([cId, score]) => ({
        evaluation_id: evaluationId!,
        criterion_id: cId,
        score,
        comment: (body.commentsByCriterion[cId] ?? "").trim(),
      }));

    if (rowsToUpsert.length > 0) {
      await supabase
        .from("evaluation_scores")
        .upsert(rowsToUpsert, { onConflict: "evaluation_id,criterion_id" });
    }

    if (existing?.status !== "Revision Requested") {
      await supabase
        .from("judge_assignments")
        .update({ status: "In Progress" })
        .eq("id", asg.id);
    }

    return apiOk({
      evaluationId,
      status: existing?.status === "Revision Requested" ? "Revision Requested" : "In Progress",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
