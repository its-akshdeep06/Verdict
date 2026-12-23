import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiOk, handleApiError } from "@/lib/api/response";

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: events, error } = await supabase
      .from("events")
      .select(
        "id, slug, docket_code, name, tagline, description, organizer_org, location, format, status, featured, iana_timezone, created_at"
      )
      .eq("is_public", true)
      .order("featured", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);

    return apiOk({ events: events ?? [] });
  } catch (err) {
    return handleApiError(err);
  }
}
