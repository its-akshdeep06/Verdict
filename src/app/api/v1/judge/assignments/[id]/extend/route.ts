import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/server/auth/guards";
import { parseJsonBody } from "@/server/http/parse";
import { extendAssignmentSchema } from "@/lib/schemas";
import { writeAuditLog } from "@/server/audit";
import { createInAppNotification } from "@/server/notifications";

/**
 * Default post-deadline judging extension scope: PER JUDGE-ASSIGNMENT.
 * Event-wide extensions must be made via the Schedule Editor endpoint.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { supabase, user } = await requireAuthenticatedUser();
    const body = await parseJsonBody(request, extendAssignmentSchema);

    const { data: asg } = await supabase
      .from("judge_assignments")
      .select("id, event_id, judge_id, submission_id, extension_deadline_at")
      .eq("id", id)
      .maybeSingle();

    if (!asg) throw new DomainError(404, "NOT_FOUND", "Assignment not found.");

    const { data: membership } = await supabase
      .from("event_memberships")
      .select("role")
      .eq("event_id", asg.event_id)
      .eq("user_id", user.id)
      .eq("status", "active")
      .maybeSingle();

    if (!membership || membership.role !== "organizer") {
      throw new DomainError(403, "FORBIDDEN", "Only event organizers may authorize judging extensions.");
    }

    const { data: sched } = await supabase
      .from("event_schedules")
      .select("judging_closes_at")
      .eq("event_id", asg.event_id)
      .single();

    const prevDeadline = asg.extension_deadline_at ?? sched?.judging_closes_at ?? null;
    if (new Date(body.newDeadlineAt).getTime() <= Date.now()) {
      throw new DomainError(422, "VALIDATION_ERROR", "New extension deadline must be in the future.");
    }

    const { error } = await supabase
      .from("judge_assignments")
      .update({
        extension_deadline_at: body.newDeadlineAt,
        extension_reason: body.reason,
        extension_authorized_by: user.id,
      })
      .eq("id", id);

    if (error) {
      throw new DomainError(500, "INTERNAL_ERROR", "Unable to record extension.");
    }

    await writeAuditLog(supabase, {
      eventId: asg.event_id,
      actorUserId: user.id,
      actorRole: "organizer",
      action: "judge.assignment_extended",
      entityType: "judge_assignment",
      entityId: asg.id,
      reason: body.reason,
      oldValue: { deadline: prevDeadline },
      newValue: { deadline: body.newDeadlineAt },
    });

    await createInAppNotification(supabase, {
      eventId: asg.event_id,
      recipientUserId: asg.judge_id,
      title: "Judging extension authorized",
      body: `Your review deadline was extended to ${body.newDeadlineAt}. Reason: ${body.reason}`,
      href: `/judge/projects/${asg.submission_id}`,
    });

    return apiOk({ assignmentId: asg.id, newDeadlineAt: body.newDeadlineAt });
  } catch (err) {
    return handleApiError(err);
  }
}
