import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/server/audit";

/** Explicit organizer reveal trigger (separates blind judging from post-reveal insights). */
export async function POST(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);

    if (event.reveal_at) {
      return apiOk({ revealed: true, revealAt: event.reveal_at });
    }

    const { data: sched } = await ctx.supabase
      .from("event_schedules")
      .select("judging_closes_at")
      .eq("event_id", event.id)
      .single();

    if (sched?.judging_closes_at && Date.now() < new Date(sched.judging_closes_at).getTime()) {
      throw new DomainError(
        409,
        "BLIND_REVIEW_ACTIVE",
        "Official reveal cannot be enabled before the configured judging deadline closes."
      );
    }

    const now = new Date().toISOString();
    const { error } = await ctx.supabase
      .from("events")
      .update({ reveal_at: now, reveal_by: ctx.user.id, status: "Review Insights", updated_at: now })
      .eq("id", event.id);

    if (error) throw new DomainError(500, "INTERNAL_ERROR", "Unable to enable reveal.");

    await writeAuditLog(ctx.supabase, {
      eventId: event.id,
      actorUserId: ctx.user.id,
      actorRole: "organizer",
      action: "event.reveal_enabled",
      entityType: "event",
      entityId: event.id,
      newValue: { reveal_at: now },
    });

    return apiOk({ revealed: true, revealAt: now });
  } catch (err) {
    return handleApiError(err);
  }
}
