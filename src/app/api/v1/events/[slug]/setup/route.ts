import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseJsonBody } from "@/server/http/parse";
import { eventSetupSchema } from "@/lib/schemas";
import { writeAuditLog } from "@/server/audit";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);

    const [
      { data: eventRow, error: eventError },
      { data: schedule, error: scheduleError },
      { data: rules, error: rulesError },
      { data: tracks, error: tracksError },
    ] = await Promise.all([
      ctx.supabase
        .from("events")
        .select("id, slug, docket_code, name, tagline, description, organizer_org, contact_email, location, format, status, featured, iana_timezone, reveal_at")
        .eq("id", event.id)
        .single(),
      ctx.supabase.from("event_schedules").select("*").eq("event_id", event.id).single(),
      ctx.supabase.from("event_rules").select("*").eq("event_id", event.id).single(),
      ctx.supabase
        .from("event_tracks")
        .select("id, name, description, instructions, position")
        .eq("event_id", event.id)
        .order("position", { ascending: true }),
    ]);

    const error = eventError ?? scheduleError ?? rulesError ?? tracksError;
    if (error || !eventRow) {
      throw new DomainError(500, "INTERNAL_ERROR", "Unable to load event configuration.");
    }

    return apiOk({
      event: eventRow,
      schedule,
      rules,
      tracks: tracks ?? [],
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);
    const body = await parseJsonBody(request, eventSetupSchema);

    const eventPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.name !== undefined) eventPatch.name = body.name;
    if (body.tagline !== undefined) eventPatch.tagline = body.tagline;
    if (body.description !== undefined) eventPatch.description = body.description;
    if (body.location !== undefined) eventPatch.location = body.location;
    if (body.contactEmail !== undefined) eventPatch.contact_email = body.contactEmail;

    if (Object.keys(eventPatch).length > 1) {
      const { error } = await ctx.supabase
        .from("events")
        .update(eventPatch)
        .eq("id", event.id);
      if (error) throw new DomainError(500, "INTERNAL_ERROR", "Unable to update event details.");
    }

    if (body.rules) {
      const rulePatch: Record<string, unknown> = {};
      if (body.rules.eligibility !== undefined) rulePatch.eligibility = body.rules.eligibility;
      if (body.rules.soloAllowed !== undefined) rulePatch.solo_allowed = body.rules.soloAllowed;
      if (body.rules.minTeamSize !== undefined) rulePatch.min_team_size = body.rules.minTeamSize;
      if (body.rules.maxTeamSize !== undefined) rulePatch.max_team_size = body.rules.maxTeamSize;
      if (body.rules.acceptedMimeTypes !== undefined) rulePatch.accepted_mime_types = body.rules.acceptedMimeTypes;
      if (body.rules.maxUploadSizeMb !== undefined) rulePatch.max_upload_size_mb = body.rules.maxUploadSizeMb;
      if (body.rules.latePolicy !== undefined) rulePatch.late_policy = body.rules.latePolicy;
      if (body.rules.judgesRequiredPerProject !== undefined) rulePatch.judges_required_per_project = body.rules.judgesRequiredPerProject;
      if (body.rules.scoreScaleMax !== undefined) rulePatch.score_scale_max = body.rules.scoreScaleMax;
      if (body.rules.publicShowCriterionAverages !== undefined) rulePatch.public_show_criterion_averages = body.rules.publicShowCriterionAverages;
      if (body.rules.publicShowApprovedFeedback !== undefined) rulePatch.public_show_approved_feedback = body.rules.publicShowApprovedFeedback;
      if (body.rules.publicShowLinks !== undefined) rulePatch.public_show_links = body.rules.publicShowLinks;

      if (Object.keys(rulePatch).length > 0) {
        const { error } = await ctx.supabase
          .from("event_rules")
          .update(rulePatch)
          .eq("event_id", event.id);
        if (error) throw new DomainError(500, "INTERNAL_ERROR", "Unable to update event rules.");
      }
    }

    await writeAuditLog(ctx.supabase, {
      eventId: event.id,
      actorUserId: ctx.user.id,
      actorRole: "organizer",
      action: "event.setup_updated",
      entityType: "event",
      entityId: event.id,
      newValue: body as never,
    });

    return apiOk({ updated: true });
  } catch (err) {
    return handleApiError(err);
  }
}
