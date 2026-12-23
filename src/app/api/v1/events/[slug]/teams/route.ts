import { apiOk, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseJsonBody } from "@/server/http/parse";
import { createTeamSchema } from "@/lib/schemas";
import { throwMappedRpcError } from "@/server/http/rpcError";

/** Organizer-only list of all teams and rosters in the event. */
export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);

    const [{ data: teams }, { data: members }] = await Promise.all([
      ctx.supabase
        .from("teams")
        .select("id, event_id, track_id, name, leader_id, status, created_at")
        .eq("event_id", event.id)
        .order("created_at", { ascending: false }),
      ctx.supabase
        .from("team_members")
        .select("team_id, user_id, role_label, joined_at")
        .eq("event_id", event.id)
        .is("left_at", null)
        .order("joined_at", { ascending: true }),
    ]);

    const userIds = Array.from(new Set((members ?? []).map((m) => m.user_id)));
    const { data: profiles } = userIds.length
      ? await ctx.supabase
          .from("profiles")
          .select("id, full_name, email")
          .in("id", userIds)
      : { data: [] };

    const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

    return apiOk({
      teams: (teams ?? []).map((t) => ({
        id: t.id,
        eventId: t.event_id,
        trackId: t.track_id,
        name: t.name,
        leaderId: t.leader_id,
        status: t.status,
        createdAt: t.created_at,
        members: (members ?? [])
          .filter((m) => m.team_id === t.id)
          .map((m) => {
            const p = profileMap.get(m.user_id);
            return {
              userId: m.user_id,
              name: p?.full_name ?? "Member",
              email: p?.email ?? "",
              roleLabel: m.role_label,
              isLeader: t.leader_id === m.user_id,
              joinedAt: m.joined_at,
            };
          }),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/** Participant creates a new team atomically inside PostgreSQL. */
export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["participant"]);
    const body = await parseJsonBody(request, createTeamSchema);

    const { data, error } = await ctx.supabase.rpc(
      "create_team_atomic" as never,
      {
        p_event_id: event.id,
        p_name: body.name,
        p_track_id: body.trackId,
      } as never
    );

    if (error) {
      throwMappedRpcError(error);
    }

    return apiOk({ team: data }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
