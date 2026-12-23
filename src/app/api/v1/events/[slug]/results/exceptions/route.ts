import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseJsonBody } from "@/server/http/parse";
import { evaluationExceptionSchema } from "@/lib/schemas";
import { writeAuditLog } from "@/server/audit";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);
    const body = await parseJsonBody(request, evaluationExceptionSchema);

    const { data, error } = await ctx.supabase
      .from("evaluation_exceptions")
      .insert({
        event_id: event.id,
        submission_id: body.submissionId,
        reason: body.reason,
        approved_by: ctx.user.id,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new DomainError(500, "INTERNAL_ERROR", "Unable to record evaluation exception.");
    }

    await writeAuditLog(ctx.supabase, {
      eventId: event.id,
      actorUserId: ctx.user.id,
      actorRole: "organizer",
      action: "results.evaluation_exception_recorded",
      entityType: "submission",
      entityId: body.submissionId,
      reason: body.reason,
    });

    return apiOk({ exception: data }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
