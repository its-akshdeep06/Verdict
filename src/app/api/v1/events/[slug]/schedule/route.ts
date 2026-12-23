import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseJsonBody } from "@/server/http/parse";
import { scheduleUpdateSchema } from "@/lib/schemas";
import { diffSchedule, type EventScheduleDates } from "@/lib/schedule";
import { writeAuditLog } from "@/server/audit";
import { sendTransactionalEmail } from "@/server/notifications";

/**
 * Updates event milestones + IANA timezone.
 * Records actor, timestamp, old value & new value for EVERY changed field
 * and notifies all active affected event members.
 * Never silently invalidates already-submitted evaluations.
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);
    const body = await parseJsonBody(request, scheduleUpdateSchema);

    const { data: current } = await ctx.supabase
      .from("event_schedules")
      .select("*")
      .eq("event_id", event.id)
      .single();

    if (!current) {
      throw new DomainError(404, "NOT_FOUND", "Event schedule not found.");
    }

    const previous: EventScheduleDates = {
      registrationOpensAt: current.registration_opens_at,
      registrationClosesAt: current.registration_closes_at,
      teamFormationClosesAt: current.team_formation_closes_at,
      eventStartsAt: current.event_starts_at,
      eventEndsAt: current.event_ends_at,
      submissionOpensAt: current.submission_opens_at,
      submissionClosesAt: current.submission_closes_at,
      judgingStartsAt: current.judging_starts_at,
      judgingClosesAt: current.judging_closes_at,
      resultsAnnouncementAt: current.results_announcement_at,
    };

    const diffs = diffSchedule(previous, {
      registrationOpensAt: body.registrationOpensAt,
      registrationClosesAt: body.registrationClosesAt,
      teamFormationClosesAt: body.teamFormationClosesAt,
      eventStartsAt: body.eventStartsAt,
      eventEndsAt: body.eventEndsAt,
      submissionOpensAt: body.submissionOpensAt,
      submissionClosesAt: body.submissionClosesAt,
      judgingStartsAt: body.judgingStartsAt,
      judgingClosesAt: body.judgingClosesAt,
      resultsAnnouncementAt: body.resultsAnnouncementAt,
    });

    const dbPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.registrationOpensAt) dbPatch.registration_opens_at = body.registrationOpensAt;
    if (body.registrationClosesAt) dbPatch.registration_closes_at = body.registrationClosesAt;
    if (body.teamFormationClosesAt) dbPatch.team_formation_closes_at = body.teamFormationClosesAt;
    if (body.eventStartsAt) dbPatch.event_starts_at = body.eventStartsAt;
    if (body.eventEndsAt) dbPatch.event_ends_at = body.eventEndsAt;
    if (body.submissionOpensAt) dbPatch.submission_opens_at = body.submissionOpensAt;
    if (body.submissionClosesAt) dbPatch.submission_closes_at = body.submissionClosesAt;
    if (body.judgingStartsAt) dbPatch.judging_starts_at = body.judgingStartsAt;
    if (body.judgingClosesAt) dbPatch.judging_closes_at = body.judgingClosesAt;
    if (body.resultsAnnouncementAt) dbPatch.results_announcement_at = body.resultsAnnouncementAt;

    const { error } = await ctx.supabase
      .from("event_schedules")
      .update(dbPatch)
      .eq("event_id", event.id);

    if (error) {
      throw new DomainError(422, "VALIDATION_ERROR", "Schedule timestamps violate chronological order.");
    }

    const timezoneChanged = Boolean(body.ianaTimezone && body.ianaTimezone !== event.iana_timezone);

    if (timezoneChanged) {
      await ctx.supabase
        .from("events")
        .update({ iana_timezone: body.ianaTimezone, updated_at: new Date().toISOString() })
        .eq("id", event.id);

      await writeAuditLog(ctx.supabase, {
        eventId: event.id,
        actorUserId: ctx.user.id,
        actorRole: "organizer",
        action: "schedule.timezone_updated",
        entityType: "event",
        entityId: event.id,
        oldValue: { iana_timezone: event.iana_timezone },
        newValue: { iana_timezone: body.ianaTimezone },
      });
    }

    for (const d of diffs) {
      await writeAuditLog(ctx.supabase, {
        eventId: event.id,
        actorUserId: ctx.user.id,
        actorRole: "organizer",
        action: `schedule.${d.field}_updated`,
        entityType: "event_schedule",
        entityId: event.id,
        oldValue: { [d.field]: d.previousValue },
        newValue: { [d.field]: d.newValue },
      });
    }

    if (diffs.length > 0 || timezoneChanged) {
      const { data: members } = await ctx.supabase
        .from("event_memberships")
        .select("user_id")
        .eq("event_id", event.id)
        .eq("status", "active");

      const summary = [
        ...diffs.map((d) => `${d.field}: ${d.newValue}`),
        ...(timezoneChanged ? [`timezone: ${body.ianaTimezone}`] : []),
      ].join(", ");

      if (members && members.length > 0) {
        await ctx.supabase.from("notifications").insert(
          members.map((m) => ({
            event_id: event.id,
            recipient_user_id: m.user_id,
            title: `Schedule updated — ${event.name}`,
            body: `Updated milestone(s): ${summary}`,
            href: `/events/${event.slug}#schedule`,
          }))
        );

        const { data: profiles } = await ctx.supabase
          .from("profiles")
          .select("email")
          .in(
            "id",
            members.map((m) => m.user_id)
          );

        const emails = (profiles ?? []).map((p) => p.email).filter(Boolean);
        if (emails.length > 0) {
          await sendTransactionalEmail({
            to: emails,
            subject: `Schedule update for ${event.name}`,
            text: `An organizer updated the schedule for ${event.name}. Changes: ${summary}`,
            html: `<p>An organizer updated the schedule for <strong>${event.name}</strong>.</p><p>${summary}</p>`,
          });
        }
      }
    }

    return apiOk({ updated: true, changesRecorded: diffs.length + (timezoneChanged ? 1 : 0), timezoneChanged, diffs });
  } catch (err) {
    return handleApiError(err);
  }
}
