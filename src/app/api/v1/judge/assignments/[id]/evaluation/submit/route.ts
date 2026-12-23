import { apiOk, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/server/auth/guards";
import { parseJsonBody } from "@/server/http/parse";
import { saveEvaluationSchema } from "@/lib/schemas";
import { throwMappedRpcError } from "@/server/http/rpcError";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { supabase } = await requireAuthenticatedUser({ requireVerifiedEmail: true });
    const body = await parseJsonBody(request, saveEvaluationSchema);

    const { data, error } = await supabase.rpc(
      "submit_evaluation_atomic" as never,
      {
        p_assignment_id: id,
        p_scores: body.scoresByCriterion,
        p_comments: body.commentsByCriterion,
        p_overall_summary: body.overallSummary ?? null,
      } as never
    );

    if (error) {
      throwMappedRpcError(error);
    }

    return apiOk({ evaluation: data });
  } catch (err) {
    return handleApiError(err);
  }
}
