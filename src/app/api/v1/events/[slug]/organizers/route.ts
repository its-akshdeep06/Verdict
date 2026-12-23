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

    const [{ data: memberships, error: membershipError }, { data: invitations, error: invitationError }] =
      await Promise.all([
        ctx.supabase.from("event_memberships")
          .select("id, user_id, joined_at, status")
          .eq("event_id", event.id).eq("role", "organizer").eq("status", "active")
          .order("joined_at", { ascending: true }),
        ctx.supabase.from("event_invitations")
          .select("id, email, invitee_name, invitee_title, invitee_organization, expires_at, created_at")
          .eq("event_id", event.id).eq("role", "organizer")
          .is("accepted_at", null).is("revoked_at", null)
          .order("created_at", { ascending: false }),
      ]);

    if (membershipError || invitationError) {
      throw new Error("Unable to load organizer access records.");
    }

    const userIds = (memberships ?? []).map((membership) => membership.user_id);
    const { data: profiles, error: profileError } = userIds.length
      ? await ctx.supabase.from("profiles").select("id, full_name, email").in("id", userIds)
      : { data: [], error: null };
    if (profileError) throw new Error("Unable to load organizer profiles.");

    const profileMap = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
    return apiOk({
      organizers: (memberships ?? []).map((membership) => {
        const profile = profileMap.get(membership.user_id);
        return {
          id: membership.user_id,
          name: profile?.full_name ?? "Organizer",
          email: profile?.email ?? "",
          joinedAt: membership.joined_at,
        };
      }),
      pendingInvitations: invitations ?? [],
    });
  } catch (err) {
    return handleApiError(err);
  }
}
