import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireAssignedJudge } from "@/server/auth/guards";
import { getJudgingWindowState } from "@/lib/schedule";

export async function GET(
  _request: Request,
  context: { params: Promise<{ submissionId: string }> }
) {
  try {
    const { submissionId } = await context.params;
    const { supabase, user, assignment } = await requireAssignedJudge(submissionId);

    const [{ data: submission }, { data: files }, { data: schedule }, { data: ownEval }, { data: rubricVersions }] =
      await Promise.all([
        supabase
          .from("submissions")
          .select("*")
          .eq("id", submissionId)
          .single(),
        supabase
          .from("submission_files")
          .select("id, original_filename, mime_type, size_bytes, category, upload_status, created_at")
          .eq("submission_id", submissionId)
          .eq("upload_status", "confirmed"),
        supabase
          .from("event_schedules")
          .select("*")
          .eq("event_id", assignment.event_id)
          .single(),
        supabase
          .from("evaluations")
          .select("*")
          .eq("assignment_id", assignment.id)
          .eq("judge_id", user.id)
          .maybeSingle(),
        supabase
          .from("rubric_versions")
          .select("id, version_number, status")
          .eq("event_id", assignment.event_id)
          .order("version_number", { ascending: false }),
      ]);

    if (!submission) {
      throw new DomainError(404, "NOT_FOUND", "Assigned submission not found.");
    }

    const activeRubricVersionId =
      ownEval?.rubric_version_id ?? rubricVersions?.[0]?.id ?? null;

    const [{ data: criteria }, { data: scores }, { data: team }] = await Promise.all([
      activeRubricVersionId
        ? supabase
            .from("rubric_criteria")
            .select("id, position, name, description, weight, max_score, required_comment")
            .eq("rubric_version_id", activeRubricVersionId)
            .order("position", { ascending: true })
        : Promise.resolve({ data: [] }),
      ownEval
        ? supabase
            .from("evaluation_scores")
            .select("criterion_id, score, comment")
            .eq("evaluation_id", ownEval.id)
        : Promise.resolve({ data: [] }),
      supabase
        .from("teams")
        .select("id, name, track_id")
        .eq("id", submission.team_id)
        .maybeSingle(),
    ]);

    const judgingWindow = schedule
      ? getJudgingWindowState(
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
          assignment.extension_deadline_at
        )
      : "open";

    const scoresByCriterion: Record<string, number> = {};
    const commentsByCriterion: Record<string, string> = {};
    for (const s of scores ?? []) {
      scoresByCriterion[s.criterion_id] = Number(s.score);
      commentsByCriterion[s.criterion_id] = s.comment;
    }

    return apiOk({
      assignment,
      judgingWindow,
      submission,
      teamName: team?.name ?? "Team",
      files: files ?? [],
      rubricVersionId: activeRubricVersionId,
      rubric: criteria ?? [],
      // STRICTLY own evaluation only — NEVER queries or returns peer evaluations
      evaluation: ownEval
        ? {
            id: ownEval.id,
            status: ownEval.status,
            overallSummary: ownEval.overall_summary ?? "",
            submittedAt: ownEval.submitted_at,
            updatedAt: ownEval.updated_at,
            scoresByCriterion,
            commentsByCriterion,
          }
        : null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
