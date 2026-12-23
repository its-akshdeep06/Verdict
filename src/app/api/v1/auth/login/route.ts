import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { parseJsonBody } from "@/server/http/parse";
import { loginSchema } from "@/lib/schemas";
import { enforceRateLimit } from "@/server/rateLimit";

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") ?? "local";
    enforceRateLimit(`login:${ip}`, 20, 60_000);

    const body = await parseJsonBody(request, loginSchema);
    const supabase = await createSupabaseServerClient();

    const { data, error } = await supabase.auth.signInWithPassword({
      email: body.email.toLowerCase(),
      password: body.password,
    });

    if (error || !data.user) {
      if (error?.message.toLowerCase().includes("confirm")) {
        throw new DomainError(
          403,
          "EMAIL_NOT_VERIFIED",
          "Please verify your email address before signing in."
        );
      }
      throw new DomainError(401, "UNAUTHORIZED", "Email or password did not match our records.");
    }

    const { data: memberships } = await supabase
      .from("event_memberships")
      .select("event_id, role, status")
      .eq("user_id", data.user.id)
      .eq("status", "active");

    return apiOk({
      user: {
        id: data.user.id,
        email: data.user.email,
      },
      memberships: (memberships ?? []).map((m) => ({
        eventId: m.event_id,
        role: m.role,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
