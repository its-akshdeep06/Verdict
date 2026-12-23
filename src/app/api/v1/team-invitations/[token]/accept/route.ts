import { apiOk, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/server/auth/guards";
import { hashToken } from "@/lib/crypto";
import { enforceRateLimit } from "@/server/rateLimit";
import { throwMappedRpcError } from "@/server/http/rpcError";

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const ip = request.headers.get("x-forwarded-for") ?? "local";
    enforceRateLimit(`team-invite:${ip}`, 15, 60_000);

    const { token } = await context.params;
    const { supabase } = await requireAuthenticatedUser({
      requireVerifiedEmail: true,
    });

    const tokenHash = hashToken(token);
    const { data, error } = await supabase.rpc(
      "accept_team_invitation_atomic" as never,
      { p_token_hash: tokenHash } as never
    );

    if (error) {
      throwMappedRpcError(error);
    }

    return apiOk({ team: data });
  } catch (err) {
    return handleApiError(err);
  }
}
