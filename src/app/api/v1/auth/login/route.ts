import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import type { Database } from "@/lib/supabase/types";
import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { parseJsonBody } from "@/server/http/parse";
import { loginSchema } from "@/lib/schemas";
import { enforceRateLimit } from "@/server/rateLimit";

type PendingCookie = { name: string; value: string; options: CookieOptions };

export async function POST(request: Request) {
  const pendingCookies: PendingCookie[] = [];
  const commitCookies = <T extends NextResponse>(response: T): T => {
    for (const cookie of pendingCookies) {
      response.cookies.set(cookie.name, cookie.value, cookie.options);
    }
    return response;
  };

  try {
    const ip = request.headers.get("x-forwarded-for") ?? "local";
    enforceRateLimit(`login:${ip}`, 20, 60_000);

    const body = await parseJsonBody(request, loginSchema);
    const cookieStore = await cookies();
    const { url, publishableKey } = getSupabasePublicEnv();
    const supabase = createServerClient<Database>(url, publishableKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
            pendingCookies.push({ name, value, options });
          }
        },
      },
    });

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

    const { data: verifiedData, error: verifiedError } = await supabase.auth.getUser();
    if (verifiedError || !verifiedData.user) {
      throw new DomainError(401, "UNAUTHORIZED", "Sign-in could not be verified. Please try again.");
    }

    const { data: memberships } = await supabase
      .from("event_memberships")
      .select("event_id, role, status")
      .eq("user_id", data.user.id)
      .eq("status", "active");

    return commitCookies(apiOk({
      user: {
        id: data.user.id,
        email: data.user.email,
      },
      memberships: (memberships ?? []).map((m) => ({
        eventId: m.event_id,
        role: m.role,
      })),
    }));
  } catch (err) {
    return commitCookies(handleApiError(err));
  }
}
