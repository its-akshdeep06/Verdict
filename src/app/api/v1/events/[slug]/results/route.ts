import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiOk, DomainError, handleApiError } from "@/lib/api/response";

/**
 * Public Published Results endpoint.
 * Returns ONLY the currently published immutable publication snapshot.
 * NEVER computes or leaks unpublished rankings, drafts, private comments, or personal emails.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();

    const { data: event } = await supabase
      .from("events")
      .select("id, slug, name, status, iana_timezone, published_snapshot_id")
      .eq("slug", slug)
      .eq("is_public", true)
      .maybeSingle();

    if (!event) {
      throw new DomainError(404, "NOT_FOUND", "Event not found.");
    }

    if (event.status !== "Published" || !event.published_snapshot_id) {
      return apiOk({
        published: false,
        event: { id: event.id, slug: event.slug, name: event.name, status: event.status },
        snapshot: null,
      });
    }

    const { data: snapshot } = await supabase
      .from("publication_snapshots")
      .select("id, version_number, published_at, payload")
      .eq("id", event.published_snapshot_id)
      .eq("status", "published")
      .maybeSingle();

    if (!snapshot) {
      return apiOk({
        published: false,
        event: { id: event.id, slug: event.slug, name: event.name, status: event.status },
        snapshot: null,
      });
    }

    return apiOk({
      published: true,
      event: { id: event.id, slug: event.slug, name: event.name, status: event.status },
      snapshot,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
