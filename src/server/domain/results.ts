import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import {
  calculateProjectScore,
  calculateRubricTotalWeight,
  evaluatePublicationReadiness,
  rankEventResults,
} from "@/lib/scoring";
import { isAnnouncementTimeReached } from "@/lib/schedule";
import type { Evaluation, RubricCriterion, Submission } from "@/types/verdict";

export async function buildServerResultsPreview(
  supabase: SupabaseClient<Database>,
  eventId: string
) {
  const [
    { data: event },
    { data: schedule },
    { data: rules },
    { data: tracks },
    { data: submissions },
    { data: teams },
    { data: rubrics },
    { data: evaluations },
    { data: awards },
    { data: exceptions },
    { data: tieBreaks },
    { data: conflicts },
    { data: snapshots },
  ] = await Promise.all([
    supabase.from("events").select("*").eq("id", eventId).single(),
    supabase.from("event_schedules").select("*").eq("event_id", eventId).single(),
    supabase.from("event_rules").select("*").eq("event_id", eventId).single(),
    supabase.from("event_tracks").select("id, name").eq("event_id", eventId),
    supabase.from("submissions").select("*").eq("event_id", eventId).neq("status", "Draft"),
    supabase.from("teams").select("id, name").eq("event_id", eventId),
    supabase
      .from("rubric_versions")
      .select("id, version_number, status")
      .eq("event_id", eventId)
      .order("version_number", { ascending: false }),
    supabase
      .from("evaluations")
      .select("*")
      .eq("event_id", eventId)
      .eq("status", "Submitted"),
    supabase.from("awards").select("*").eq("event_id", eventId),
    supabase.from("evaluation_exceptions").select("*").eq("event_id", eventId),
    supabase.from("tie_break_rounds").select("*").eq("event_id", eventId),
    supabase
      .from("judge_assignments")
      .select("id")
      .eq("event_id", eventId)
      .eq("conflict_state", "Declared"),
    supabase
      .from("publication_snapshots")
      .select("id, version_number, status, published_at, correction_reason, unpublished_at")
      .eq("event_id", eventId)
      .order("version_number", { ascending: false }),
  ]);

  const activeRubricId = rubrics?.[0]?.id;
  const rubricIds = (rubrics ?? []).map((r) => r.id);
  const evalIds = (evaluations ?? []).map((e) => e.id);
  const tbRoundIds = (tieBreaks ?? [])
    .filter((t) => t.status === "completed")
    .map((t) => t.id);

  const [{ data: criteriaRows }, { data: scoreRows }, { data: tbScoreRows }] =
    await Promise.all([
      rubricIds.length
        ? supabase
            .from("rubric_criteria")
            .select("*")
            .in("rubric_version_id", rubricIds)
            .order("position", { ascending: true })
        : Promise.resolve({ data: [] }),
      evalIds.length
        ? supabase.from("evaluation_scores").select("*").in("evaluation_id", evalIds)
        : Promise.resolve({ data: [] }),
      tbRoundIds.length
        ? supabase.from("tie_break_scores").select("*").in("round_id", tbRoundIds)
        : Promise.resolve({ data: [] }),
    ]);

  const activeCriteria: RubricCriterion[] = (criteriaRows ?? [])
    .filter((c) => c.rubric_version_id === activeRubricId)
    .map((c) => ({
      id: c.id,
      eventId,
      order: c.position,
      name: c.name,
      description: c.description,
      weight: Number(c.weight),
      maxScore: c.max_score,
      requiredComment: c.required_comment,
    }));

  const mappedSubs: Submission[] = (submissions ?? []).map((s) => ({
    id: s.id,
    docketId: s.docket_id,
    eventId: s.event_id,
    teamId: s.team_id,
    title: s.title,
    tagline: s.tagline,
    trackId: s.track_id ?? "",
    problem: s.problem,
    targetUsers: s.target_users,
    solution: s.solution,
    valueProposition: s.value_proposition,
    differentiator: s.differentiator,
    features: s.features,
    techStack: s.tech_stack,
    githubUrl: s.github_url,
    liveDemoUrl: s.live_demo_url,
    videoUrl: s.video_url,
    files: [],
    preExistingWorkDisclosure: s.pre_existing_work_disclosure,
    aiToolsDisclosure: s.ai_tools_disclosure,
    status: s.status,
    submittedAt: s.submitted_at ?? undefined,
    updatedAt: s.updated_at,
  }));

  const mappedEvals: Evaluation[] = (evaluations ?? []).map((ev) => {
    const scoresByCriterion: Record<string, number> = {};
    const commentsByCriterion: Record<string, string> = {};
    for (const sc of (scoreRows ?? []).filter((r) => r.evaluation_id === ev.id)) {
      scoresByCriterion[sc.criterion_id] = Number(sc.score);
      commentsByCriterion[sc.criterion_id] = sc.comment;
    }
    return {
      id: ev.id,
      assignmentId: ev.assignment_id,
      eventId: ev.event_id,
      judgeId: ev.judge_id,
      submissionId: ev.submission_id,
      scoresByCriterion,
      commentsByCriterion,
      overallSummary: ev.overall_summary ?? undefined,
      status: ev.status,
      submittedAt: ev.submitted_at ?? undefined,
      updatedAt: ev.updated_at,
    };
  });

  // Compute completed tie-break averages (kept strictly separate from original evaluations)
  const tbAverages: Record<string, number> = {};
  const tbGrouped = new Map<string, number[]>();
  for (const row of tbScoreRows ?? []) {
    tbGrouped.set(row.submission_id, [
      ...(tbGrouped.get(row.submission_id) ?? []),
      Number(row.score),
    ]);
  }
  for (const [subId, vals] of tbGrouped.entries()) {
    tbAverages[subId] = vals.reduce((a, b) => a + b, 0) / vals.length;
  }

  const requiredJudges = rules?.judges_required_per_project ?? 3;
  const ranked = rankEventResults(
    mappedSubs,
    activeCriteria,
    mappedEvals,
    (awards ?? []).map((a) => ({
      id: a.id,
      eventId: a.event_id,
      submissionId: a.submission_id,
      label: a.label,
    })),
    requiredJudges,
    undefined,
    undefined,
    tbAverages
  );

  const incompleteSubmissionIds = mappedSubs
    .filter(
      (s) =>
        !calculateProjectScore(s.id, activeCriteria, mappedEvals, requiredJudges)
          .isComplete
    )
    .map((s) => s.id);

  const announcementTimeReached = schedule
    ? isAnnouncementTimeReached({
        registrationOpensAt: schedule.registration_opens_at,
        registrationClosesAt: schedule.registration_closes_at,
        teamFormationClosesAt: schedule.team_formation_closes_at,
        eventStartsAt: schedule.event_starts_at,
        eventEndsAt: schedule.event_ends_at,
        submissionOpensAt: schedule.submission_opens_at,
        submissionClosesAt: schedule.submission_closes_at,
        judgingStartsAt: schedule.judging_starts_at,
        judgingClosesAt: schedule.judging_closes_at,
        resultsAnnouncementAt: schedule.results_announcement_at,
      })
    : false;

  const readiness = evaluatePublicationReadiness({
    rubricTotalWeight: calculateRubricTotalWeight(activeCriteria),
    announcementTimeReached,
    incompleteSubmissionIds,
    exceptionSubmissionIds: (exceptions ?? []).map((ex) => ex.submission_id),
    openTieBreakRoundsCount: (tieBreaks ?? []).filter((t) => t.status === "open")
      .length,
    unresolvedBlockingConflictsCount: (conflicts ?? []).length,
  });

  const teamMap = new Map((teams ?? []).map((t) => [t.id, t.name]));
  const trackMap = new Map((tracks ?? []).map((t) => [t.id, t.name]));

  const rows = ranked.map((r) => {
    const sub = mappedSubs.find((s) => s.id === r.submissionId)!;
    const scoreSummary = calculateProjectScore(sub.id, activeCriteria, mappedEvals, requiredJudges);
    return {
      rank: r.rank,
      submissionId: r.submissionId,
      docketId: sub.docketId,
      title: sub.title,
      tagline: sub.tagline,
      teamName: teamMap.get(sub.teamId) ?? "Team",
      trackId: sub.trackId,
      trackName: trackMap.get(sub.trackId) ?? "",
      finalScore: r.finalScore,
      exactScore: r.exactScore,
      criterionAverages: r.criterionAverages,
      awards: r.awards,
      isTied: r.isTied,
      evaluationCount: scoreSummary.evaluationCount,
      requiredJudges,
      isComplete: scoreSummary.isComplete,
      githubUrl: rules?.public_show_links ? sub.githubUrl : null,
      liveDemoUrl: rules?.public_show_links ? sub.liveDemoUrl : null,
    };
  });

  return {
    event,
    rules,
    criteria: activeCriteria,
    ranked: rows,
    readiness,
    exceptions: exceptions ?? [],
    tieBreaks: tieBreaks ?? [],
    snapshots: snapshots ?? [],
    announcementAt: schedule?.results_announcement_at ?? null,
  };
}
