import type { VerdictState, VerdictEvent, Submission, Evaluation, RubricCriterion, Team } from "@/types/verdict";
import { INITIAL_VERDICT_STATE } from "@/mocks/seed";

export const STORAGE_KEY = "verdict_platform_state_v1";

/**
 * Frontend-only service boundary.
 * Replace these functions with Supabase / REST calls when connecting the backend.
 * Zero presentational components read or write localStorage directly.
 */
export function loadPersistedState(): VerdictState {
  if (typeof window === "undefined") {
    return INITIAL_VERDICT_STATE;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_VERDICT_STATE;
    const parsed = JSON.parse(raw) as Partial<VerdictState>;
    if (!parsed || !Array.isArray(parsed.events) || parsed.events.length === 0) {
      return INITIAL_VERDICT_STATE;
    }
    return {
      ...INITIAL_VERDICT_STATE,
      ...parsed,
    };
  } catch {
    return INITIAL_VERDICT_STATE;
  }
}

export function persistState(state: VerdictState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
}

export function resetPersistedState(): VerdictState {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  return INITIAL_VERDICT_STATE;
}

export function getEventBySlug(state: VerdictState, slug: string): VerdictEvent | undefined {
  return state.events.find((e) => e.slug === slug);
}

export function getEvent(state: VerdictState, eventId: string | null): VerdictEvent | undefined {
  if (!eventId) return undefined;
  return state.events.find((e) => e.id === eventId);
}

export function getMyTeam(state: VerdictState, eventId: string, userId: string): Team | undefined {
  return state.teams.find(
    (t) => t.eventId === eventId && t.members.some((m) => m.userId === userId)
  );
}

export function getTeamSubmission(state: VerdictState, eventId: string, teamId: string): Submission | undefined {
  return state.submissions.find((s) => s.eventId === eventId && s.teamId === teamId);
}

export function getAssignedProjects(state: VerdictState, eventId: string, judgeId: string) {
  return state.assignments
    .filter((a) => a.eventId === eventId && a.judgeId === judgeId && a.conflictState !== "Declared")
    .map((assignment) => {
      const submission = state.submissions.find((s) => s.id === assignment.submissionId);
      const team = submission ? state.teams.find((t) => t.id === submission.teamId) : undefined;
      const evaluation = state.evaluations.find(
        (e) => e.assignmentId === assignment.id && e.judgeId === judgeId
      );
      return { assignment, submission, team, evaluation };
    })
    .filter((row): row is typeof row & { submission: Submission } => Boolean(row.submission));
}

export function getEventRubric(state: VerdictState, eventId: string): RubricCriterion[] {
  return state.rubric
    .filter((r) => r.eventId === eventId)
    .sort((a, b) => a.order - b.order);
}

/**
 * Independent Evaluation Gate:
 * Returns peer evaluations ONLY when reveal is enabled for the event (or caller is organizer).
 */
export function getVisibleEvaluationsForInsights(
  state: VerdictState,
  eventId: string,
  submissionId: string,
  viewerRole: "judge" | "organizer"
): Evaluation[] {
  const evt = getEvent(state, eventId);
  if (!evt) return [];
  if (viewerRole === "judge" && !evt.rules.revealEnabled) {
    return [];
  }
  return state.evaluations.filter(
    (e) => e.eventId === eventId && e.submissionId === submissionId && e.status === "Submitted"
  );
}

export function getOrganizerResultsData(state: VerdictState, eventId: string) {
  return {
    event: getEvent(state, eventId),
    rubric: getEventRubric(state, eventId),
    submissions: state.submissions.filter((s) => s.eventId === eventId),
    evaluations: state.evaluations.filter((e) => e.eventId === eventId),
    assignments: state.assignments.filter((a) => a.eventId === eventId),
    awards: state.awards.filter((a) => a.eventId === eventId),
    tieDecisions: state.tieDecisions.filter((t) => t.eventId === eventId),
  };
}
