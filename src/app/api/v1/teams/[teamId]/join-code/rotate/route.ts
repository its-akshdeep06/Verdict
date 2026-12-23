import { apiOk, handleApiError } from "@/lib/api/response";
import { requireTeamLeader } from "@/server/auth/guards";
import { parseJsonBody } from "@/server/http/parse";
import { rotateJoinCodeSchema } from "@/lib/schemas";
import { generateSecureJoinCode, hashJoinCode } from "@/lib/crypto";
import { throwMappedRpcError } from "@/server/http/rpcError";
import { enforceRateLimit } from "@/server/rateLimit";

/**
 * Generates a high-entropy CSPRNG join code, revokes previous codes,
 * stores ONLY its SHA-256 hash in PostgreSQL, and returns plaintext ONCE.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ teamId: string }> }
) {
  try {
    const { teamId } = await context.params;
    const ctx = await requireTeamLeader(teamId);
    enforceRateLimit(`rotate-code:${ctx.user.id}`, 10, 60_000);

    const body = await parseJsonBody(request, rotateJoinCodeSchema);
    const plaintextCode = generateSecureJoinCode("VRD");
    const codeHash = hashJoinCode(plaintextCode);
    const expiresAt = new Date(
      Date.now() + body.expiresInHours * 60 * 60 * 1000
    ).toISOString();

    const { data, error } = await ctx.supabase.rpc(
      "rotate_team_join_code_atomic" as never,
      {
        p_team_id: teamId,
        p_code_hash: codeHash,
        p_expires_at: expiresAt,
        p_max_uses: body.maxUses ?? null,
      } as never
    );

    if (error) {
      throwMappedRpcError(error);
    }

    return apiOk({
      code: plaintextCode,
      expiresAt,
      record: data,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
