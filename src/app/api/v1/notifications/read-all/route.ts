import { apiOk, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/server/auth/guards";

export async function POST() {
  try {
    const { supabase, user } = await requireAuthenticatedUser();

    await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("recipient_user_id", user.id)
      .is("read_at", null);

    return apiOk({ readAll: true });
  } catch (err) {
    return handleApiError(err);
  }
}
