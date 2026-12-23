import { apiOk, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/server/auth/guards";

export async function GET() {
  try {
    const { supabase, user } = await requireAuthenticatedUser();
    const { data } = await supabase
      .from("notifications")
      .select("id, event_id, title, body, href, read_at, created_at")
      .eq("recipient_user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);

    return apiOk({ notifications: data ?? [] });
  } catch (err) {
    return handleApiError(err);
  }
}
