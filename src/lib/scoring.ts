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
  spreadLabel: "No scores yet" | "Single evaluation" | "Tightly aligned" | "Moderate spread" | "Wide range of views";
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
 * Exact VERDICT weighted score formula (Specification p. 12):
 * Final score = sum of (criterion average / maximum criterion score * criterion weight)
 * Round displayed final result to 1 decimal place; retain full precision for ranking.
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
  const criterionBreakdowns: CriterionBreakdown[] = sortedRubric.map((criterion) => {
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
    const weighted = criterion.maxScore > 0 ? (avg / criterion.maxScore) * criterion.weight : 0;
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
  });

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
  return rubric.reduce((sum, item) => sum + Number(item.weight || 0), 0);
}

export function rankEventResults(
  submissions: Submission[],
  rubric: RubricCriterion[],
  evaluations: Evaluation[],
  awards: AwardAssignment[],
  requiredJudgesCount: number,
  tieBreakCriterionNames: string[] = [],
  publishedAt?: string
): PublishedResult[] {
  const scoredSubmissions = submissions.filter(
    (s) => s.status === "Submitted" || s.status === "Locked" || s.status === "Reopened"
  );

  const summaries = scoredSubmissions.map((sub) => ({
    sub,
    summary: calculateProjectScore(sub.id, rubric, evaluations, requiredJudgesCount),
  }));

  // Resolve tie-break criteria by exact precision score first, then configured tie-break order
  const sorted = [...summaries].sort((a, b) => {
    const diff = b.summary.exactScore - a.summary.exactScore;
    if (Math.abs(diff) > 1e-6) return diff;

    for (const criterionName of tieBreakCriterionNames) {
      const ca = a.summary.criterionBreakdowns.find(
        (c) => c.name.toLowerCase() === criterionName.toLowerCase()
      );
      const cb = b.summary.criterionBreakdowns.find(
        (c) => c.name.toLowerCase() === criterionName.toLowerCase()
      );
      const cDiff = (cb?.average ?? 0) - (ca?.average ?? 0);
      if (Math.abs(cDiff) > 1e-6) return cDiff;
    }

    return a.sub.title.localeCompare(b.sub.title);
  });

  // Detect exact score ties (based on unrounded precision within epsilon)
  const results: PublishedResult[] = [];
  let currentRank = 1;

  for (let i = 0; i < sorted.length; i++) {
    const item = sorted[i];
    const prev = i > 0 ? sorted[i - 1] : null;
    const next = i < sorted.length - 1 ? sorted[i + 1] : null;

    const tiedWithPrev =
      prev !== null && Math.abs(prev.summary.exactScore - item.summary.exactScore) <= 1e-6;
    const tiedWithNext =
      next !== null && Math.abs(next.summary.exactScore - item.summary.exactScore) <= 1e-6;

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
    });
  }

  return results;
}

export function formatScore(value: number | null, decimals = 1): string {
  if (value === null || Number.isNaN(value)) return "—";
  return value.toFixed(decimals);
}

export function formatAverage(value: number | null): string {
  if (value === null || Number.isNaN(value)) return "—";
  // Match canonical PDF formatting e.g. 7.33 for 22/3, 8.0 or 8 for whole numbers
  return Number.isInteger(value) ? `${value}.0` : value.toFixed(2).replace(/0$/, "");
}
