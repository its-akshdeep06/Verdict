import crypto from "node:crypto";
import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseJsonBody } from "@/server/http/parse";
import { submissionDraftSchema } from "@/lib/schemas";
import { isSubmissionOpen } from "@/lib/schedule";

/** All team members can view their own team's submission, files, and receipt. */
export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["participant"]);

    const { data: membership } = await ctx.supabase
      .from("team_members")
      .select("team_id")
      .eq("event_id", event.id)
      .eq("user_id", ctx.user.id)
      .is("left_at", null)
      .maybeSingle();

    if (!membership) {
      return apiOk({ teamId: null, isLeader: false, submission: null, files: [], receipt: null });
    }

    const { data: team } = await ctx.supabase
      .from("teams")
      .select("id, leader_id, name")
      .eq("id", membership.team_id)
      .maybeSingle();

    const { data: submission } = await ctx.supabase
      .from("submissions")
      .select("*")
      .eq("event_id", event.id)
      .eq("team_id", membership.team_id)
      .maybeSingle();

    if (!submission) {
      return apiOk({
        teamId: membership.team_id,
        teamName: team?.name ?? "",
        isLeader: team?.leader_id === ctx.user.id,
        submission: null,
        files: [],
        receipt: null,
      });
    }

    const [{ data: files }, { data: receipt }] = await Promise.all([
      ctx.supabase
        .from("submission_files")
        .select("id, original_filename, mime_type, size_bytes, category, upload_status, created_at")
        .eq("submission_id", submission.id)
        .order("created_at", { ascending: true }),
      ctx.supabase
        .from("submission_receipts")
        .select("id, receipt_code, content_sha256, submitted_at")
        .eq("submission_id", submission.id)
        .order("submitted_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    return apiOk({
      teamId: membership.team_id,
      teamName: team?.name ?? "",
      isLeader: team?.leader_id === ctx.user.id,
      submission,
      files: files ?? [],
      receipt: receipt ?? null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/** ONLY the team leader may create/save/edit the team's draft submission. */
export async function PUT(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["participant"]);
    const body = await parseJsonBody(request, submissionDraftSchema);

    const { data: membership } = await ctx.supabase
      .from("team_members")
      .select("team_id")
      .eq("event_id", event.id)
      .eq("user_id", ctx.user.id)
      .is("left_at", null)
      .maybeSingle();

    if (!membership) {
      throw new DomainError(409, "CONFLICT", "Create or join a team before saving a submission.");
    }

    const { data: team } = await ctx.supabase
      .from("teams")
      .select("id, leader_id, track_id")
      .eq("id", membership.team_id)
      .single();

    if (!team || team.leader_id !== ctx.user.id) {
      throw new DomainError(
        403,
        "FORBIDDEN",
        "Only the team leader may edit or save the team's submission."
      );
    }

    const [{ data: existing }, { data: schedule }] = await Promise.all([
      ctx.supabase
        .from("submissions")
        .select("id, status, reopened_deadline_at")
        .eq("event_id", event.id)
        .eq("team_id", team.id)
        .maybeSingle(),
      ctx.supabase
        .from("event_schedules")
        .select("*")
        .eq("event_id", event.id)
        .single(),
    ]);

    if (existing && (existing.status === "Submitted" || existing.status === "Locked")) {
      throw new DomainError(
        409,
        "LOCKED",
        "This submission is locked and cannot be edited unless reopened by an organizer."
      );
    }

    if (schedule) {
      const open = isSubmissionOpen(
        {
          registrationOpensAt: schedule.registration_opens_at,
          registrationClosesAt: schedule.registration_closes_at,
          teamFormationClosesAt: schedule.team_formation_closes_at,
          eventStartsAt: schedule.event_starts_at,
          eventEndsAt: schedule.event_ends_at,
          submissionOpensAt: schedule.submission_opens_at,
          submissionClosesAt: schedule.submission_closes_at,
          judgingStartsAt: schedule.judging_starts_at,
          judgingClosesAt: schedule.judging_closes_at,
          resultsAnnouncementAt: schedule.results_announcement_at,
        },
        new Date(),
        existing?.status === "Reopened" ? existing.reopened_deadline_at : null
      );

      if (!open) {
        throw new DomainError(
          409,
          "WINDOW_CLOSED",
          "The submission window is closed."
        );
      }
    }

    const payload = {
      title: body.title ?? "",
      tagline: body.tagline ?? "",
      track_id: body.trackId || team.track_id || null,
      problem: body.problem ?? "",
      target_users: body.targetUsers ?? "",
      solution: body.solution ?? "",
      value_proposition: body.valueProposition ?? "",
      differentiator: body.differentiator ?? "",
      features: body.features ?? [],
      tech_stack: body.techStack ?? [],
      github_url: body.githubUrl ?? "",
      live_demo_url: body.liveDemoUrl ?? "",
      video_url: body.videoUrl ?? "",
      pre_existing_work_disclosure: body.preExistingWorkDisclosure ?? "",
      ai_tools_disclosure: body.aiToolsDisclosure ?? "",
      updated_at: new Date().toISOString(),
    };

    if (existing) {
      const { data: updated, error } = await ctx.supabase
        .from("submissions")
        .update(payload)
        .eq("id", existing.id)
        .select("*")
        .single();
      if (error) throw new DomainError(500, "INTERNAL_ERROR", "Unable to save submission draft.");
      return apiOk({ submission: updated });
    }

    const shortCode = `${event.docket_code.slice(0, 6)}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    const { data: created, error } = await ctx.supabase
      .from("submissions")
      .insert({
        event_id: event.id,
        team_id: team.id,
        docket_id: shortCode,
        status: "Draft",
        ...payload,
      })
      .select("*")
      .single();

    if (error) throw new DomainError(500, "INTERNAL_ERROR", "Unable to create submission draft.");
    return apiOk({ submission: created }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
