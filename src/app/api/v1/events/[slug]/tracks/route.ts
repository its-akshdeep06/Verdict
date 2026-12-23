import { apiOk, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseJsonBody } from "@/server/http/parse";
import { eventTracksSchema } from "@/lib/schemas";
import { writeAuditLog } from "@/server/audit";
import { throwMappedRpcError } from "@/server/http/rpcError";

export async function PUT(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);
    const body = await parseJsonBody(request, eventTracksSchema);

    const { data: previous, error: previousError } = await ctx.supabase
      .from("event_tracks")
      .select("id, name, description, instructions, position")
      .eq("event_id", event.id)
      .order("position", { ascending: true });

    if (previousError) throw new Error(previousError.message);

    const { data, error } = await ctx.supabase.rpc(
      "sync_event_tracks_atomic" as never,
      {
        p_event_id: event.id,
        p_tracks: body.tracks,
      } as never
    );

    if (error) throwMappedRpcError(error);

    await writeAuditLog(ctx.supabase, {
      eventId: event.id,
      actorUserId: ctx.user.id,
      actorRole: "organizer",
      action: "event.tracks_updated",
      entityType: "event",
      entityId: event.id,
      oldValue: { tracks: previous ?? [] },
      newValue: { tracks: body.tracks },
    });

    return apiOk({ tracks: data ?? [] });
  } catch (err) {
    return handleApiError(err);
  }
}
