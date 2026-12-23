import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isSupabaseConfigured, getSupabasePublicEnv } from "./env";
import type { Database } from "./types";

const PROTECTED_PREFIXES = ["/participant", "/judge", "/organizer"];

/**
 * Refreshes Supabase Auth session cookies in Next.js 16 proxy.
 * NOTE: This performs only optimistic redirect UX for browser navigation.
 * Real authentication & event-role authorization are ALWAYS enforced independently
 * inside every /api/v1 Route Handler and PostgreSQL RLS policy.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  if (!isSupabaseConfigured()) {
    return response;
  }

  const { url, publishableKey } = getSupabasePublicEnv();

  const supabase = createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  // Must use getUser() rather than getSession() so the JWT is verified with Auth server.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isProtectedPage = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );

  // Optimistic redirect only for unauthenticated workspace page navigation (not API calls)
  if (!user && isProtectedPage && !pathname.startsWith("/api/")) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}
