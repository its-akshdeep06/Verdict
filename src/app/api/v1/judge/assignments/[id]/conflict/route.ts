import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/server/auth/guards";
import { parseJsonBody } from "@/server/http/parse";
import { declareConflictSchema } from "@/lib/schemas";
import { writeAuditLog } from "@/server/audit";
import { notifyEventOrganizers } from "@/server/notifications";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { supabase, user } = await requireAuthenticatedUser();
    const body = await parseJsonBody(request, declareConflictSchema);

    const { data: asg } = await supabase
      .from("judge_assignments")
      .select("id, event_id, judge_id, submission_id, conflict_state")
      .eq("id", id)
      .maybeSingle();

    if (!asg || asg.judge_id !== user.id) {
      throw new DomainError(404, "NOT_FOUND", "Assignment not found.");
    }
    if (asg.conflict_state === "Declared") {
      return apiOk({ conflictState: "Declared" });
    }

    const { error } = await supabase
      .from("judge_assignments")
      .update({
        conflict_state: "Declared",
        conflict_reason: body.reason,
        conflict_declared_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("judge_id", user.id);

    if (error) {
      throw new DomainError(500, "INTERNAL_ERROR", "Unable to declare conflict.");
    }

    await writeAuditLog(supabase, {
      eventId: asg.event_id,
      actorUserId: user.id,
      actorRole: "judge",
      action: "judge.conflict_declared",
      entityType: "judge_assignment",
      entityId: asg.id,
      reason: body.reason,
      newValue: { submission_id: asg.submission_id, conflict_state: "Declared" },
    });

    await notifyEventOrganizers(
      supabase,
      asg.event_id,
      "Judge conflict declared",
      `A judge declared a conflict of interest and has been blocked from reviewing assignment ${asg.id}. Reassign a replacement judge.`,
      "/organizer/assignments"
    );

    return apiOk({ conflictState: "Declared" });
  } catch (err) {
    return handleApiError(err);
  }
}
