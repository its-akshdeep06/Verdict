import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseJsonBody } from "@/server/http/parse";
import { inviteEventRoleSchema } from "@/lib/schemas";
import { generateInviteToken, hashToken } from "@/lib/crypto";
import { getAppBaseUrl } from "@/lib/supabase/env";
import { sendTransactionalEmail } from "@/server/notifications";
import { writeAuditLog } from "@/server/audit";

/** Event-specific invitation for Judge or Organizer roles (token stored hashed only). */
export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);
    const body = await parseJsonBody(request, inviteEventRoleSchema);

    const cleanEmail = body.email.toLowerCase();
    const rawToken = generateInviteToken();
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const { data: invite, error } = await ctx.supabase
      .from("event_invitations")
      .insert({
        event_id: event.id,
        email: cleanEmail,
        role: body.role,
        token_hash: tokenHash,
        invitee_name: body.name ?? null,
        invitee_title: body.title ?? null,
        invitee_organization: body.organization ?? null,
        invitee_expertise: body.expertise ?? [],
        invited_by: ctx.user.id,
        expires_at: expiresAt,
      })
      .select("id, email, role, expires_at, created_at")
      .single();

    if (error || !invite) {
      throw new DomainError(500, "INTERNAL_ERROR", "Unable to create event invitation.");
    }

    const inviteUrl = getAppBaseUrl() + "/event-invitations/" + encodeURIComponent(rawToken);
    const emailDelivery = await sendTransactionalEmail({
      to: cleanEmail,
      subject: `Invitation: ${body.role} for ${event.name} on VERDICT`,
      text: `You have been invited as a ${body.role} for ${event.name}. Sign in with ${cleanEmail} and accept your invitation (expires ${expiresAt}): ${inviteUrl}`,
      html: `<p>You have been invited as a <strong>${body.role}</strong> for <strong>${event.name}</strong> on VERDICT.</p><p><a href="${inviteUrl}">Accept Invitation</a></p><p>Expires: ${expiresAt}</p>`,
    });

    await writeAuditLog(ctx.supabase, {
      eventId: event.id,
      actorUserId: ctx.user.id,
      actorRole: "organizer",
      action: "invitation.created",
      entityType: "event_invitation",
      entityId: invite.id,
      newValue: { email: cleanEmail, role: body.role, emailSent: emailDelivery.sent },
    });

    return apiOk({ invitation: invite, inviteUrl, emailDelivery }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
