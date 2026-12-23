import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DomainError } from "@/lib/api/response";
import type { UserRole } from "@/types/verdict";

export interface AuthenticatedContext {
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  user: {
    id: string;
    email: string;
    emailVerified: boolean;
  };
}

/**
 * Always validates the session with Supabase Auth server via getUser().
 * Never trusts cookies/JWT payload blindly or browser-provided user IDs/roles.
 */
export async function requireAuthenticatedUser(
  options: { requireVerifiedEmail?: boolean } = {}
): Promise<AuthenticatedContext> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email) {
    throw new DomainError(401, "UNAUTHORIZED", "Authentication required.");
  }

  const emailVerified = Boolean(user.email_confirmed_at);
  if (options.requireVerifiedEmail && !emailVerified) {
    throw new DomainError(
      403,
      "EMAIL_NOT_VERIFIED",
      "Verify your email address before performing this action."
    );
  }

  return {
    supabase,
    user: {
      id: user.id,
      email: user.email.toLowerCase(),
      emailVerified,
    },
  };
}

export async function requireEventRole(
  eventId: string,
  allowedRoles: UserRole[]
): Promise<AuthenticatedContext & { role: UserRole }> {
  const ctx = await requireAuthenticatedUser();
  const { data: membership, error } = await ctx.supabase
    .from("event_memberships")
    .select("role, status")
    .eq("event_id", eventId)
    .eq("user_id", ctx.user.id)
    .eq("status", "active")
    .maybeSingle();

  if (error || !membership) {
    throw new DomainError(
      403,
      "FORBIDDEN",
      "You do not hold an active role for this event."
    );
  }

  const role = membership.role as UserRole;
  if (!allowedRoles.includes(role)) {
    throw new DomainError(
      403,
      "FORBIDDEN",
      `This action requires one of the following roles: ${allowedRoles.join(", ")}.`
    );
  }

  return { ...ctx, role };
}

export async function requireTeamMember(teamId: string) {
  const ctx = await requireAuthenticatedUser();
  const { data: member } = await ctx.supabase
    .from("team_members")
    .select("id, event_id, team_id, user_id")
    .eq("team_id", teamId)
    .eq("user_id", ctx.user.id)
    .is("left_at", null)
    .maybeSingle();

  if (!member) {
    throw new DomainError(403, "FORBIDDEN", "You are not an active member of this team.");
  }

  return { ...ctx, eventId: member.event_id as string };
}

export async function requireTeamLeader(teamId: string) {
  const ctx = await requireAuthenticatedUser();
  const { data: team } = await ctx.supabase
    .from("teams")
    .select("id, event_id, leader_id, status")
    .eq("id", teamId)
    .maybeSingle();

  if (!team || team.status === "Empty") {
    throw new DomainError(404, "NOT_FOUND", "Team not found.");
  }

  if (team.leader_id !== ctx.user.id) {
    throw new DomainError(
      403,
      "FORBIDDEN",
      "Only the team leader may edit, save, submit, or manage invitations for this team."
    );
  }

  return { ...ctx, eventId: team.event_id as string, team };
}

export async function requireAssignedJudge(submissionId: string) {
  const ctx = await requireAuthenticatedUser();
  const { data: assignment } = await ctx.supabase
    .from("judge_assignments")
    .select(
      "id, event_id, judge_id, submission_id, status, conflict_state, extension_deadline_at"
    )
    .eq("submission_id", submissionId)
    .eq("judge_id", ctx.user.id)
    .maybeSingle();

  if (!assignment) {
    throw new DomainError(
      403,
      "FORBIDDEN",
      "This project is not assigned to your Judge Workspace."
    );
  }

  if (assignment.conflict_state === "Declared") {
    throw new DomainError(
      403,
      "CONFLICT",
      "Access blocked due to your declared conflict of interest on this project."
    );
  }

  await requireEventRole(assignment.event_id as string, ["judge"]);
  return { ...ctx, assignment };
}
