import { apiOk, handleApiError } from "@/lib/api/response";
import { requireTeamMember } from "@/server/auth/guards";
import { throwMappedRpcError } from "@/server/http/rpcError";

export async function POST(
  _request: Request,
  context: { params: Promise<{ teamId: string }> }
) {
  try {
    const { teamId } = await context.params;
    const ctx = await requireTeamMember(teamId);

    const { data, error } = await ctx.supabase.rpc(
      "leave_team_with_succession" as never,
      { p_team_id: teamId } as never
    );

    if (error) {
      throwMappedRpcError(error);
    }

    return apiOk(data);
  } catch (err) {
    return handleApiError(err);
  }
}
