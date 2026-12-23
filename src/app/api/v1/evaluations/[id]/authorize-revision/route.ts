import { apiOk, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/server/auth/guards";
import { parseJsonBody } from "@/server/http/parse";
import { authorizeRevisionSchema } from "@/lib/schemas";
import { throwMappedRpcError } from "@/server/http/rpcError";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { supabase } = await requireAuthenticatedUser();
    const body = await parseJsonBody(request, authorizeRevisionSchema);

    const { data, error } = await supabase.rpc(
      "authorize_evaluation_revision_atomic" as never,
      {
        p_evaluation_id: id,
        p_reason: body.reason,
      } as never
    );

    if (error) {
      throwMappedRpcError(error);
    }

    return apiOk({ revision: data });
  } catch (err) {
    return handleApiError(err);
  }
}
