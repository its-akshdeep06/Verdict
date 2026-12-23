import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseJsonBody } from "@/server/http/parse";
import { insightNoteSchema } from "@/lib/schemas";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);
    const body = await parseJsonBody(request, insightNoteSchema);

    const { data, error } = await ctx.supabase
      .from("insight_notes")
      .insert({
        event_id: event.id,
        submission_id: body.submissionId,
        author_id: ctx.user.id,
        note: body.note,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new DomainError(500, "INTERNAL_ERROR", "Unable to save organizer note.");
    }

    return apiOk({ note: data }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
