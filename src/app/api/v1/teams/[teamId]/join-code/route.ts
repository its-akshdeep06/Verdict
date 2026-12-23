import { apiOk, handleApiError } from "@/lib/api/response";
import { requireTeamLeader } from "@/server/auth/guards";
import { writeAuditLog } from "@/server/audit";

/** Revoke all active join codes for a team (leader only). */
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ teamId: string }> }
) {
  try {
    const { teamId } = await context.params;
    const ctx = await requireTeamLeader(teamId);

    await ctx.supabase
      .from("team_join_codes")
      .update({ revoked_at: new Date().toISOString() })
      .eq("team_id", teamId)
      .is("revoked_at", null);

    await writeAuditLog(ctx.supabase, {
      eventId: ctx.eventId,
      actorUserId: ctx.user.id,
      actorRole: "participant",
      action: "team.join_code_revoked",
      entityType: "team",
      entityId: teamId,
    });

    return apiOk({ revoked: true });
  } catch (err) {
    return handleApiError(err);
  }
}
