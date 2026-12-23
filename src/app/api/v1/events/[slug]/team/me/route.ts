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
    const ctx = await requireEventRole(event.id, ["participant"]);

    const { data: membership } = await ctx.supabase
      .from("team_members")
      .select("team_id, role_label, joined_at")
      .eq("event_id", event.id)
      .eq("user_id", ctx.user.id)
      .is("left_at", null)
      .maybeSingle();

    if (!membership) {
      return apiOk({ team: null, members: [], activeJoinCode: null, pendingInvitations: [] });
    }

    const [{ data: team }, { data: members }, { data: joinCodes }, { data: invitations }] =
      await Promise.all([
        ctx.supabase
          .from("teams")
          .select("id, event_id, track_id, name, leader_id, status, created_at")
          .eq("id", membership.team_id)
          .maybeSingle(),
        ctx.supabase
          .from("team_members")
          .select("id, user_id, role_label, joined_at")
          .eq("team_id", membership.team_id)
          .is("left_at", null)
          .order("joined_at", { ascending: true }),
        // Only expose non-secret metadata (NEVER return code_hash!)
        ctx.supabase
          .from("team_join_codes")
          .select("id, expires_at, revoked_at, max_uses, use_count, created_at")
          .eq("team_id", membership.team_id)
          .is("revoked_at", null)
          .gt("expires_at", new Date().toISOString())
          .order("created_at", { ascending: false })
          .limit(1),
        ctx.supabase
          .from("team_invitations")
          .select("id, email, expires_at, accepted_at, revoked_at, created_at")
          .eq("team_id", membership.team_id)
          .is("revoked_at", null)
          .is("accepted_at", null)
          .order("created_at", { ascending: false }),
      ]);

    const memberIds = (members ?? []).map((m) => m.user_id);
    const { data: profiles } = memberIds.length
      ? await ctx.supabase
          .from("profiles")
          .select("id, full_name, email")
          .in("id", memberIds)
      : { data: [] };

    const profileMap = new Map(
      (profiles ?? []).map((p) => [p.id, p])
    );

    const isLeader = team?.leader_id === ctx.user.id;

    return apiOk({
      team: team
        ? {
            id: team.id,
            eventId: team.event_id,
            trackId: team.track_id,
            name: team.name,
            leaderId: team.leader_id,
            status: team.status,
            createdAt: team.created_at,
            isLeader,
          }
        : null,
      members: (members ?? []).map((m) => {
        const p = profileMap.get(m.user_id);
        return {
          userId: m.user_id,
          name: p?.full_name ?? "Team Member",
          email: isLeader ? p?.email ?? "" : "",
          roleLabel: m.role_label,
          isLeader: team?.leader_id === m.user_id,
          joinedAt: m.joined_at,
        };
      }),
      activeJoinCode: isLeader && joinCodes?.[0] ? joinCodes[0] : null,
      pendingInvitations: isLeader ? invitations ?? [] : [],
    });
  } catch (err) {
    return handleApiError(err);
  }
}
