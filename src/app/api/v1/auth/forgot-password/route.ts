import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAppBaseUrl } from "@/lib/supabase/env";
import { apiOk, handleApiError } from "@/lib/api/response";
import { parseJsonBody } from "@/server/http/parse";
import { forgotPasswordSchema } from "@/lib/schemas";
import { enforceRateLimit } from "@/server/rateLimit";

/**
 * Privacy-safe password reset trigger: ALWAYS returns success regardless of
 * whether the email exists, preventing account enumeration.
 */
export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") ?? "local";
    enforceRateLimit(`forgot:${ip}`, 8, 60_000);

    const body = await parseJsonBody(request, forgotPasswordSchema);
    const supabase = await createSupabaseServerClient();

    await supabase.auth.resetPasswordForEmail(body.email.toLowerCase(), {
      redirectTo: `${getAppBaseUrl()}/reset-password`,
    });

    return apiOk({
      message:
        "If an account matches this email address, password recovery instructions have been sent.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
