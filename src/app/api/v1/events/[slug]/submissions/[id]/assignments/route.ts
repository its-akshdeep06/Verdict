import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseJsonBody } from "@/server/http/parse";
import { updateAssignmentsSchema } from "@/lib/schemas";
import { writeAuditLog } from "@/server/audit";
import { createInAppNotification } from "@/server/notifications";

export async function PUT(
  request: Request,
  context: { params: Promise<{ slug: string; id: string }> }
) {
  try {
    const { slug, id: submissionId } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);
    const body = await parseJsonBody(request, updateAssignmentsSchema);

    const uniqueJudgeIds = Array.from(new Set(body.judgeIds));

    const { data: existing } = await ctx.supabase
      .from("judge_assignments")
      .select("id, judge_id, status, conflict_state")
      .eq("event_id", event.id)
      .eq("submission_id", submissionId);

    // Block re-assigning any judge with an unresolved declared conflict!
    for (const jId of uniqueJudgeIds) {
      const conflicted = (existing ?? []).find(
        (a) => a.judge_id === jId && a.conflict_state === "Declared"
      );
      if (conflicted) {
        throw new DomainError(
          409,
          "CONFLICT",
          "Cannot assign a judge who has declared an unresolved conflict on this project."
        );
      }
    }

    const toKeep = new Set(
      (existing ?? [])
        .filter((a) => uniqueJudgeIds.includes(a.judge_id) || a.status === "Submitted" || a.conflict_state === "Declared")
        .map((a) => a.judge_id)
    );

    const toDelete = (existing ?? []).filter((a) => !toKeep.has(a.judge_id));
    if (toDelete.length > 0) {
      await ctx.supabase
        .from("judge_assignments")
        .delete()
        .in("id", toDelete.map((d) => d.id));
    }

    const existingIds = new Set((existing ?? []).map((a) => a.judge_id));
    const toAdd = uniqueJudgeIds.filter((jId) => !existingIds.has(jId));

    if (toAdd.length > 0) {
      const { error } = await ctx.supabase.from("judge_assignments").insert(
        toAdd.map((jId) => ({
          event_id: event.id,
          judge_id: jId,
          submission_id: submissionId,
          assigned_by: ctx.user.id,
          status: "Not Started",
          conflict_state: "None",
        }))
      );
      if (error) throw new DomainError(500, "INTERNAL_ERROR", "Unable to save judge assignments.");

      for (const jId of toAdd) {
        await createInAppNotification(ctx.supabase, {
          eventId: event.id,
          recipientUserId: jId,
          title: "New project assigned",
          body: `A new project has been assigned to your judge workspace for ${event.name}.`,
          href: `/judge/projects/${submissionId}`,
        });
      }
    }

    await writeAuditLog(ctx.supabase, {
      eventId: event.id,
      actorUserId: ctx.user.id,
      actorRole: "organizer",
      action: "judge.assignments_updated",
      entityType: "submission",
      entityId: submissionId,
      newValue: { judgeIds: uniqueJudgeIds },
    });

    return apiOk({ assignedJudgeIds: uniqueJudgeIds });
  } catch (err) {
    return handleApiError(err);
  }
}
