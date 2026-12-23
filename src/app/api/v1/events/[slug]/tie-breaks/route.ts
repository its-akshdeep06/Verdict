import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseJsonBody } from "@/server/http/parse";
import { initiateTieBreakSchema } from "@/lib/schemas";
import { writeAuditLog } from "@/server/audit";
import { createInAppNotification } from "@/server/notifications";
import { buildServerResultsPreview } from "@/server/domain/results";

/**
 * Lists tie-break rounds scoped to caller role:
 * - Organizers see all rounds (scores visible only post-reveal).
 * - Judges see ONLY rounds they are assigned to and ONLY their own tie-break scores.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer", "judge"]);
    if (!event.reveal_at || new Date(event.reveal_at).getTime() > Date.now()) {
      throw new DomainError(403, "BLIND_REVIEW_ACTIVE", "Tie-break rounds remain concealed until official reveal.");
    }

    const { data: rounds } = await ctx.supabase
      .from("tie_break_rounds")
      .select("*")
      .eq("event_id", event.id)
      .order("initiated_at", { ascending: false });

    const roundIds = (rounds ?? []).map((r) => r.id);
    const [{ data: entries }, { data: assignments }, { data: scores }] =
      await Promise.all([
        roundIds.length
          ? ctx.supabase.from("tie_break_entries").select("*").in("round_id", roundIds)
          : Promise.resolve({ data: [] }),
        roundIds.length
          ? ctx.supabase.from("tie_break_assignments").select("*").in("round_id", roundIds)
          : Promise.resolve({ data: [] }),
        roundIds.length
          ? ctx.supabase.from("tie_break_scores").select("*").in("round_id", roundIds)
          : Promise.resolve({ data: [] }),
      ]);

    return apiOk({
      rounds: (rounds ?? []).map((r) => ({
        ...r,
        entries: (entries ?? []).filter((e) => e.round_id === r.id),
        assignments: (assignments ?? []).filter((a) => a.round_id === r.id),
        // RLS already filters judge to own score only, and org to post-reveal only
        scores: (scores ?? []).filter((s) => s.round_id === r.id),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * Organizer initiates a separate tie-break round for tied teams ONLY,
 * manually selecting active, event-authorized, non-conflicted judges.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);
    const body = await parseJsonBody(request, initiateTieBreakSchema);

    const uniqueSubIds = Array.from(new Set(body.submissionIds));
    const uniqueJudgeIds = Array.from(new Set(body.judgeIds));
    if (!event.reveal_at || new Date(event.reveal_at).getTime() > Date.now()) {
      throw new DomainError(403, "BLIND_REVIEW_ACTIVE", "Tie-break rounds can only be initiated after official reveal.");
    }

    const resultsPreview = await buildServerResultsPreview(ctx.supabase, event.id);
    const tiedGroups = new Map<number, string[]>();
    for (const row of resultsPreview.ranked) {
      if (row.isTied) tiedGroups.set(row.rank, [...(tiedGroups.get(row.rank) ?? []), row.submissionId]);
    }
    const requestedSet = [...uniqueSubIds].sort();
    const isActualTieGroup = Array.from(tiedGroups.values()).some((ids) => {
      const expected = [...ids].sort();
      return expected.length === requestedSet.length && expected.every((id, index) => id === requestedSet[index]);
    });
    if (!isActualTieGroup) {
      throw new DomainError(409, "CONFLICT", "A tie-break round must include exactly one currently unresolved tied rank group.");
    }

    const { data: previousRounds, error: previousRoundsError } = await ctx.supabase
      .from("tie_break_rounds")
      .select("id, status")
      .eq("event_id", event.id);
    if (previousRoundsError) throw new Error(previousRoundsError.message);
    const previousRoundIds = (previousRounds ?? [])
      .filter((round) => round.status === "open" || round.status === "completed")
      .map((round) => round.id);
    if (previousRoundIds.length) {
      const { data: previousEntries, error: previousEntriesError } = await ctx.supabase
        .from("tie_break_entries")
        .select("round_id, submission_id")
        .in("round_id", previousRoundIds);
      if (previousEntriesError) throw new Error(previousEntriesError.message);
      const repeated = (previousRounds ?? []).some((round) => {
        if (round.status !== "open" && round.status !== "completed") return false;
        const ids = (previousEntries ?? [])
          .filter((entry) => entry.round_id === round.id)
          .map((entry) => entry.submission_id)
          .sort();
        return ids.length === requestedSet.length && ids.every((id, index) => id === requestedSet[index]);
      });
      if (repeated) {
        throw new DomainError(409, "CONFLICT", "A tie-break round already exists for this tied group. A completed round that remains tied retains a shared rank.");
      }
    }

    // Verify all selected judges are active judges for this event AND have NO declared conflict on the tied submissions
    const [{ data: validJudges }, { data: conflicts }] = await Promise.all([
      ctx.supabase
        .from("event_memberships")
        .select("user_id")
        .eq("event_id", event.id)
        .eq("role", "judge")
        .eq("status", "active")
        .in("user_id", uniqueJudgeIds),
      ctx.supabase
        .from("judge_assignments")
        .select("judge_id, submission_id")
        .eq("event_id", event.id)
        .eq("conflict_state", "Declared")
        .in("judge_id", uniqueJudgeIds)
        .in("submission_id", uniqueSubIds),
    ]);

    if ((validJudges ?? []).length !== uniqueJudgeIds.length) {
      throw new DomainError(
        422,
        "VALIDATION_ERROR",
        "All selected tie-break panelists must hold active judge membership for this event."
      );
    }

    if (conflicts && conflicts.length > 0) {
      throw new DomainError(
        409,
        "CONFLICT",
        "One or more selected judges have a declared conflict on a tied submission."
      );
    }

    const { data: round, error } = await ctx.supabase
      .from("tie_break_rounds")
      .insert({
        event_id: event.id,
        status: "open",
        tied_score: 0,
        reason: body.reason ?? null,
        initiated_by: ctx.user.id,
      })
      .select("*")
      .single();

    if (error || !round) {
      throw new DomainError(500, "INTERNAL_ERROR", "Unable to initiate tie-break round.");
    }

    await ctx.supabase.from("tie_break_entries").insert(
      uniqueSubIds.map((submissionId) => ({
        round_id: round.id,
        submission_id: submissionId,
      }))
    );

    await ctx.supabase.from("tie_break_assignments").insert(
      uniqueJudgeIds.map((judgeId) => ({
        round_id: round.id,
        judge_id: judgeId,
        assigned_by: ctx.user.id,
      }))
    );

    for (const judgeId of uniqueJudgeIds) {
      await createInAppNotification(ctx.supabase, {
        eventId: event.id,
        recipientUserId: judgeId,
        title: "Tie-break round assigned",
        body: `You have been assigned to submit a dedicated tie-break score for ${uniqueSubIds.length} tied project(s).`,
        href: "/judge/projects",
      });
    }

    await writeAuditLog(ctx.supabase, {
      eventId: event.id,
      actorUserId: ctx.user.id,
      actorRole: "organizer",
      action: "tie_break.initiated",
      entityType: "tie_break_round",
      entityId: round.id,
      reason: body.reason,
      newValue: { submissionIds: uniqueSubIds, judgeIds: uniqueJudgeIds },
    });

    return apiOk({ round }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
