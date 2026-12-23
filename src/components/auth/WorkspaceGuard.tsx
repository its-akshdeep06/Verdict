import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/verdict";

export async function WorkspaceGuard({
  role,
  returnTo,
  children,
}: {
  role: UserRole;
  returnTo: string;
  children: ReactNode;
}) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    redirect(`/login?redirect=${encodeURIComponent(returnTo)}`);
  }

  const { data: membership, error: membershipError } = await supabase
    .from("event_memberships")
    .select("id")
    .eq("user_id", user.id)
    .eq("role", role)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();

  if (membershipError || !membership) {
    redirect("/events?access=denied");
  }

  return children;
}
