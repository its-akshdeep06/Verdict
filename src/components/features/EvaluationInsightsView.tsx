"use client";

import React, { useMemo, useState } from "react";
import type {
  InsightNote,
  JudgeProfile,
  RubricCriterion,
  Submission,
  Team,
  Evaluation,
} from "@/types/verdict";
import { calculateProjectScore, formatAverage } from "@/lib/scoring";
import { Button, Card, StatusBadge, Textarea } from "@/components/ui/Primitives";
import { EmptyState } from "@/components/ui/DataDisplay";
import { MessageSquare, GitCompareArrows } from "lucide-react";
import { formatDateTime } from "@/lib/formatters";

/** Neutral palette per judge index — NEVER red=wrong / green=right! */
const JUDGE_COLORS = [
  { bg: "bg-ink", ring: "border-ink", text: "text-ink", labelBg: "bg-bone" },
  { bg: "bg-brass", ring: "border-brass", text: "text-brass", labelBg: "bg-brass-soft" },
  { bg: "bg-verdigris", ring: "border-verdigris", text: "text-verdigris", labelBg: "bg-verdigris-soft" },
  { bg: "bg-umber", ring: "border-umber", text: "text-umber", labelBg: "bg-paper-soft" },
];

export function EvaluationInsightsView({
  submission,
  team,
  rubric,
  evaluations,
  judges,
  requiredJudgesCount,
  viewerRole,
  notes = [],
  onAddNote,
  onAuthorizeRevision,
  selectedCriterionId,
}: {
  submission: Submission;
  team?: Team;
  rubric: RubricCriterion[];
  evaluations: Evaluation[];
  judges: JudgeProfile[];
  requiredJudgesCount: number;
  viewerRole: "judge" | "organizer";
  notes?: InsightNote[];
  onAddNote?: (note: string) => void;
  onAuthorizeRevision?: (evaluationId: string, reason: string) => void;
  selectedCriterionId?: string;
}) {
  const [noteDraft, setNoteDraft] = useState("");
  const [revisionEvalId, setRevisionEvalId] = useState<string | null>(null);
  const [revisionReason, setRevisionReason] = useState("");

  const summary = useMemo(
    () => calculateProjectScore(submission.id, rubric, evaluations, requiredJudgesCount),
    [submission.id, rubric, evaluations, requiredJudgesCount]
  );

  const visibleBreakdowns = useMemo(() => {
    if (!selectedCriterionId || selectedCriterionId === "all") {
      return summary.criterionBreakdowns;
    }
    return summary.criterionBreakdowns.filter((c) => c.criterionId === selectedCriterionId);
  }, [summary.criterionBreakdowns, selectedCriterionId]);

  const judgeMap = useMemo(() => {
    const map = new Map<string, { profile?: JudgeProfile; index: number; alias: string }>();
    const submittedEvals = evaluations.filter(
      (e) => e.submissionId === submission.id && e.status === "Submitted"
    );
    submittedEvals.forEach((ev, idx) => {
      const profile = judges.find((j) => j.id === ev.judgeId);
      const letter = String.fromCharCode(65 + idx);
      map.set(ev.judgeId, { profile, index: idx, alias: `Judge ${letter}` });
    });
    return map;
  }, [evaluations, submission.id, judges]);

  if (summary.evaluationCount === 0) {
    return (
      <EmptyState
        icon={GitCompareArrows}
        title="No submitted evaluations yet"
        description="Individual perspectives and criterion comparisons appear here once judges submit evaluations for this closed dossier."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Project Header */}
      <Card className="p-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                {submission.docketId}
              </span>
              <span className="text-stone-strong">·</span>
              <span className="text-xs font-medium text-umber">
                {team?.name ?? "Unknown team"}
              </span>
              <StatusBadge
                status={`${summary.evaluationCount} of ${requiredJudgesCount} evaluated`}
              />
            </div>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-ink tracking-[-0.02em]">
              {submission.title}
            </h2>
            <p className="text-sm text-umber max-w-2xl leading-relaxed">
              {submission.tagline}
            </p>
          </div>
          <div className="border border-stone bg-paper-soft px-5 py-3.5 rounded-lg text-left md:text-right shrink-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
              Weighted Total
            </p>
            <p className="font-editorial text-3xl font-semibold text-ink font-tabular leading-none mt-1.5">
              {summary.roundedScore.toFixed(1)}
              <span className="text-base text-ash font-normal ml-1">/ 100</span>
            </p>
          </div>
        </div>

        {/* Neutral Transparency Principle Bar */}
        <div className="mt-5 pt-4 border-t border-stone flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-umber leading-relaxed max-w-3xl">
            <strong className="font-semibold text-ink">Evaluation Insights principle:</strong>{" "}
            Every score reflects an independent perspective. A spread between scores is not an
            error—no judge is flagged, altered, or pushed toward consensus.
          </p>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {Array.from(judgeMap.entries()).map(([jId, info]) => {
              const color = JUDGE_COLORS[info.index % JUDGE_COLORS.length];
              return (
                <span key={jId} className="inline-flex items-center gap-1.5 text-xs text-ink">
                  <span className={`h-2.5 w-2.5 rounded-full ${color.bg}`} />
                  <span className="font-medium">
                    {viewerRole === "organizer"
                      ? info.profile?.name ?? info.alias
                      : info.alias}
                  </span>
                </span>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Criterion-by-Criterion Neutral Comparison */}
      <div className="space-y-4">
        {visibleBreakdowns.map((cb) => (
          <Card key={cb.criterionId} className="overflow-hidden">
            <div className="px-6 py-4 bg-paper-soft border-b border-stone flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="font-editorial text-xl font-semibold text-ink">
                    {cb.name}
                  </h3>
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-umber border border-stone bg-ivory px-2 py-0.5 rounded-lg">
                    Weight {cb.weight}%
                  </span>
                  <StatusBadge status={cb.spreadLabel} />
                </div>
                <p className="text-xs text-ash">
                  Weighted contribution:{" "}
                  <span className="font-mono text-ink font-tabular">
                    {cb.weightedContribution !== null
                      ? `${cb.weightedContribution.toFixed(1)} / ${cb.weight}`
                      : "—"}
                  </span>
                </p>
              </div>
              <div className="flex items-baseline gap-2 shrink-0">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash">
                  Mean
                </span>
                <span className="font-editorial text-2xl font-semibold text-ink font-tabular">
                  {formatAverage(cb.average)}
                </span>
                <span className="font-mono text-xs text-ash">/ {cb.maxScore}</span>
              </div>
            </div>

            {/* Score Distribution Axis (0 to maxScore) */}
            <div className="px-6 py-5 border-b border-stone/70 bg-ivory">
              <div className="flex items-center justify-between font-mono text-[10px] text-ash mb-2">
                <span>0</span>
                <span>Score Distribution ({cb.min ?? 0} – {cb.max ?? cb.maxScore})</span>
                <span>{cb.maxScore}</span>
              </div>
              <div className="relative h-8 flex items-center">
                <div className="absolute inset-x-0 h-[2px] bg-stone" />
                {/* Ticks */}
                {Array.from({ length: cb.maxScore + 1 }).map((_, idx) => (
                  <span
                    key={idx}
                    style={{ left: `${(idx / cb.maxScore) * 100}%` }}
                    className="absolute h-2 w-[1px] bg-stone-strong -translate-x-1/2"
                  />
                ))}
                {/* Range connector (neutral bone highlight) */}
                {cb.min !== null && cb.max !== null && cb.max > cb.min && (
                  <div
                    style={{
                      left: `${(cb.min / cb.maxScore) * 100}%`,
                      width: `${((cb.max - cb.min) / cb.maxScore) * 100}%`,
                    }}
                    className="absolute h-2 bg-bone border border-stone-strong rounded-full"
                  />
                )}
                {/* Average hairline marker */}
                {cb.average !== null && (
                  <div
                    style={{ left: `${(cb.average / cb.maxScore) * 100}%` }}
                    title={`Average: ${formatAverage(cb.average)}`}
                    className="absolute top-0 bottom-0 w-[2px] bg-vermilion -translate-x-1/2"
                  />
                )}
                {/* Individual judge dots */}
                {cb.individualScores.map((entry, idx) => {
                  const info = judgeMap.get(entry.judgeId);
                  const color = JUDGE_COLORS[(info?.index ?? idx) % JUDGE_COLORS.length];
                  // Slight vertical offset when judges give the exact same score so both dots remain visible
                  const sameScoreIndex = cb.individualScores
                    .slice(0, idx)
                    .filter((prev) => prev.score === entry.score).length;
                  const yOffset = sameScoreIndex === 0 ? 0 : sameScoreIndex % 2 === 1 ? -7 : 7;

                  return (
                    <div
                      key={`${entry.judgeId}-${idx}`}
                      style={{
                        left: `${(entry.score / cb.maxScore) * 100}%`,
                        transform: `translate(-50%, ${yOffset}px)`,
                      }}
                      title={`${viewerRole === "organizer" ? info?.profile?.name ?? info?.alias : info?.alias}: ${entry.score}/${cb.maxScore}`}
                      className={`absolute h-4 w-4 rounded-full border-2 border-ivory shadow-sm ${color.bg}`}
                    />
                  );
                })}
              </div>
              <p className="font-mono text-[10px] text-ash mt-1">
                Vertical vermilion tick marks the unweighted criterion average ({formatAverage(cb.average)}/{cb.maxScore}).
              </p>
            </div>

            {/* Individual Score & Reasoning Table */}
            <div className="divide-y divide-stone/70">
              {cb.individualScores.map((entry, idx) => {
                const info = judgeMap.get(entry.judgeId);
                const color = JUDGE_COLORS[(info?.index ?? idx) % JUDGE_COLORS.length];
                const evalRecord = evaluations.find(
                  (e) => e.submissionId === submission.id && e.judgeId === entry.judgeId
                );

                return (
                  <div
                    key={entry.judgeId}
                    className="px-6 py-4 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-start"
                  >
                    <div className="md:col-span-3 flex items-center gap-2.5">
                      <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${color.bg}`} />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">
                          {viewerRole === "organizer"
                            ? info?.profile?.name ?? info?.alias
                            : info?.alias}
                        </p>
                        {viewerRole === "organizer" && info?.profile?.title && (
                          <p className="text-[11px] text-ash truncate">{info.profile.title}</p>
                        )}
                      </div>
                    </div>
                    <div className="md:col-span-2">
                      <span className="font-editorial text-xl font-semibold text-ink font-tabular">
                        {entry.score}
                      </span>
                      <span className="font-mono text-xs text-ash ml-1">/ {cb.maxScore}</span>
                    </div>
                    <div className="md:col-span-7 space-y-2">
                      <p className="text-sm text-ink/90 leading-relaxed">
                        {entry.comment || (
                          <span className="text-ash italic">No written comment recorded.</span>
                        )}
                      </p>
                      {viewerRole === "organizer" && onAuthorizeRevision && evalRecord && (
                        <div className="pt-1">
                          {revisionEvalId === evalRecord.id ? (
                            <div className="flex flex-col sm:flex-row gap-2 mt-1">
                              <input
                                type="text"
                                value={revisionReason}
                                onChange={(e) => setRevisionReason(e.target.value)}
                                placeholder="Recorded reason for revision request…"
                                className="flex-1 text-xs bg-ivory border border-stone-strong rounded-lg px-2.5 py-1.5"
                              />
                              <div className="flex gap-1.5">
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    if (!revisionReason.trim()) return;
                                    onAuthorizeRevision(evalRecord.id, revisionReason.trim());
                                    setRevisionEvalId(null);
                                    setRevisionReason("");
                                  }}
                                >
                                  Authorize
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setRevisionEvalId(null);
                                    setRevisionReason("");
                                  }}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setRevisionEvalId(evalRecord.id)}
                              className="font-mono text-[10px] uppercase tracking-[0.1em] text-ash hover:text-vermilion transition-colors cursor-pointer"
                            >
                              Authorize Revision (Recorded)
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Summary Row */}
              <div className="px-6 py-3.5 bg-paper-soft grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-center">
                <div className="md:col-span-3 font-mono text-[11px] uppercase tracking-[0.12em] font-semibold text-ink">
                  Criterion Average
                </div>
                <div className="md:col-span-2 font-mono text-sm font-semibold text-ink font-tabular">
                  {formatAverage(cb.average)} / {cb.maxScore}
                </div>
                <div className="md:col-span-7 text-xs text-umber">
                  Calculated arithmetically across all submitted opinions. VERDICT does not
                  decide which perspective is correct.
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Organizer Optional Discussion Note */}
      {viewerRole === "organizer" && onAddNote && (
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-vermilion" />
            <h3 className="font-editorial text-lg font-semibold text-ink">
              Organizer Panel Discussion Notes
            </h3>
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ash">
              Private · Optional
            </span>
          </div>
          <p className="text-xs text-umber leading-relaxed">
            Record factual context from panel deliberations without altering any judge&apos;s
            submitted score. These notes never appear on public leaderboards.
          </p>

          <div className="space-y-3">
            {notes.map((n) => (
              <div
                key={n.id}
                className="border border-stone bg-paper-soft px-4 py-3 rounded-lg"
              >
                <p className="text-sm text-ink leading-relaxed">{n.note}</p>
                <p className="font-mono text-[10px] text-ash uppercase tracking-[0.1em] mt-2">
                  {n.authorName} · {formatDateTime(n.createdAt)}
                </p>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!noteDraft.trim()) return;
              onAddNote(noteDraft.trim());
              setNoteDraft("");
            }}
            className="space-y-3 pt-2 border-t border-stone"
          >
            <Textarea
              label="Add Discussion Note"
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Document context discussed by the judging panel…"
              className="min-h-[84px]"
            />
            <Button type="submit" size="sm" disabled={!noteDraft.trim()}>
              Save Note
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
