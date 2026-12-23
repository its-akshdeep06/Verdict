import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/server/auth/guards";
import { parseJsonBody } from "@/server/http/parse";
import { submitTieBreakScoreSchema } from "@/lib/schemas";
import { writeAuditLog } from "@/server/audit";

/**
 * Assigned judge submits ONE dedicated tie-break score per tied submission.
 * Never alters original rubric evaluations. Peer tie-break scores remain hidden.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: roundId } = await context.params;
    const { supabase, user } = await requireAuthenticatedUser({ requireVerifiedEmail: true });
    const body = await parseJsonBody(request, submitTieBreakScoreSchema);

    const { data: round } = await supabase
      .from("tie_break_rounds")
      .select("id, event_id, status")
      .eq("id", roundId)
      .maybeSingle();

    if (!round || round.status !== "open") {
      throw new DomainError(409, "LOCKED", "This tie-break round is not open for scoring.");
    }

    const { data: asg } = await supabase
      .from("tie_break_assignments")
      .select("id")
      .eq("round_id", roundId)
      .eq("judge_id", user.id)
      .maybeSingle();

    if (!asg) {
      throw new DomainError(403, "FORBIDDEN", "You are not assigned to this tie-break panel.");
    }

    const { data: entry } = await supabase
      .from("tie_break_entries")
      .select("id")
      .eq("round_id", roundId)
      .eq("submission_id", body.submissionId)
      .maybeSingle();

    if (!entry) {
      throw new DomainError(422, "VALIDATION_ERROR", "This submission is not part of this tie-break round.");
    }

    const { data: score, error } = await supabase
      .from("tie_break_scores")
      .insert({
        round_id: roundId,
        submission_id: body.submissionId,
        judge_id: user.id,
        score: body.score,
        comment: body.comment,
      })
      .select("id, round_id, submission_id, score, comment, submitted_at")
      .single();

    if (error) {
      if (error.message.toLowerCase().includes("duplicate")) {
        throw new DomainError(409, "LOCKED", "You have already submitted your tie-break score for this project.");
      }
      throw new DomainError(500, "INTERNAL_ERROR", "Unable to submit tie-break score.");
    }

    await writeAuditLog(supabase, {
      eventId: round.event_id,
      actorUserId: user.id,
      actorRole: "judge",
      action: "tie_break.score_submitted",
      entityType: "tie_break_round",
      entityId: roundId,
      newValue: { submission_id: body.submissionId },
    });

    return apiOk({ score }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
