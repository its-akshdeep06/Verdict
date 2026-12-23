import type {
  Evaluation,
  PublishedResult,
  RubricCriterion,
  Submission,
  AwardAssignment,
} from "@/types/verdict";

export interface CriterionBreakdown {
  criterionId: string;
  name: string;
  weight: number;
  maxScore: number;
  individualScores: {
    judgeId: string;
    score: number;
    comment: string;
    submittedAt?: string;
  }[];
  average: number | null;
  min: number | null;
  max: number | null;
  weightedContribution: number | null;
  /** Neutral descriptor — never labels a judge as wrong, biased, or an outlier */
  spreadLabel:
    | "No scores yet"
    | "Single evaluation"
    | "Tightly aligned"
    | "Moderate spread"
    | "Wide range of views";
  spread: number;
}

export interface ProjectScoreSummary {
  submissionId: string;
  evaluationCount: number;
  criterionBreakdowns: CriterionBreakdown[];
  exactScore: number;
  roundedScore: number;
  isComplete: boolean;
}

export function getNeutralSpreadLabel(
  scores: number[],
  maxScore: number
): CriterionBreakdown["spreadLabel"] {
  if (scores.length === 0) return "No scores yet";
  if (scores.length === 1) return "Single evaluation";
  const spread = Math.max(...scores) - Math.min(...scores);
  const ratio = maxScore > 0 ? spread / maxScore : 0;
  if (ratio <= 0.15) return "Tightly aligned";
  if (ratio <= 0.35) return "Moderate spread";
  return "Wide range of views";
}

/**
 * Exact VERDICT weighted score formula:
 * Final score = sum of (criterion average / maximum criterion score * criterion weight)
 * Round displayed final result to 1 decimal place; retain full precision for ranking.
 * NEVER uses draft evaluations.
 */
export function calculateProjectScore(
  submissionId: string,
  rubric: RubricCriterion[],
  evaluations: Evaluation[],
  requiredJudgesCount: number
): ProjectScoreSummary {
  const validEvals = evaluations.filter(
    (e) => e.submissionId === submissionId && e.status === "Submitted"
  );

  const sortedRubric = [...rubric].sort((a, b) => a.order - b.order);

  let exactScore = 0;
  const criterionBreakdowns: CriterionBreakdown[] = sortedRubric.map(
    (criterion) => {
      const individualScores = validEvals
        .filter((e) => typeof e.scoresByCriterion[criterion.id] === "number")
        .map((e) => ({
          judgeId: e.judgeId,
          score: e.scoresByCriterion[criterion.id],
          comment: e.commentsByCriterion[criterion.id] ?? "",
          submittedAt: e.submittedAt,
        }));

      if (individualScores.length === 0) {
        return {
          criterionId: criterion.id,
          name: criterion.name,
          weight: criterion.weight,
          maxScore: criterion.maxScore,
          individualScores: [],
          average: null,
          min: null,
          max: null,
          weightedContribution: null,
          spreadLabel: "No scores yet",
          spread: 0,
        };
      }

      const values = individualScores.map((s) => s.score);
      const sum = values.reduce((acc, v) => acc + v, 0);
      const avg = sum / values.length;
      const min = Math.min(...values);
      const max = Math.max(...values);
      const weighted =
        criterion.maxScore > 0 ? (avg / criterion.maxScore) * criterion.weight : 0;
      exactScore += weighted;

      return {
        criterionId: criterion.id,
        name: criterion.name,
        weight: criterion.weight,
        maxScore: criterion.maxScore,
        individualScores,
        average: avg,
        min,
        max,
        weightedContribution: weighted,
        spreadLabel: getNeutralSpreadLabel(values, criterion.maxScore),
        spread: max - min,
      };
    }
  );

  return {
    submissionId,
    evaluationCount: validEvals.length,
    criterionBreakdowns,
    exactScore,
    roundedScore: Math.round(exactScore * 10) / 10,
    isComplete: validEvals.length >= requiredJudgesCount,
  };
}

export function calculateRubricTotalWeight(rubric: RubricCriterion[]): number {
  return (
    Math.round(
      rubric.reduce((sum, item) => sum + Number(item.weight || 0), 0) * 100
    ) / 100
  );
}

/**
 * Authoritative VERDICT ranking engine (Backend Specification v1.1):
 * - Retains FULL floating-point precision for ranking; rounds ONLY the displayed value.
 * - NEVER breaks ties automatically by criterion order!
 * - If a completed separate tie-break round provides dedicated tie-break averages,
 *   those scores order ONLY the tied teams within that exact-score group.
 * - If teams remain tied (no tie-break round, or tie-break average also tied),
 *   they RETAIN the shared rank (standard competition ranking: 1, 1, 3).
 */
