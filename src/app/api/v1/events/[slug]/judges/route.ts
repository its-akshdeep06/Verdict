import { apiOk, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);

    const [{ data: judgeProfiles }, { data: assignments }, { data: pendingInvites }] =
      await Promise.all([
        ctx.supabase
          .from("judge_profiles")
          .select("id, user_id, title, organization, expertise, role_status, created_at")
          .eq("event_id", event.id),
        ctx.supabase
          .from("judge_assignments")
          .select("id, judge_id, submission_id, status, conflict_state, conflict_reason, extension_deadline_at")
          .eq("event_id", event.id),
        ctx.supabase
          .from("event_invitations")
          .select("id, email, role, invitee_name, invitee_title, invitee_organization, expires_at, created_at")
          .eq("event_id", event.id)
          .eq("role", "judge")
          .is("accepted_at", null)
          .is("revoked_at", null),
      ]);

    const userIds = (judgeProfiles ?? []).map((j) => j.user_id);
    const { data: profiles } = userIds.length
      ? await ctx.supabase.from("profiles").select("id, full_name, email").in("id", userIds)
      : { data: [] };

    const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

    return apiOk({
      judges: (judgeProfiles ?? []).map((jp) => {
        const p = profileMap.get(jp.user_id);
        const jAsgs = (assignments ?? []).filter((a) => a.judge_id === jp.user_id);
        const activeAsgs = jAsgs.filter((a) => a.conflict_state !== "Declared");
        const conflicts = jAsgs.filter((a) => a.conflict_state === "Declared");
        return {
          id: jp.user_id,
          profileId: jp.id,
          name: p?.full_name ?? "Judge",
          email: p?.email ?? "",
          title: jp.title,
          organization: jp.organization,
          expertise: jp.expertise,
          roleStatus: jp.role_status,
          assignedCount: activeAsgs.length,
          completedCount: activeAsgs.filter((a) => a.status === "Submitted").length,
          pendingCount: activeAsgs.filter((a) => a.status !== "Submitted").length,
          conflicts: conflicts.map((c) => ({
            assignmentId: c.id,
            submissionId: c.submission_id,
            reason: c.conflict_reason,
          })),
        };
      }),
      pendingInvitations: pendingInvites ?? [],
    });
  } catch (err) {
    return handleApiError(err);
  }
}
