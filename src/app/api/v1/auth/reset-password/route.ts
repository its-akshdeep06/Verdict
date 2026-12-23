import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { parseJsonBody } from "@/server/http/parse";
import { resetPasswordSchema } from "@/lib/schemas";

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request, resetPasswordSchema);
    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser();

    if (userErr || !user) {
      throw new DomainError(
        401,
        "UNAUTHORIZED",
        "Recovery session is missing or expired. Request a new password reset link."
      );
    }

    const { error } = await supabase.auth.updateUser({
      password: body.password,
    });

    if (error) {
      throw new DomainError(400, "VALIDATION_ERROR", "Unable to update password.");
    }

    return apiOk({ updated: true });
  } catch (err) {
    return handleApiError(err);
  }
}
