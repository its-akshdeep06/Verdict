import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireTeamLeader } from "@/server/auth/guards";
import { parseJsonBody } from "@/server/http/parse";
import { teamInviteSchema } from "@/lib/schemas";
import { generateInviteToken, hashToken } from "@/lib/crypto";
import { getAppBaseUrl } from "@/lib/supabase/env";
import { sendTransactionalEmail } from "@/server/notifications";
import { writeAuditLog } from "@/server/audit";

export async function POST(
  request: Request,
  context: { params: Promise<{ teamId: string }> }
) {
  try {
    const { teamId } = await context.params;
    const ctx = await requireTeamLeader(teamId);
    const body = await parseJsonBody(request, teamInviteSchema);

    const { data: event, error: eventError } = await ctx.supabase
      .from("events")
      .select("slug, name")
      .eq("id", ctx.eventId)
      .single();

    if (eventError || !event) {
      throw new DomainError(404, "NOT_FOUND", "Team event not found.");
    }

    const cleanEmail = body.email.toLowerCase();
    const rawToken = generateInviteToken();
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

    const { data: invite, error } = await ctx.supabase
      .from("team_invitations")
      .insert({
        event_id: ctx.eventId,
        team_id: teamId,
        email: cleanEmail,
        token_hash: tokenHash,
        invited_by: ctx.user.id,
        expires_at: expiresAt,
      })
      .select("id, email, expires_at, created_at")
      .single();

    if (error || !invite) {
      throw new DomainError(500, "INTERNAL_ERROR", "Unable to create team invitation.");
    }

    const inviteUrl = `${getAppBaseUrl()}/team-invitations/${encodeURIComponent(event.slug)}/${encodeURIComponent(rawToken)}`;
    const emailResult = await sendTransactionalEmail({
      to: cleanEmail,
      subject: `You have been invited to join a team for ${event.name} on VERDICT`,
      text: `You were invited to join a team for ${event.name} on VERDICT. Sign in with this email address and open this link to accept (expires ${expiresAt}): ${inviteUrl}`,
      html: `<p>You were invited to join a team for <strong>${event.name}</strong> on VERDICT.</p><p>Sign in with this email address, then <a href="${inviteUrl}">accept the team invitation</a>.</p><p>Expires: ${expiresAt}</p>`,
    });

    await writeAuditLog(ctx.supabase, {
      eventId: ctx.eventId,
      actorUserId: ctx.user.id,
      actorRole: "participant",
      action: "team.invitation_created",
      entityType: "team_invitation",
      entityId: invite.id,
      newValue: { email: cleanEmail, expiresAt, emailSent: emailResult.sent },
    });

    return apiOk(
      {
        invitation: invite,
        inviteUrl,
        emailDelivery: emailResult,
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
