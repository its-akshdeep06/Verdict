import { describe, expect, it } from "vitest";
import {
  calculateProjectScore,
  evaluatePublicationReadiness,
  rankEventResults,
} from "@/lib/scoring";
import { getJudgingWindowState, isSubmissionOpen } from "@/lib/schedule";
import type { Evaluation, RubricCriterion, Submission } from "@/types/verdict";

const rubric: RubricCriterion[] = [
  { id: "impact", eventId: "event", order: 1, name: "Impact", description: "", weight: 60, maxScore: 10, requiredComment: false },
  { id: "execution", eventId: "event", order: 2, name: "Execution", description: "", weight: 40, maxScore: 10, requiredComment: false },
];

function submission(id: string, title: string): Submission {
  return {
    id, docketId: id, eventId: "event", teamId: `team-${id}`, title, tagline: "",
    trackId: "track", problem: "", targetUsers: "", solution: "", valueProposition: "",
    differentiator: "", features: [], techStack: [], githubUrl: "", liveDemoUrl: "", videoUrl: "",
    files: [], preExistingWorkDisclosure: "", aiToolsDisclosure: "", status: "Submitted", updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

function evaluation(id: string, submissionId: string, impact: number, execution: number): Evaluation {
  return {
    id, assignmentId: `assignment-${id}`, eventId: "event", judgeId: `judge-${id}`, submissionId,
    scoresByCriterion: { impact, execution }, commentsByCriterion: {}, status: "Submitted",
    submittedAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

describe("scoring and publication rules", () => {
  it("uses only submitted evaluations and preserves full precision before display rounding", () => {
    const result = calculateProjectScore("one", rubric, [
      evaluation("a", "one", 9, 8),
      { ...evaluation("draft", "one", 1, 1), status: "Draft" },
    ], 2);

    expect(result.exactScore).toBe(86);
    expect(result.roundedScore).toBe(86);
    expect(result.evaluationCount).toBe(1);
    expect(result.isComplete).toBe(false);
  });

  it("does not invent criterion tie-breaks; a dedicated tie-break score can order an exact tie", () => {
    const first = submission("one", "Alpha");
    const second = submission("two", "Beta");
    const evaluations = [evaluation("a", "one", 8, 8), evaluation("b", "two", 8, 8)];

    const shared = rankEventResults([first, second], rubric, evaluations, [], 1);
    expect(shared.map((row) => row.rank)).toEqual([1, 1]);
    expect(shared.every((row) => row.isTied)).toBe(true);

    const resolved = rankEventResults([first, second], rubric, evaluations, [], 1, undefined, undefined, { one: 7, two: 9 });
    expect(resolved.map((row) => [row.submissionId, row.rank])).toEqual([["two", 1], ["one", 2]]);
  });

  it("blocks publication for each server-side readiness gate", () => {
    const readiness = evaluatePublicationReadiness({
      rubricTotalWeight: 95,
      announcementTimeReached: false,
      incompleteSubmissionIds: ["one"],
      exceptionSubmissionIds: [],
      openTieBreakRoundsCount: 1,
      unresolvedBlockingConflictsCount: 1,
    });

    expect(readiness.ready).toBe(false);
    expect(readiness.blockers).toHaveLength(5);
  });
});

describe("schedule windows", () => {
  const schedule = {
    registrationOpensAt: "2026-01-01T00:00:00.000Z", registrationClosesAt: "2026-01-02T00:00:00.000Z",
    teamFormationClosesAt: "2026-01-03T00:00:00.000Z", eventStartsAt: "2026-01-04T00:00:00.000Z",
    eventEndsAt: "2026-01-05T00:00:00.000Z", submissionOpensAt: "2026-01-04T00:00:00.000Z",
    submissionClosesAt: "2026-01-05T00:00:00.000Z", judgingStartsAt: "2026-01-06T00:00:00.000Z",
    judgingClosesAt: "2026-01-07T00:00:00.000Z", resultsAnnouncementAt: "2026-01-08T00:00:00.000Z",
  };

  it("allows a reopened submission only until its specific deadline", () => {
    expect(isSubmissionOpen(schedule, new Date("2026-01-09T00:00:00.000Z"), "2026-01-10T00:00:00.000Z")).toBe(true);
    expect(isSubmissionOpen(schedule, new Date("2026-01-11T00:00:00.000Z"), "2026-01-10T00:00:00.000Z")).toBe(false);
  });

  it("permits an authorized assignment extension without moving the event-wide deadline", () => {
    expect(getJudgingWindowState(schedule, new Date("2026-01-08T00:00:00.000Z"), "2026-01-09T00:00:00.000Z")).toBe("open");
    expect(getJudgingWindowState(schedule, new Date("2026-01-10T00:00:00.000Z"), "2026-01-09T00:00:00.000Z")).toBe("closed");
  });
});
