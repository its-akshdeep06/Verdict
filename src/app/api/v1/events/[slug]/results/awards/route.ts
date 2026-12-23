import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseJsonBody } from "@/server/http/parse";
import { awardSchema } from "@/lib/schemas";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);
    const body = await parseJsonBody(request, awardSchema);

    await ctx.supabase
      .from("awards")
      .delete()
      .eq("event_id", event.id)
      .eq("submission_id", body.submissionId);

    if (!body.label.trim()) {
      return apiOk({ cleared: true });
    }

    const { data, error } = await ctx.supabase
      .from("awards")
      .insert({
        event_id: event.id,
        submission_id: body.submissionId,
        label: body.label.trim(),
      })
      .select("*")
      .single();

    if (error) throw new DomainError(500, "INTERNAL_ERROR", "Unable to save award.");
    return apiOk({ award: data });
  } catch (err) {
    return handleApiError(err);
  }
}
