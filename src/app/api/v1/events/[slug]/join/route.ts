import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/server/auth/guards";
import { writeAuditLog } from "@/server/audit";

/**
 * Participants may self-join publicly listed, open events ONLY.
 * Never grants judge or organizer roles.
 */
export async function POST(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const { supabase, user } = await requireAuthenticatedUser({
      requireVerifiedEmail: true,
    });

    const { data: event } = await supabase
      .from("events")
      .select("id, name, is_public, status")
      .eq("slug", slug)
      .maybeSingle();

    if (!event || !event.is_public) {
      throw new DomainError(404, "NOT_FOUND", "Open event not found.");
    }

    if (!["Registration Open", "Submission Open"].includes(event.status)) {
      throw new DomainError(
        409,
        "WINDOW_CLOSED",
        "Registration is not currently open for this event."
      );
    }

    const { data: schedule } = await supabase
      .from("event_schedules")
      .select("registration_closes_at")
      .eq("event_id", event.id)
      .maybeSingle();

    if (
      schedule?.registration_closes_at &&
      Date.now() > new Date(schedule.registration_closes_at).getTime()
    ) {
      throw new DomainError(
        409,
        "WINDOW_CLOSED",
        "The registration deadline for this event has passed."
      );
    }

    const { data: existing } = await supabase
      .from("event_memberships")
      .select("role, status")
      .eq("event_id", event.id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (existing) {
      return apiOk({ eventId: event.id, role: existing.role, alreadyMember: true });
    }

    const { error } = await supabase.from("event_memberships").insert({
      event_id: event.id,
      user_id: user.id,
      role: "participant",
      status: "active",
    });

    if (error) {
      throw new DomainError(409, "CONFLICT", "Unable to join this event.");
    }

    await writeAuditLog(supabase, {
      eventId: event.id,
      actorUserId: user.id,
      actorRole: "participant",
      action: "event.participant_joined",
      entityType: "event",
      entityId: event.id,
    });

    return apiOk({ eventId: event.id, role: "participant", alreadyMember: false }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
