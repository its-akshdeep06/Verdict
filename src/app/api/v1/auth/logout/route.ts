import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiOk, handleApiError } from "@/lib/api/response";

export async function POST() {
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
    return apiOk({ signedOut: true });
  } catch (err) {
    return handleApiError(err);
  }
}
