"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  Eye,
  Scale,
  Trophy,
} from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import {
  Button,
  ButtonLink,
  Card,
  Input,
  StatusBadge,
  Textarea,
} from "@/components/ui/Primitives";
import { ConfirmDialog, Modal } from "@/components/ui/Overlays";
import { NoEventSelected } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { getOrganizerResultsData } from "@/services/verdictService";
import {
  calculateProjectScore,
  calculateRubricTotalWeight,
  formatAverage,
  rankEventResults,
} from "@/lib/scoring";
import { useToast } from "@/components/ui/Toast";
import { formatDateTime } from "@/lib/formatters";

export default function OrganizerResultsPage() {
  const { pushToast } = useToast();
  const {
    state,
    selectedEvent,
    recordTieDecision,
    setAwardForSubmission,
    publishEventResults,
  } = useVerdict();

  const [previewOpen, setPreviewOpen] = useState(false);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [tieModalOpen, setTieModalOpen] = useState(false);
  const [tieResolution, setTieResolution] = useState("");
  const [awardInputs, setAwardInputs] = useState<Record<string, string>>({});

  const data = useMemo(
    () => (selectedEvent ? getOrganizerResultsData(state, selectedEvent.id) : null),
    [state, selectedEvent]
  );

  if (!selectedEvent || !data) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Results & Publishing" breadcrumb="Command Hall">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  const ranked = rankEventResults(
    data.submissions,
    data.rubric,
    data.evaluations,
    data.awards,
    selectedEvent.rules.judgesRequiredPerProject,
    selectedEvent.rules.tieBreakOrder,
    selectedEvent.publishedAt
  );

  const rubricWeightTotal = calculateRubricTotalWeight(data.rubric);
  const weightOk = Math.abs(rubricWeightTotal - 100) < 0.01;
  const tiedRows = ranked.filter((r) => r.isTied);
  const hasTies = tiedRows.length > 0;
  const tieResolved = !hasTies || data.tieDecisions.length > 0;

  const evalCompleteCount = ranked.filter((r) => {
    const summary = calculateProjectScore(
      r.submissionId,
      data.rubric,
      data.evaluations,
      selectedEvent.rules.judgesRequiredPerProject
    );
    return summary.isComplete;
  }).length;
  const allComplete = ranked.length > 0 && evalCompleteCount === ranked.length;
  const isPublished = selectedEvent.status === "Published";

  const checklist = [
    {
      label: `All rubric weights equal 100% (currently ${rubricWeightTotal}%)`,
      ok: weightOk,
    },
    {
      label: `Evaluations complete (${evalCompleteCount} of ${ranked.length} dossiers meet ${selectedEvent.rules.judgesRequiredPerProject}-judge target)`,
      ok: allComplete,
    },
    {
      label: hasTies
        ? tieResolved
          ? "Exact score tie reviewed and panel decision recorded"
          : `Exact tie detected (${tiedRows.length} projects) — record panel decision`
        : "No unresolved exact score ties",
      ok: tieResolved,
    },
  ];

  const handlePublish = () => {
    const res = publishEventResults(selectedEvent.id);
    setPublishConfirmOpen(false);
    if (res.ok) {
      pushToast(
        "Leaderboard published",
        `Public results are now live at /events/${selectedEvent.slug}/results`,
        "success"
      );
    }
  };

  return (
    <WorkspaceShell
      requiredRole="organizer"
      pageTitle="Results & Publishing"
      breadcrumb={`Command Hall · ${selectedEvent.name}`}
    >
      <PageTransition className="space-y-6">
        {/* Published Receipt Banner OR Readiness Banner */}
        {isPublished ? (
          <Card className="p-6 border-t-[3px] border-t-pine flex flex-col md:flex-row md:items-center justify-between gap-4 bg-pine-soft/45">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <StatusBadge status="Published" />
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-pine font-semibold">
                  Hall of Champions Live
                </span>
              </div>
              <h2 className="font-editorial text-2xl font-semibold text-ink">
                Approved results are publicly accessible
              </h2>
              <p className="font-mono text-xs text-umber">
                URL: /events/{selectedEvent.slug}/results · Published{" "}
                {formatDateTime(selectedEvent.publishedAt, selectedEvent.timezone)}
                {selectedEvent.publishedBy ? ` by ${selectedEvent.publishedBy}` : ""}
              </p>
            </div>
            <ButtonLink href={`/events/${selectedEvent.slug}/results`}>
              View Public Leaderboard
              <ExternalLink className="h-3.5 w-3.5" />
            </ButtonLink>
          </Card>
        ) : (
          <Card className="p-6 border-t-[3px] border-t-vermilion space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-vermilion font-semibold">
                  Publication Readiness Checklist
                </p>
                <h2 className="font-editorial text-2xl font-semibold text-ink">
                  Approve final standings before releasing to the public
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => setPreviewOpen(true)}>
                  <Eye className="h-3.5 w-3.5" />
                  Preview Public Results
                </Button>
                {hasTies && (
                  <Button variant="secondary" onClick={() => setTieModalOpen(true)}>
                    <Scale className="h-3.5 w-3.5 text-vermilion" />
                    Record Tie Decision
                  </Button>
                )}
                <Button
                  variant="accent"
                  disabled={!weightOk}
                  onClick={() => setPublishConfirmOpen(true)}
                >
                  <Trophy className="h-4 w-4" />
                  Confirm Publish
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-stone">
              {checklist.map((item) => (
                <div key={item.label} className="flex items-start gap-2.5 text-xs">
                  {item.ok ? (
                    <CheckCircle2 className="h-4 w-4 text-pine shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="h-4 w-4 text-brass shrink-0 mt-0.5" />
                  )}
                  <span className={item.ok ? "text-ink" : "text-umber"}>{item.label}</span>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Ranked Weighted Score Table */}
        <div className="overflow-x-auto border border-stone bg-ivory rounded-lg">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-stone bg-paper-soft">
                <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash">Rank</th>
                <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash">Project &amp; Team</th>
                <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash">Evals</th>
                {data.rubric.slice(0, 4).map((crit) => (
                  <th
                    key={crit.id}
                    className="px-3 py-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ash text-right"
                  >
                    {crit.name.split(" ")[0]} ({crit.weight}%)
                  </th>
                ))}
                <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash text-right">
                  Final Score
                </th>
                <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash">
                  Award Label
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone/75">
              {ranked.map((row) => {
                const sub = data.submissions.find((s) => s.id === row.submissionId);
                const team = sub ? state.teams.find((t) => t.id === sub.teamId) : undefined;
                const summary = calculateProjectScore(
                  row.submissionId,
                  data.rubric,
                  data.evaluations,
                  selectedEvent.rules.judgesRequiredPerProject
                );
                const currentAward = row.awards[0] ?? "";

                return (
                  <tr key={row.submissionId} className="hover:bg-paper-soft/50">
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-ink font-tabular">
                          #{row.rank}
                        </span>
                        {row.isTied && <StatusBadge status="Tie" />}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-editorial text-lg font-semibold text-ink leading-tight">
                        {sub?.title}
                      </p>
                      <p className="text-xs text-umber">{team?.name}</p>
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge
                        status={`${summary.evaluationCount}/${selectedEvent.rules.judgesRequiredPerProject} ${
                          summary.isComplete ? "complete" : "pending"
                        }`}
                      />
                    </td>
                    {data.rubric.slice(0, 4).map((crit) => (
                      <td
                        key={crit.id}
                        className="px-3 py-4 text-right font-mono text-xs text-umber font-tabular"
                      >
                        {formatAverage(row.criterionAverages[crit.id] ?? null)}
                      </td>
                    ))}
                    <td className="px-4 py-4 text-right">
                      <span className="font-editorial text-2xl font-semibold text-ink font-tabular">
                        {row.finalScore.toFixed(1)}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={awardInputs[row.submissionId] ?? currentAward}
                          onChange={(e) =>
                            setAwardInputs((prev) => ({
                              ...prev,
                              [row.submissionId]: e.target.value,
                            }))
                          }
                          placeholder="e.g. Grand Prize"
                          className="w-32 bg-ivory border border-stone-strong rounded-lg px-2 py-1 text-xs"
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            const val = awardInputs[row.submissionId] ?? currentAward;
                            setAwardForSubmission(selectedEvent.id, row.submissionId, val);
                            pushToast("Award saved", val || "Award cleared", "success");
                          }}
                        >
                          Save
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Recorded Tie Decisions */}
        {data.tieDecisions.length > 0 && (
          <Card className="p-5 space-y-3 bg-paper-soft">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-vermilion font-semibold">
              Recorded Panel Tie Decisions
            </p>
            {data.tieDecisions.map((td) => (
              <div key={td.id} className="text-xs space-y-1">
                <p className="text-ink leading-relaxed">{td.resolution}</p>
                <p className="font-mono text-[10px] text-ash">
                  Recorded by {td.decidedBy} · {formatDateTime(td.decidedAt, selectedEvent.timezone)}
                </p>
              </div>
            ))}
          </Card>
        )}

        {/* Tie-Break Rule Explanation */}
        <p className="text-xs text-ash leading-relaxed">
          Configured tie-break order:{" "}
          <strong className="text-ink">{selectedEvent.rules.tieBreakOrder.join(" → ")}</strong>.
          Final scores display to 1 decimal place; exact precision is retained for ranking.
          VERDICT never alters judge scores to break a tie.
        </p>

        {/* Preview Public Results Modal */}
        <Modal
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          title="Public Leaderboard Preview"
          description="Exact fields that will appear on /events/[eventSlug]/results after publication."
          size="lg"
        >
          <div className="divide-y divide-stone border border-stone bg-ivory rounded-lg">
            {ranked.map((row) => {
              const sub = data.submissions.find((s) => s.id === row.submissionId);
              const team = sub ? state.teams.find((t) => t.id === sub.teamId) : undefined;
              return (
                <div key={row.submissionId} className="px-4 py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-semibold text-ash w-6">#{row.rank}</span>
                    <div>
                      <p className="text-sm font-semibold text-ink">{sub?.title}</p>
                      <p className="text-xs text-umber">{team?.name}</p>
                    </div>
                  </div>
                  <span className="font-editorial text-xl font-semibold text-ink font-tabular">
                    {row.finalScore.toFixed(1)}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-ash mt-4">
            Private judge notes, drafts, emails, and organizer discussion notes are excluded.
          </p>
        </Modal>

        {/* Record Tie Decision Modal */}
        <Modal
          open={tieModalOpen}
          onClose={() => setTieModalOpen(false)}
          title="Record Panel Tie-Break Decision"
          description="Scores are never altered. Record the panel's tie-break confirmation using the pre-configured rule order."
          size="sm"
        >
          <div className="space-y-4">
            <Input
              label="Tie-Break Rule Order"
              value={selectedEvent.rules.tieBreakOrder.join(" → ")}
              disabled
            />
            <Textarea
              label="Decision Summary"
              placeholder="e.g. Tie at 82.5 resolved per configured rule: Technical execution average (9.0 vs 8.0) places Harborline Transit ahead."
              value={tieResolution}
              onChange={(e) => setTieResolution(e.target.value)}
              required
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-stone">
              <Button variant="secondary" onClick={() => setTieModalOpen(false)}>
                Cancel
              </Button>
              <Button
                disabled={!tieResolution.trim()}
                onClick={() => {
                  recordTieDecision(
                    selectedEvent.id,
                    tiedRows.map((r) => r.submissionId),
                    tieResolution
                  );
                  setTieResolution("");
                  setTieModalOpen(false);
                  pushToast("Tie decision recorded", "Logged to audit history.", "success");
                }}
              >
                Save Decision
              </Button>
            </div>
          </div>
        </Modal>

        {/* Confirm Publish Dialog */}
        <ConfirmDialog
          open={publishConfirmOpen}
          onClose={() => setPublishConfirmOpen(false)}
          onConfirm={handlePublish}
          title="Publish final leaderboard?"
          description={`Approving will switch /events/${selectedEvent.slug}/results from unpublished to publicly visible. Corrections after publication require a recorded audit reason.`}
          confirmLabel="Approve & Publish Results"
          tone="accent"
        />
      </PageTransition>
    </WorkspaceShell>
  );
}
