import { apiOk, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseJsonBody } from "@/server/http/parse";
import { startResultCorrectionSchema } from "@/lib/schemas";
import { throwMappedRpcError } from "@/server/http/rpcError";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);
    const body = await parseJsonBody(request, startResultCorrectionSchema);

    const { data, error } = await ctx.supabase.rpc(
      "start_result_correction_atomic" as never,
      {
        p_event_id: event.id,
        p_reason: body.reason,
      } as never
    );

    if (error) {
      throwMappedRpcError(error);
    }

    return apiOk(data);
  } catch (err) {
    return handleApiError(err);
  }
}
