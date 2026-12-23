import { apiOk, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/server/auth/guards";

export async function GET() {
  try {
    const { supabase, user } = await requireAuthenticatedUser();

    const [{ data: profile }, { data: memberships }] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, email, full_name, title, organization")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("event_memberships")
        .select("event_id, role, status, joined_at")
        .eq("user_id", user.id)
        .eq("status", "active"),
    ]);

    return apiOk({
      id: user.id,
      email: user.email,
      emailVerified: user.emailVerified,
      fullName: profile?.full_name ?? user.email.split("@")[0],
      title: profile?.title ?? null,
      organization: profile?.organization ?? null,
      memberships: (memberships ?? []).map((m) => ({
        eventId: m.event_id,
        role: m.role,
        joinedAt: m.joined_at,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
