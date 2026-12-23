import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { DomainError } from "@/lib/api/response";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function resolveEventByIdOrSlug(
  supabase: SupabaseClient<Database>,
  idOrSlug: string
) {
  const col = UUID_REGEX.test(idOrSlug) ? "id" : "slug";
  const { data: event, error } = await supabase
    .from("events")
    .select("*")
    .eq(col, idOrSlug)
    .maybeSingle();

  if (error || !event) {
    throw new DomainError(404, "NOT_FOUND", "Event not found.");
  }

  return event;
}
