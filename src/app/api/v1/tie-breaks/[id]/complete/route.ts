import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/server/auth/guards";
import { parseJsonBody } from "@/server/http/parse";
import { completeTieBreakSchema } from "@/lib/schemas";
import { writeAuditLog } from "@/server/audit";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: roundId } = await context.params;
    const { supabase, user } = await requireAuthenticatedUser();
    const body = await parseJsonBody(request, completeTieBreakSchema);

    const { data: round } = await supabase
      .from("tie_break_rounds")
      .select("id, event_id, status")
      .eq("id", roundId)
      .maybeSingle();

    if (!round) throw new DomainError(404, "NOT_FOUND", "Tie-break round not found.");

    const { data: membership } = await supabase
      .from("event_memberships")
      .select("role")
      .eq("event_id", round.event_id)
      .eq("user_id", user.id)
      .eq("status", "active")
      .maybeSingle();

    if (!membership || membership.role !== "organizer") {
      throw new DomainError(403, "FORBIDDEN", "Organizer access required.");
    }

    const now = new Date().toISOString();
    const { data: updated, error } = await supabase
      .from("tie_break_rounds")
      .update({
        status: "completed",
        completed_at: now,
        outcome_summary: body.outcomeSummary,
      })
      .eq("id", roundId)
      .select("*")
      .single();

    if (error || !updated) {
      throw new DomainError(500, "INTERNAL_ERROR", "Unable to complete tie-break round.");
    }

    await writeAuditLog(supabase, {
      eventId: round.event_id,
      actorUserId: user.id,
      actorRole: "organizer",
      action: "tie_break.completed",
      entityType: "tie_break_round",
      entityId: roundId,
      reason: body.outcomeSummary,
    });

    return apiOk({ round: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
