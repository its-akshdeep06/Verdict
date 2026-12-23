"use client";

import { useEffect, useMemo, useState } from "react";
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
import { Button, ButtonLink, Card, StatusBadge, Textarea } from "@/components/ui/Primitives";
import { ConfirmDialog, Modal } from "@/components/ui/Overlays";
import { EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { organizerApi } from "@/services/verdictService";
import { formatAverage } from "@/lib/scoring";
import { formatDateTime } from "@/lib/formatters";
import { useToast } from "@/components/ui/Toast";

type RankedRow = {
  rank: number;
  submissionId: string;
  docketId: string;
  title: string;
  tagline: string;
  teamName: string;
  trackId: string;
  trackName: string;
  finalScore: number;
  exactScore: number;
  criterionAverages: Record<string, number>;
  awards: string[];
  isTied: boolean;
  githubUrl: string | null;
  liveDemoUrl: string | null;
  evaluationCount: number;
  requiredJudges: number;
  isComplete: boolean;
};

type ResultsPreview = {
  event: { id: string; slug: string; name: string; status: string; reveal_at: string | null };
  rules: {
    judges_required_per_project: number;
    public_show_criterion_averages: boolean;
    public_show_approved_feedback: boolean;
    public_show_links: boolean;
  } | null;
  criteria: Array<{ id: string; name: string; weight: number; maxScore: number }>;
  ranked: RankedRow[];
  readiness: { ready: boolean; blockers: string[] };
  exceptions: Array<{ id: string; submission_id: string; reason: string; approved_by: string; created_at: string }>;
  tieBreaks: Array<{ id: string; status: string; reason: string | null; outcome_summary: string | null; initiated_at: string; completed_at: string | null }>;
  snapshots: Array<{ id: string; version_number: number; status: string; published_at: string | null; correction_reason: string | null; unpublished_at: string | null }>;
  announcementAt: string | null;
};

type JudgeOption = {
  id: string;
  name: string;
  email: string;
  title: string | null;
  organization: string | null;
  expertise: string[];
  roleStatus: string;
  assignedCount: number;
  completedCount: number;
  pendingCount: number;
  conflicts: Array<{ assignmentId: string; submissionId: string; reason: string | null }>;
};

type TieBreakRound = {
  id: string;
  status: string;
  reason: string | null;
  outcome_summary: string | null;
  initiated_at: string;
  completed_at: string | null;
  entries: Array<{ id: string; submission_id: string }>;
  assignments: Array<{ id: string; judge_id: string; status: string }>;
  scores: Array<{ id: string; submission_id: string; judge_id: string; score: number; comment: string; submitted_at: string }>;
};

type TieGroup = { rank: number; rows: RankedRow[] };

export default function OrganizerResultsPage() {
  const { pushToast } = useToast();
  const { hydrated, selectedEvent } = useVerdict();
  const slug = selectedEvent?.slug ?? null;

  const [preview, setPreview] = useState<ResultsPreview | null>(null);
  const [judges, setJudges] = useState<JudgeOption[]>([]);
  const [tieBreakRounds, setTieBreakRounds] = useState<TieBreakRound[]>([]);
  const [loadedSlug, setLoadedSlug] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [blindReviewSealed, setBlindReviewSealed] = useState(false);
  const [saving, setSaving] = useState(false);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [tieModalOpen, setTieModalOpen] = useState(false);
  const [selectedTieGroup, setSelectedTieGroup] = useState("");
  const [selectedJudgeIds, setSelectedJudgeIds] = useState<string[]>([]);
  const [tieReason, setTieReason] = useState("");
  const [roundOutcomeInputs, setRoundOutcomeInputs] = useState<Record<string, string>>({});
  const [awardInputs, setAwardInputs] = useState<Record<string, string>>({});
  const [exceptionSubmissionId, setExceptionSubmissionId] = useState<string | null>(null);
  const [exceptionReason, setExceptionReason] = useState("");
  const [correctionModalOpen, setCorrectionModalOpen] = useState(false);
  const [correctionReason, setCorrectionReason] = useState("");

  const loading = Boolean(slug && loadedSlug !== slug);

  useEffect(() => {
    // Clear event-scoped results and modal state before loading another event.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreview(null);
    setJudges([]);
    setTieBreakRounds([]);
    setLoadError(null);
    setBlindReviewSealed(false);
    setSaving(false);
    setPreviewOpen(false);
    setPublishConfirmOpen(false);
    setTieModalOpen(false);
    setSelectedTieGroup("");
    setSelectedJudgeIds([]);
    setTieReason("");
    setRoundOutcomeInputs({});
    setAwardInputs({});
    setExceptionSubmissionId(null);
    setExceptionReason("");
    setCorrectionModalOpen(false);
    setCorrectionReason("");
  }, [slug]);

  useEffect(() => {
    if (!slug || !hydrated) return;
    let active = true;

    (async () => {
      const result = await organizerApi.resultsPreview(slug);
      if (!active) return;

      if (!result.ok) {
        setPreview(null);
        setJudges([]);
        setTieBreakRounds([]);
        setBlindReviewSealed(result.error.code === "BLIND_REVIEW_ACTIVE");
        setLoadError(result.error.code === "BLIND_REVIEW_ACTIVE" ? null : result.error.message);
        setLoadedSlug(slug);
        return;
      }

      setPreview(result.data as unknown as ResultsPreview);
      setBlindReviewSealed(false);
      setLoadError(null);

      const [judgeResult, tieResult] = await Promise.all([
        organizerApi.judges(slug),
        organizerApi.tieBreaks(slug),
      ]);
      if (!active) return;

      setJudges(
        judgeResult.ok
          ? (judgeResult.data.judges as unknown as JudgeOption[])
          : []
      );
      setTieBreakRounds(
        tieResult.ok
          ? (tieResult.data.rounds as unknown as TieBreakRound[])
          : []
      );
      setLoadedSlug(slug);
    })().catch((error: unknown) => {
      if (!active) return;
      setPreview(null);
      setLoadError(error instanceof Error ? error.message : "Unable to load publication readiness.");
      setBlindReviewSealed(false);
      setLoadedSlug(slug);
    });

    return () => {
      active = false;
    };
  }, [slug, hydrated, reloadKey]);

  const refresh = () => {
    setLoadedSlug(null);
    setReloadKey((value) => value + 1);
  };

  const tieGroups = useMemo<TieGroup[]>(() => {
    if (!preview) return [];
    const groups = new Map<number, RankedRow[]>();
    for (const row of preview.ranked) {
      if (!row.isTied) continue;
      groups.set(row.rank, [...(groups.get(row.rank) ?? []), row]);
    }
    return Array.from(groups, ([rank, rows]) => ({ rank, rows }))
      .filter((group) => group.rows.length > 1)
      .filter((group) => {
        const ids = group.rows.map((row) => row.submissionId).sort();
        return !tieBreakRounds.some((round) => {
          if (round.status !== "open" && round.status !== "completed") return false;
          const priorIds = round.entries.map((entry) => entry.submission_id).sort();
          return priorIds.length === ids.length && priorIds.every((id, index) => id === ids[index]);
        });
      });
  }, [preview, tieBreakRounds]);

  const selectedGroup = tieGroups.find((group) => String(group.rank) === selectedTieGroup) ?? null;
  const selectedSubmissionIds = selectedGroup?.rows.map((row) => row.submissionId) ?? [];
  const eligibleJudges = judges.filter((judge) => {
    if (!selectedSubmissionIds.length) return false;
    if (judge.roleStatus && !["active", "approved"].includes(judge.roleStatus.toLowerCase())) return false;
    return !judge.conflicts.some((conflict) => selectedSubmissionIds.includes(conflict.submissionId));
  });

  if (!hydrated) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Results & Publishing" breadcrumb="Organizer Workspace">
        <div className="py-16 text-center text-sm text-ash">Loading Organizer Workspace…</div>
      </WorkspaceShell>
    );
  }

  if (!selectedEvent) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Results & Publishing" breadcrumb="Organizer Workspace">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  if (loading) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Results & Publishing" breadcrumb={"Organizer Workspace · " + selectedEvent.name}>
        <div className="py-16 text-center text-sm text-ash">Checking publication readiness with VERDICT…</div>
      </WorkspaceShell>
    );
  }

  if (blindReviewSealed) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Results & Publishing" breadcrumb={"Organizer Workspace · " + selectedEvent.name}>
        <PageTransition className="space-y-6">
          <Card className="p-8 sm:p-12 max-w-3xl border-t-[3px] border-t-brass space-y-4">
            <div className="flex items-center gap-2">
              <StatusBadge status="Blind review sealed" />
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash">Results workspace</span>
            </div>
            <h2 className="font-editorial text-3xl font-semibold text-ink">Standings remain concealed</h2>
            <p className="text-sm text-umber leading-relaxed">
              VERDICT will unlock the results preview and tie detection only after an organizer enables the official reveal and the configured judging deadline has closed. Operational progress remains available on the Organizer Workspace dashboard.
            </p>
            <ButtonLink href="/organizer/dashboard" variant="secondary">Return to Organizer Workspace</ButtonLink>
          </Card>
        </PageTransition>
      </WorkspaceShell>
    );
  }

  if (!preview) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Results & Publishing" breadcrumb={"Organizer Workspace · " + selectedEvent.name}>
        <EmptyState title="Publication data unavailable" description={loadError ?? "VERDICT could not load the results preview."} action={<Button variant="secondary" onClick={() => { setLoadedSlug(null); setReloadKey((value) => value + 1); }}>Retry</Button>} />
      </WorkspaceShell>
    );
  }

  const isPublished = preview.event.status === "Published";
  const latestPublishedSnapshot = preview.snapshots.find((snapshot) => snapshot.status === "published");
  const exceptionIds = new Set(preview.exceptions.map((item) => item.submission_id));

  const handleSaveAward = async (row: RankedRow) => {
    setSaving(true);
    const label = awardInputs[row.submissionId] ?? row.awards[0] ?? "";
    const result = await organizerApi.setAward(slug!, {
      submissionId: row.submissionId,
      label,
    });
    setSaving(false);
    if (!result.ok) {
      pushToast("Award not saved", result.error.message, "error");
      return;
    }
    pushToast("Award saved", label.trim() || "Award cleared", "success");
    refresh();
  };

  const handleRecordException = async () => {
    if (!slug || !exceptionSubmissionId || exceptionReason.trim().length < 5) return;
    setSaving(true);
    const result = await organizerApi.recordException(slug, {
      submissionId: exceptionSubmissionId,
      reason: exceptionReason.trim(),
    });
    setSaving(false);
    if (!result.ok) {
      pushToast("Exception not recorded", result.error.message, "error");
      return;
    }
    setExceptionSubmissionId(null);
    setExceptionReason("");
    pushToast("Evaluation exception recorded", "The reason is now part of the event audit trail.", "success");
    refresh();
  };

  const handleInitiateTieBreak = async () => {
    if (!slug || !selectedGroup || selectedJudgeIds.length === 0) return;
    setSaving(true);
    const result = await organizerApi.initiateTieBreak(slug, {
      submissionIds: selectedSubmissionIds,
      judgeIds: selectedJudgeIds,
      reason: tieReason.trim() || undefined,
    });
    setSaving(false);
    if (!result.ok) {
      pushToast("Tie-break not created", result.error.message, "error");
      return;
    }
    setTieModalOpen(false);
    setSelectedJudgeIds([]);
    setTieReason("");
    setSelectedTieGroup("");
    pushToast("Tie-break round created", "Assigned judges have been notified.", "success");
    refresh();
  };

  const handleCompleteTieBreak = async (round: TieBreakRound) => {
    const summary = (roundOutcomeInputs[round.id] ?? "").trim();
    if (!summary || !slug) return;
    setSaving(true);
    const result = await organizerApi.completeTieBreak(round.id, summary);
    setSaving(false);
    if (!result.ok) {
      pushToast("Tie-break not completed", result.error.message, "error");
      return;
    }
    setRoundOutcomeInputs((current) => ({ ...current, [round.id]: "" }));
    pushToast("Tie-break outcome recorded", "The separate tie-break result is now audited.", "success");
    refresh();
  };

  const handlePublish = async () => {
    if (!slug) return;
    setSaving(true);
    const result = await organizerApi.publishResults(slug, correctionReason || undefined);
    setSaving(false);
    setPublishConfirmOpen(false);
    if (!result.ok) {
      pushToast("Results not published", result.error.message, "error");
      refresh();
      return;
    }
    setCorrectionReason("");
    pushToast("Leaderboard published", "The immutable public results snapshot is now available.", "success");
    refresh();
  };

  const handleStartCorrection = async () => {
    if (!slug || correctionReason.trim().length < 5) return;
    setSaving(true);
    const result = await organizerApi.startResultCorrection(slug, correctionReason.trim());
    setSaving(false);
    if (!result.ok) {
      pushToast("Correction not started", result.error.message, "error");
      return;
    }
    setCorrectionModalOpen(false);
    pushToast("Results correction opened", "The previous publication remains in snapshot history.", "success");
    refresh();
  };

  const rankRows = preview.ranked;
  const totalProjects = rankRows.length;
  const completeProjects = rankRows.filter((row) => row.isComplete).length;
  const openTieBreakRounds = tieBreakRounds.filter((round) => round.status === "open");
  const completedTieBreakRounds = tieBreakRounds.filter((round) => round.status === "completed");

  return (
    <WorkspaceShell
      requiredRole="organizer"
      pageTitle="Results & Publishing"
      breadcrumb={"Organizer Workspace · " + selectedEvent.name}
    >
      <PageTransition className="space-y-6">
        {isPublished && latestPublishedSnapshot ? (
          <Card className="p-6 border-t-[3px] border-t-pine flex flex-col md:flex-row md:items-center justify-between gap-4 bg-pine-soft/45">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <StatusBadge status="Published" />
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-pine font-semibold">Published results</span>
              </div>
              <h2 className="font-editorial text-2xl font-semibold text-ink">Approved results are publicly accessible</h2>
              <p className="font-mono text-xs text-umber">
                Publication v{latestPublishedSnapshot.version_number}
                {latestPublishedSnapshot.published_at ? " · " + formatDateTime(latestPublishedSnapshot.published_at, selectedEvent.timezone) : ""}
              </p>
              {latestPublishedSnapshot.correction_reason && (
                <p className="text-xs text-ash">Correction reason: {latestPublishedSnapshot.correction_reason}</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <ButtonLink href={"/events/" + selectedEvent.slug + "/results"}>
                View Public Leaderboard <ExternalLink className="h-3.5 w-3.5" />
              </ButtonLink>
              <Button variant="secondary" onClick={() => setCorrectionModalOpen(true)}>Start audited correction</Button>
            </div>
          </Card>
        ) : (
          <Card className="p-6 border-t-[3px] border-t-vermilion space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-vermilion font-semibold">Publication Readiness</p>
                <h2 className="font-editorial text-2xl font-semibold text-ink">Verify every gate before releasing the leaderboard</h2>
                <p className="text-xs text-ash">
                  {totalProjects} finalized projects · {completeProjects} have met the required judge count
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => setPreviewOpen(true)}>
                  <Eye className="h-3.5 w-3.5" /> Preview public snapshot
                </Button>
                {tieGroups.length > 0 && (
                  <Button variant="secondary" onClick={() => { setSelectedTieGroup(String(tieGroups[0].rank)); setTieModalOpen(true); }}>
                    <Scale className="h-3.5 w-3.5" /> Initiate tie-break
                  </Button>
                )}
                <Button variant="accent" disabled={!preview.readiness.ready || saving} onClick={() => setPublishConfirmOpen(true)}>
                  <Trophy className="h-4 w-4" /> Confirm publish
                </Button>
              </div>
            </div>

            <div className="pt-3 border-t border-stone space-y-2">
              {preview.readiness.ready ? (
                <p className="flex items-center gap-2 text-sm text-pine"><CheckCircle2 className="h-4 w-4" /> All server-side publication gates are satisfied.</p>
              ) : (
                preview.readiness.blockers.map((blocker) => (
                  <p key={blocker} className="flex items-start gap-2 text-xs text-umber">
                    <Circle className="h-4 w-4 text-brass shrink-0 mt-0.5" /> {blocker}
                  </p>
                ))
              )}
              {preview.announcementAt && (
                <p className="text-[11px] text-ash">Scheduled results announcement: {formatDateTime(preview.announcementAt, selectedEvent.timezone)}</p>
              )}
            </div>
          </Card>
        )}

        {preview.exceptions.length > 0 && (
          <Card className="p-5 space-y-3">
            <h3 className="font-editorial text-xl font-semibold text-ink">Recorded evaluation exceptions</h3>
            {preview.exceptions.map((item) => {
              const row = preview.ranked.find((entry) => entry.submissionId === item.submission_id);
              return (
                <div key={item.id} className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 border-b border-stone last:border-0 pb-3 last:pb-0">
                  <div>
                    <p className="text-sm font-semibold text-ink">{row?.title ?? item.submission_id}</p>
                    <p className="text-xs text-umber">{item.reason}</p>
                  </div>
                  <span className="text-[10px] text-ash">{formatDateTime(item.created_at, selectedEvent.timezone)}</span>
                </div>
              );
            })}
          </Card>
        )}

        {tieBreakRounds.length > 0 && (
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-editorial text-xl font-semibold text-ink">Separate tie-break rounds</h3>
              <StatusBadge status={openTieBreakRounds.length ? "In progress" : "Recorded"} />
            </div>
            {tieBreakRounds.map((round) => {
              const expectedScores = round.entries.length * round.assignments.length;
              const submittedScores = round.scores.length;
              const completeScores = expectedScores > 0 && submittedScores >= expectedScores;
              return (
                <div key={round.id} className="border border-stone rounded-lg p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-ink">Tie-break round {round.id.slice(0, 8)}</p>
                      <p className="text-xs text-ash">{round.entries.length} tied projects · {round.assignments.length} assigned judges · {submittedScores}/{expectedScores} scores submitted</p>
                    </div>
                    <StatusBadge status={round.status === "completed" ? "Completed" : "Open"} />
                  </div>
                  {round.outcome_summary && <p className="text-sm text-umber">{round.outcome_summary}</p>}
                  {round.status === "open" && (
                    <div className="space-y-2 border-t border-stone pt-3">
                      <Textarea
                        label="Organizer outcome summary"
                        value={roundOutcomeInputs[round.id] ?? ""}
                        onChange={(event) => setRoundOutcomeInputs((current) => ({ ...current, [round.id]: event.target.value }))}
                        placeholder="Record the manual outcome and rationale. The system does not choose a winner."
                      />
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-[11px] text-ash">{completeScores ? "All assigned judges have submitted their separate scores." : "Completion unlocks after every assigned judge has scored every tied project."}</p>
                        <Button size="sm" disabled={!completeScores || !(roundOutcomeInputs[round.id] ?? "").trim() || saving} loading={saving} onClick={() => void handleCompleteTieBreak(round)}>
                          Record outcome
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            {completedTieBreakRounds.length > 0 && (
              <p className="text-[11px] text-ash">A completed tie-break that remains tied retains a shared rank; no further automatic round is created.</p>
            )}
          </Card>
        )}

        <div className="overflow-x-auto border border-stone bg-ivory rounded-lg">
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead>
              <tr className="border-b border-stone bg-paper-soft">
                <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash">Rank</th>
                <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash">Project &amp; Team</th>
                <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash">Evaluations</th>
                {preview.criteria.slice(0, 4).map((criterion) => (
                  <th key={criterion.id} className="px-3 py-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ash text-right">
                    {criterion.name.split(" ")[0]} ({criterion.weight}%)
                  </th>
                ))}
                <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash text-right">Final score</th>
                <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash">Award</th>
                <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash">Exception</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone/75">
              {preview.ranked.map((row) => {
                const currentAward = awardInputs[row.submissionId] ?? row.awards[0] ?? "";
                const hasException = exceptionIds.has(row.submissionId);
                return (
                  <tr key={row.submissionId} className="hover:bg-paper-soft/50">
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-ink">#{row.rank}</span>
                        {row.isTied && <StatusBadge status="Tie" />}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-editorial text-lg font-semibold text-ink">{row.title}</p>
                      <p className="text-xs text-umber">{row.teamName} · {row.trackName}</p>
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge status={row.evaluationCount + "/" + row.requiredJudges + (row.isComplete ? " complete" : " pending")} />
                    </td>
                    {preview.criteria.slice(0, 4).map((criterion) => (
                      <td key={criterion.id} className="px-3 py-4 text-right font-mono text-xs text-umber">
                        {formatAverage(row.criterionAverages[criterion.id] ?? null)}
                      </td>
                    ))}
                    <td className="px-4 py-4 text-right">
                      <span className="font-editorial text-2xl font-semibold text-ink">{row.finalScore.toFixed(1)}</span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          aria-label={"Award label for " + row.title}
                          value={currentAward}
                          onChange={(event) => setAwardInputs((current) => ({ ...current, [row.submissionId]: event.target.value }))}
                          placeholder="Award label"
                          disabled={isPublished || saving}
                          className="w-32 bg-ivory border border-stone-strong rounded-lg px-2 py-1 text-xs"
                        />
                        {!isPublished && (
                          <Button size="sm" variant="ghost" disabled={saving} onClick={() => void handleSaveAward(row)}>Save</Button>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      {hasException ? (
                        <StatusBadge status="Recorded" />
                      ) : !row.isComplete && !isPublished ? (
                        <Button size="sm" variant="secondary" onClick={() => { setExceptionSubmissionId(row.submissionId); setExceptionReason(""); }}>
                          Record
                        </Button>
                      ) : (
                        <span className="text-xs text-ash">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {preview.ranked.length === 0 && (
                <tr><td colSpan={preview.criteria.length + 6} className="px-4 py-10 text-center text-sm text-ash">No finalized submissions are ready for results preview.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {preview.rules?.public_show_links && preview.ranked.some((row) => row.githubUrl || row.liveDemoUrl) && (
          <p className="text-[11px] text-ash">Submitted repository and demo links will appear publicly only where allowed by event publication settings.</p>
        )}

        <Modal
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          title="Public leaderboard preview"
          description="This preview is derived from the server-computed results. Only fields permitted by event publication settings are included."
          size="lg"
        >
          <div className="divide-y divide-stone border border-stone bg-ivory rounded-lg">
            {preview.ranked.map((row) => (
              <div key={row.submissionId} className="px-4 py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-ink">#{row.rank} · {row.title}</p>
                  <p className="text-xs text-umber">{row.teamName} · {row.trackName}</p>
                </div>
                <div className="text-right">
                  <p className="font-editorial text-xl font-semibold text-ink">{row.finalScore.toFixed(1)}</p>
                  {row.isTied && <StatusBadge status="Shared rank" />}
                </div>
              </div>
            ))}
          </div>
          {preview.rules?.public_show_criterion_averages && (
            <p className="text-[11px] text-ash mt-3">Criterion averages are included in the public snapshot.</p>
          )}
          <p className="text-[11px] text-ash mt-1">Private drafts, judge comments, emails, and organizer discussion notes are excluded.</p>
        </Modal>

        <Modal
          open={tieModalOpen}
          onClose={() => setTieModalOpen(false)}
          title="Initiate a separate tie-break round"
          description="Select one unresolved exact-score tie group and active judges without a declared conflict on those projects."
          size="lg"
        >
          <div className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="tie-project-group" className="text-xs font-semibold text-ink">Tied project group</label>
              <select id="tie-project-group" aria-label="Tied project group" value={selectedTieGroup} onChange={(event) => { setSelectedTieGroup(event.target.value); setSelectedJudgeIds([]); }} className="w-full bg-ivory border border-stone-strong rounded-lg px-3 py-2 text-sm">
                {tieGroups.map((group) => (
                  <option key={group.rank} value={String(group.rank)}>
                    Rank #{group.rank}: {group.rows.map((row) => row.title).join(" · ")}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-ink">Eligible tie-break judges</p>
              {eligibleJudges.length === 0 ? (
                <p className="text-xs text-ash">No eligible judge is available for this tied group.</p>
              ) : eligibleJudges.map((judge) => (
                <label key={judge.id} className="flex items-center gap-3 border border-stone rounded-lg px-3 py-2 text-sm">
                  <input type="checkbox" checked={selectedJudgeIds.includes(judge.id)} onChange={(event) => setSelectedJudgeIds((current) => event.target.checked ? [...current, judge.id] : current.filter((id) => id !== judge.id))} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-ink">{judge.name}</span>
                    <span className="block text-[11px] text-ash">{judge.organization || judge.title || "Event judge"}</span>
                  </span>
                  <span className="text-[10px] text-ash">{judge.completedCount}/{judge.assignedCount} complete</span>
                </label>
              ))}
            </div>
            <Textarea label="Reason (optional)" value={tieReason} onChange={(event) => setTieReason(event.target.value)} placeholder="Explain why a separate tie-break round is required." />
            <div className="flex justify-end gap-2 border-t border-stone pt-3">
              <Button variant="secondary" onClick={() => setTieModalOpen(false)}>Cancel</Button>
              <Button disabled={!selectedGroup || selectedJudgeIds.length === 0 || saving} loading={saving} onClick={() => void handleInitiateTieBreak()}>
                Assign tie-break panel
              </Button>
            </div>
          </div>
        </Modal>

        <Modal
          open={exceptionSubmissionId !== null}
          onClose={() => setExceptionSubmissionId(null)}
          title="Record an evaluation exception"
          description="An exception records why this submission may proceed without the normal required evaluation count. The reason is audited."
          size="sm"
        >
          <div className="space-y-4">
            <Textarea label="Recorded reason" value={exceptionReason} onChange={(event) => setExceptionReason(event.target.value)} placeholder="Explain the exceptional circumstances. Minimum 5 characters." />
            <div className="flex justify-end gap-2 border-t border-stone pt-3">
              <Button variant="secondary" onClick={() => setExceptionSubmissionId(null)}>Cancel</Button>
              <Button disabled={exceptionReason.trim().length < 5 || saving} loading={saving} onClick={() => void handleRecordException()}>Record exception</Button>
            </div>
          </div>
        </Modal>

        <Modal
          open={correctionModalOpen}
          onClose={() => setCorrectionModalOpen(false)}
          title="Start an audited results correction"
          description="The current public snapshot is preserved in publication history. A correction requires a recorded reason and a new gated publication."
          size="sm"
        >
          <div className="space-y-4">
            <Textarea label="Correction reason" value={correctionReason} onChange={(event) => setCorrectionReason(event.target.value)} placeholder="Describe the reason for reopening results." />
            <div className="flex justify-end gap-2 border-t border-stone pt-3">
              <Button variant="secondary" onClick={() => setCorrectionModalOpen(false)}>Cancel</Button>
              <Button disabled={correctionReason.trim().length < 5 || saving} loading={saving} onClick={() => void handleStartCorrection()}>Start correction</Button>
            </div>
          </div>
        </Modal>

        <ConfirmDialog
          open={publishConfirmOpen}
          onClose={() => setPublishConfirmOpen(false)}
          onConfirm={() => void handlePublish()}
          title="Publish final leaderboard?"
          description="VERDICT will re-check the schedule, rubric, evaluation exceptions, unresolved conflicts, and open tie-break rounds on the server before creating an immutable publication snapshot."
          confirmLabel="Approve & publish results"
          tone="accent"
        />
      </PageTransition>
    </WorkspaceShell>
  );
}