export function rankEventResults(
  submissions: Submission[],
  rubric: RubricCriterion[],
  evaluations: Evaluation[],
  awards: AwardAssignment[],
  requiredJudgesCount: number,
  _unusedLegacyTieBreakOrder?: string[],
  publishedAt?: string,
  tieBreakAveragesBySubmission: Record<string, number> = {}
): PublishedResult[] {
  const scoredSubmissions = submissions.filter(
    (s) =>
      s.status === "Submitted" ||
      s.status === "Locked" ||
      s.status === "Reopened"
  );

  const EPS = 1e-6;

  const summaries = scoredSubmissions.map((sub) => ({
    sub,
    summary: calculateProjectScore(
      sub.id,
      rubric,
      evaluations,
      requiredJudgesCount
    ),
    tieBreakScore:
      typeof tieBreakAveragesBySubmission[sub.id] === "number"
        ? tieBreakAveragesBySubmission[sub.id]
        : null,
  }));

  const sorted = [...summaries].sort((a, b) => {
    const diff = b.summary.exactScore - a.summary.exactScore;
    if (Math.abs(diff) > EPS) return diff;

    // Only order tied teams if BOTH have a score from a completed separate tie-break round
    if (a.tieBreakScore !== null && b.tieBreakScore !== null) {
      const tbDiff = b.tieBreakScore - a.tieBreakScore;
      if (Math.abs(tbDiff) > EPS) return tbDiff;
    }

    // Deterministic display order only — rank stays shared!
    return a.sub.title.localeCompare(b.sub.title);
  });

  const isSameEffectiveStanding = (
    a: (typeof sorted)[number],
    b: (typeof sorted)[number]
  ) => {
    if (Math.abs(a.summary.exactScore - b.summary.exactScore) > EPS) {
      return false;
    }
    if (a.tieBreakScore !== null && b.tieBreakScore !== null) {
      return Math.abs(a.tieBreakScore - b.tieBreakScore) <= EPS;
    }
    return true;
  };

  const results: PublishedResult[] = [];
  let currentRank = 1;

  for (let i = 0; i < sorted.length; i++) {
    const item = sorted[i];
    const prev = i > 0 ? sorted[i - 1] : null;
    const next = i < sorted.length - 1 ? sorted[i + 1] : null;

    const tiedWithPrev = prev !== null && isSameEffectiveStanding(prev, item);
    const tiedWithNext = next !== null && isSameEffectiveStanding(item, next);

    if (!tiedWithPrev) {
      currentRank = i + 1;
    }

    const criterionAverages: Record<string, number> = {};
    for (const cb of item.summary.criterionBreakdowns) {
      if (cb.average !== null) {
        criterionAverages[cb.criterionId] = Math.round(cb.average * 100) / 100;
      }
    }

    const subAwards = awards
      .filter((aw) => aw.submissionId === item.sub.id)
      .map((aw) => aw.label);

    results.push({
      submissionId: item.sub.id,
      rank: currentRank,
      finalScore: item.summary.roundedScore,
      exactScore: item.summary.exactScore,
      criterionAverages,
      awards: subAwards,
      isTied: tiedWithPrev || tiedWithNext,
      publishedAt,
      ...(item.tieBreakScore !== null ? { tieBreakScore: item.tieBreakScore } : {}),
    } as PublishedResult);
  }

  return results;
}

export interface PublicationReadinessInput {
  rubricTotalWeight: number;
  announcementTimeReached: boolean;
  incompleteSubmissionIds: string[];
  exceptionSubmissionIds: string[];
  openTieBreakRoundsCount: number;
  unresolvedBlockingConflictsCount: number;
}

export interface PublicationReadinessResult {
  ready: boolean;
  blockers: string[];
}

export function evaluatePublicationReadiness(
  input: PublicationReadinessInput
): PublicationReadinessResult {
  const blockers: string[] = [];

  if (Math.abs(input.rubricTotalWeight - 100) > 0.01) {
    blockers.push(
      `Rubric weights must total exactly 100% (currently ${input.rubricTotalWeight}%).`
    );
  }

  if (!input.announcementTimeReached) {
    blockers.push(
      "Results cannot be published before the latest configured announcement date and time."
    );
  }

  if (input.openTieBreakRoundsCount > 0) {
    blockers.push(
      `Complete ${input.openTieBreakRoundsCount} open tie-break round(s) and record their outcome before publishing.`
    );
  }

  if (input.unresolvedBlockingConflictsCount > 0) {
    blockers.push(
      `Resolve ${input.unresolvedBlockingConflictsCount} blocking conflict declaration(s) before publishing.`
    );
  }

  const exceptionSet = new Set(input.exceptionSubmissionIds);
  const unexcusedIncomplete = input.incompleteSubmissionIds.filter(
    (id) => !exceptionSet.has(id)
  );
  if (unexcusedIncomplete.length > 0) {
    blockers.push(
      `${unexcusedIncomplete.length} submission(s) lack required evaluations without a recorded exception.`
    );
  }

  return {
    ready: blockers.length === 0,
    blockers,
  };
}

export function formatScore(value: number | null, decimals = 1): string {
  if (value === null || Number.isNaN(value)) return "—";
  return value.toFixed(decimals);
}

export function formatAverage(value: number | null): string {
  if (value === null || Number.isNaN(value)) return "—";
  return Number.isInteger(value) ? `${value}.0` : value.toFixed(2).replace(/0$/, "");
}
