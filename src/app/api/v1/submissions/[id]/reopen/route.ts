import { apiOk, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/server/auth/guards";
import { parseJsonBody } from "@/server/http/parse";
import { reopenSubmissionSchema } from "@/lib/schemas";
import { throwMappedRpcError } from "@/server/http/rpcError";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { supabase } = await requireAuthenticatedUser();
    const body = await parseJsonBody(request, reopenSubmissionSchema);

    const { data, error } = await supabase.rpc(
      "reopen_submission_atomic" as never,
      {
        p_submission_id: id,
        p_reason: body.reason,
        p_new_deadline_at: body.newDeadlineAt,
      } as never
    );

    if (error) {
      throwMappedRpcError(error);
    }

    return apiOk({ submission: data });
  } catch (err) {
    return handleApiError(err);
  }
}
