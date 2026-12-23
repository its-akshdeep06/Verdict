import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildServerResultsPreview } from "@/server/domain/results";

/** Private organizer results preview — blocked before official reveal! */
export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);

    const isRevealed = Boolean(
      event.reveal_at && new Date(event.reveal_at) <= new Date()
    );
    if (!isRevealed) {
      throw new DomainError(
        403,
        "BLIND_REVIEW_ACTIVE",
        "Results preview and tie detection remain sealed until official reveal."
      );
    }

    const preview = await buildServerResultsPreview(ctx.supabase, event.id);
    return apiOk(preview);
  } catch (err) {
    return handleApiError(err);
  }
}
