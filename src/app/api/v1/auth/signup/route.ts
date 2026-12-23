import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAppBaseUrl } from "@/lib/supabase/env";
import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { parseJsonBody } from "@/server/http/parse";
import { signupSchema } from "@/lib/schemas";
import { enforceRateLimit } from "@/server/rateLimit";

/**
 * Public registration creates a Participant-compatible Auth user ONLY.
 * Elevated roles (judge/organizer) can NEVER be supplied or granted here.
 */
export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") ?? "local";
    enforceRateLimit(`signup:${ip}`, 10, 60_000);

    const body = await parseJsonBody(request, signupSchema);
    const supabase = await createSupabaseServerClient();

    const { data, error } = await supabase.auth.signUp({
      email: body.email.toLowerCase(),
      password: body.password,
      options: {
        emailRedirectTo: `${getAppBaseUrl()}/login?verified=true`,
        data: {
          // Only display name stored; NEVER store role in user metadata!
          full_name: body.name,
        },
      },
    });

    if (error) {
      const message = error.message.toLowerCase();
      if (message.includes("already")) {
        throw new DomainError(409, "CONFLICT", "An account with this email already exists.");
      }
      if (error.status === 429 || message.includes("rate limit")) {
        throw new DomainError(429, "RATE_LIMITED", "Too many verification emails were requested. Please wait before trying again.");
      }
      throw new DomainError(400, "VALIDATION_ERROR", "Unable to register account. Check your details.");
    }

    return apiOk(
      {
        userId: data.user?.id ?? null,
        emailVerificationRequired: !data.session,
        role: "participant",
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
