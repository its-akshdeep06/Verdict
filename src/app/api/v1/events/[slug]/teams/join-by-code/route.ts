import { apiOk, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseJsonBody } from "@/server/http/parse";
import { joinByCodeSchema } from "@/lib/schemas";
import { hashJoinCode } from "@/lib/crypto";
import { enforceRateLimit } from "@/server/rateLimit";
import { throwMappedRpcError } from "@/server/http/rpcError";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["participant"]);

    enforceRateLimit(`join-code:${ctx.user.id}:${event.id}`, 10, 60_000);

    const body = await parseJsonBody(request, joinByCodeSchema);
    const codeHash = hashJoinCode(body.code);

    const { data, error } = await ctx.supabase.rpc(
      "join_team_by_code_atomic" as never,
      {
        p_event_id: event.id,
        p_code_hash: codeHash,
      } as never
    );

    if (error) {
      throwMappedRpcError(error);
    }

    return apiOk({ team: data });
  } catch (err) {
    return handleApiError(err);
  }
}
