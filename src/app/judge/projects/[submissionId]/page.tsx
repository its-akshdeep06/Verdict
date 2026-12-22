"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Lock,
  Save,
  ShieldCheck,
} from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import {
  Button,
  ButtonLink,
  Card,
  LinkField,
  ProgressBar,
  StatusBadge,
  Textarea,
} from "@/components/ui/Primitives";
import { ConfirmDialog, Modal } from "@/components/ui/Overlays";
import { AccessDenied, NoEventSelected } from "@/components/ui/DataDisplay";
import { FilePreview } from "@/components/ui/FileControls";
import { useVerdict } from "@/context/VerdictContext";
import { getEventRubric } from "@/services/verdictService";
import { useToast } from "@/components/ui/Toast";
import { cn, formatDateTime } from "@/lib/formatters";

export default function JudgeProjectEvaluationPage() {
  const params = useParams<{ submissionId: string }>();
  const router = useRouter();
  const { pushToast } = useToast();
  const {
    state,
    currentUser,
    selectedEvent,
    saveEvaluationDraft,
    submitEvaluation,
    declareConflict,
  } = useVerdict();

  const submissionId = params?.submissionId ?? "";

  const assignment = selectedEvent && currentUser
    ? state.assignments.find(
        (a) =>
          a.eventId === selectedEvent.id &&
          a.judgeId === currentUser.id &&
          a.submissionId === submissionId &&
          a.conflictState !== "Declared"
      )
    : undefined;

  const submission = state.submissions.find((s) => s.id === submissionId);
  const team = submission ? state.teams.find((t) => t.id === submission.teamId) : undefined;
  const rubric = selectedEvent ? getEventRubric(state, selectedEvent.id) : [];
  const existingEval = assignment
    ? state.evaluations.find((e) => e.assignmentId === assignment.id)
    : undefined;

  const [scores, setScores] = useState<Record<string, number>>(
    existingEval?.scoresByCriterion ?? {}
  );
  const [comments, setComments] = useState<Record<string, string>>(
    existingEval?.commentsByCriterion ?? {}
  );
  const [overallSummary, setOverallSummary] = useState(
    existingEval?.overallSummary ?? ""
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [conflictReason, setConflictReason] = useState("");
  const [mobileTab, setMobileTab] = useState<"project" | "rubric">("project");

  useEffect(() => {
    setScores(existingEval?.scoresByCriterion ?? {});
    setComments(existingEval?.commentsByCriterion ?? {});
    setOverallSummary(existingEval?.overallSummary ?? "");
  }, [existingEval?.id, submissionId]);

  if (!selectedEvent || !currentUser) {
    return (
      <WorkspaceShell requiredRole="judge" pageTitle="Project Evaluation" breadcrumb="Review Chamber">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  // Strict Access Guard — unassigned judges cannot view projects even by direct URL
  if (!assignment || !submission) {
    return (
      <WorkspaceShell requiredRole="judge" pageTitle="Project Evaluation" breadcrumb="Review Chamber">
        <AccessDenied
          title="Project Not Assigned to Your Chamber"
          description="Judges can only inspect and evaluate dossiers explicitly assigned to them. If you believe this is an error or need a reassignment, contact the event organizer."
          backHref="/judge/projects"
          backLabel="Return to Assigned Projects"
        />
      </WorkspaceShell>
    );
  }

  const track = selectedEvent.tracks.find((t) => t.id === submission.trackId);
  const isSubmitted = existingEval?.status === "Submitted";

  const completedCriteria = rubric.filter((c) => {
    const hasScore = typeof scores[c.id] === "number";
    const hasComment = !c.requiredComment || Boolean(comments[c.id]?.trim());
    return hasScore && hasComment;
  }).length;
  const isReadyToSubmit = rubric.length > 0 && completedCriteria === rubric.length;

  const handleSaveDraft = () => {
    const res = saveEvaluationDraft(assignment.id, scores, comments, overallSummary);
    if (res.ok) {
      pushToast("Draft saved", "Your in-progress scores remain strictly private.", "success");
    } else {
      pushToast("Could not save draft", res.error, "error");
    }
  };

  const handleConfirmSubmit = () => {
    const res = submitEvaluation(assignment.id, scores, comments, overallSummary);
    setConfirmOpen(false);
    if (!res.ok) {
      pushToast("Submission failed", res.error, "error");
      return;
    }
    pushToast(
      "Evaluation locked",
      `Your independent scores for ${submission.title} are recorded.`,
      "success"
    );
  };

  const handleDeclareConflict = (e: React.FormEvent) => {
    e.preventDefault();
    if (!conflictReason.trim()) return;
    const res = declareConflict(currentUser.id, submission.id, conflictReason.trim());
    setConflictOpen(false);
    if (res.ok) {
      pushToast(
        "Conflict declared",
        "Organizer notified to remove this assignment and assign another judge.",
        "info"
      );
      router.push("/judge/projects");
    }
  };

  return (
    <WorkspaceShell
      requiredRole="judge"
      pageTitle={submission.title}
      breadcrumb={`Review Chamber · ${submission.docketId}`}
    >
      <PageTransition className="space-y-5">
        {/* Top Utility Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/judge/projects"
              className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ash hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Assigned Projects
            </Link>
            <span className="text-stone-strong">·</span>
            <StatusBadge status={isSubmitted ? "Submitted" : existingEval?.status ?? "Not Started"} />
          </div>

          {!isSubmitted && (
            <button
              type="button"
              onClick={() => setConflictOpen(true)}
              className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-vermilion hover:underline cursor-pointer self-start sm:self-auto"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Declare Conflict of Interest
            </button>
          )}
        </div>

        {/* Mobile Section Switcher */}
        <div className="lg:hidden grid grid-cols-2 border border-stone bg-ivory rounded-lg divide-x divide-stone sticky top-[68px] z-30">
          <button
            type="button"
            onClick={() => setMobileTab("project")}
            className={cn(
              "py-2.5 text-xs font-semibold cursor-pointer",
              mobileTab === "project" ? "bg-ink text-paper" : "text-umber"
            )}
          >
            Project Dossier
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("rubric")}
            className={cn(
              "py-2.5 text-xs font-semibold cursor-pointer",
              mobileTab === "rubric" ? "bg-ink text-paper" : "text-umber"
            )}
          >
            Rubric ({completedCriteria}/{rubric.length})
          </button>
        </div>

        {/* Two-Column Split Review Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT PANEL: Project Dossier */}
          <div className={cn("lg:col-span-6 space-y-5", mobileTab === "rubric" && "hidden lg:block")}>
            <Card className="p-6 sm:p-7 space-y-6">
              <div className="space-y-2 pb-5 border-b border-stone">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-vermilion font-semibold">
                  {submission.docketId} · {track?.name} · {team?.name}
                </p>
                <h2 className="font-editorial text-3xl font-semibold text-ink tracking-[-0.02em]">
                  {submission.title}
                </h2>
                <p className="text-sm text-umber leading-relaxed">{submission.tagline}</p>
              </div>

              <div className="space-y-5 text-sm">
                <div>
                  <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-1.5">
                    Problem Statement
                  </h3>
                  <p className="text-ink leading-relaxed whitespace-pre-line">{submission.problem}</p>
                </div>
                <div>
                  <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-1.5">
                    Target Users
                  </h3>
                  <p className="text-ink leading-relaxed">{submission.targetUsers}</p>
                </div>
                <div>
                  <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-1.5">
                    Proposed Solution
                  </h3>
                  <p className="text-ink leading-relaxed whitespace-pre-line">{submission.solution}</p>
                </div>
                <div>
                  <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-1.5">
                    Differentiator
                  </h3>
                  <p className="text-ink leading-relaxed">{submission.differentiator}</p>
                </div>
                <div>
                  <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-2">
                    Key Features
                  </h3>
                  <ul className="list-disc list-inside space-y-1 text-ink">
                    {submission.features.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-2">
                    Technology Stack
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {submission.techStack.map((tech) => (
                      <span
                        key={tech}
                        className="font-mono text-[11px] bg-bone text-ink px-2 py-0.5 rounded-lg"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-5 border-t border-stone space-y-3">
                <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                  Submitted Links &amp; Documents
                </h3>
                <div className="space-y-2.5">
                  <LinkField label="Repository URL" url={submission.githubUrl} />
                  <LinkField label="Live Demo URL" url={submission.liveDemoUrl} />
                  {submission.videoUrl && <LinkField label="Demo Video" url={submission.videoUrl} />}
                </div>
                <FilePreview
                  files={submission.files}
                  onDownload={(file) =>
                    pushToast("Document preview", `${file.name} opened in mock viewer.`, "info")
                  }
                />
              </div>

              <div className="pt-5 border-t border-stone grid grid-cols-1 gap-3 text-xs">
                <div className="bg-paper-soft border border-stone p-3.5 rounded-lg">
                  <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-ash mb-1">
                    Pre-Existing Work Disclosure
                  </p>
                  <p className="text-ink leading-relaxed">{submission.preExistingWorkDisclosure}</p>
                </div>
                <div className="bg-paper-soft border border-stone p-3.5 rounded-lg">
                  <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-ash mb-1">
                    AI Tools Disclosure
                  </p>
                  <p className="text-ink leading-relaxed">{submission.aiToolsDisclosure}</p>
                </div>
              </div>
            </Card>
          </div>

          {/* RIGHT PANEL: Independent Scoring Rubric */}
          <div className={cn("lg:col-span-6 space-y-5 lg:sticky lg:top-[88px]", mobileTab === "project" && "hidden lg:block")}>
            {/* Blindness Banner */}
            <div className="border border-stone bg-paper-soft px-4 py-3 rounded-lg flex items-center justify-between gap-3 text-xs">
              <span className="flex items-center gap-2 text-umber">
                <ShieldCheck className="h-4 w-4 text-ink shrink-0" />
                Independent session: peer evaluations are concealed.
              </span>
              <span className="font-mono text-[11px] font-semibold text-ink font-tabular shrink-0">
                {completedCriteria}/{rubric.length} ready
              </span>
            </div>

            {isSubmitted && existingEval ? (
              /* Receipt State */
              <Card className="p-6 sm:p-8 space-y-6 border-t-[3px] border-t-pine">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-pine font-semibold">
                      <Lock className="h-3.5 w-3.5" />
                      Evaluation Locked
                    </span>
                    <h3 className="font-editorial text-2xl font-semibold text-ink">
                      Submission Receipt
                    </h3>
                  </div>
                  <StatusBadge status="Submitted" />
                </div>

                <p className="text-xs text-umber leading-relaxed">
                  Recorded on{" "}
                  <strong className="font-mono text-ink">
                    {formatDateTime(existingEval.submittedAt, selectedEvent.timezone)}
                  </strong>
                  . Scores cannot be modified unless the organizer explicitly authorizes a revision.
                </p>

                <div className="divide-y divide-stone border border-stone bg-paper-soft rounded-lg">
                  {rubric.map((crit) => (
                    <div key={crit.id} className="p-4 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-ink">
                          {crit.name}{" "}
                          <span className="font-mono text-[10px] text-ash font-normal">
                            ({crit.weight}%)
                          </span>
                        </span>
                        <span className="font-editorial text-xl font-semibold text-ink font-tabular">
                          {existingEval.scoresByCriterion[crit.id] ?? "—"} / {crit.maxScore}
                        </span>
                      </div>
                      <p className="text-xs text-umber leading-relaxed">
                        {existingEval.commentsByCriterion[crit.id]}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-3">
                  <ButtonLink href="/judge/projects">Back to Queue</ButtonLink>
                  {selectedEvent.rules.revealEnabled && (
                    <ButtonLink href="/judge/insights" variant="secondary">
                      View Evaluation Insights
                    </ButtonLink>
                  )}
                </div>
              </Card>
            ) : (
              /* Active Scoring Form */
              <div className="space-y-4">
                <Card className="p-4">
                  <ProgressBar
                    value={completedCriteria}
                    max={Math.max(1, rubric.length)}
                    tone={isReadyToSubmit ? "pine" : "ink"}
                    label={`Scoring completeness: ${completedCriteria} of ${rubric.length} criteria`}
                    showPercent
                  />
                </Card>

                {rubric.map((criterion, idx) => {
                  const selectedScore = scores[criterion.id];
                  const commentVal = comments[criterion.id] ?? "";
                  const complete =
                    typeof selectedScore === "number" &&
                    (!criterion.requiredComment || Boolean(commentVal.trim()));

                  return (
                    <Card key={criterion.id} className="p-5 sm:p-6 space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] text-ash">
                              0{idx + 1}
                            </span>
                            <h3 className="font-editorial text-xl font-semibold text-ink">
                              {criterion.name}
                            </h3>
                            <span className="font-mono text-[10px] uppercase tracking-[0.08em] bg-bone px-2 py-0.5 text-umber rounded-lg">
                              {criterion.weight}%
                            </span>
                          </div>
                          <p className="text-xs text-umber leading-relaxed">
                            {criterion.description}
                          </p>
                        </div>
                        {complete && (
                          <CheckCircle2 className="h-4.5 w-4.5 text-pine shrink-0 mt-1" />
                        )}
                      </div>

                      {/* Score Selector Grid */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-mono uppercase tracking-[0.1em] text-ash">
                            Select Score (1–{criterion.maxScore})
                          </span>
                          <span className="font-mono font-semibold text-ink font-tabular">
                            {selectedScore ? `${selectedScore} / ${criterion.maxScore}` : "Not scored"}
                          </span>
                        </div>
                        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                          {Array.from({ length: criterion.maxScore }).map((_, i) => {
                            const val = i + 1;
                            const active = selectedScore === val;
                            return (
                              <button
                                key={val}
                                type="button"
                                aria-pressed={active}
                                onClick={() =>
                                  setScores((prev) => ({ ...prev, [criterion.id]: val }))
                                }
                                className={cn(
                                  "h-10 rounded-lg border font-mono text-sm font-semibold transition-all cursor-pointer",
                                  active
                                    ? "bg-ink text-paper border-ink shadow-sm"
                                    : "bg-ivory text-ink border-stone-strong hover:border-ink hover:bg-paper-soft"
                                )}
                              >
                                {val}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <Textarea
                        label={
                          criterion.requiredComment
                            ? "Required Justification / Feedback"
                            : "Optional Comment"
                        }
                        required={criterion.requiredComment}
                        placeholder={`Explain the evidence behind your ${criterion.name.toLowerCase()} score…`}
                        value={commentVal}
                        onChange={(e) =>
                          setComments((prev) => ({
                            ...prev,
                            [criterion.id]: e.target.value,
                          }))
                        }
                        className="min-h-[82px]"
                      />
                    </Card>
                  );
                })}

                <Card className="p-5 sm:p-6 space-y-4 bg-paper-soft">
                  <Textarea
                    label="Overall Notes (Optional)"
                    placeholder="Optional concise summary of strengths or open questions."
                    value={overallSummary}
                    onChange={(e) => setOverallSummary(e.target.value)}
                    className="min-h-[72px]"
                  />

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-stone">
                    <Button variant="secondary" onClick={handleSaveDraft}>
                      <Save className="h-3.5 w-3.5" />
                      Save Draft
                    </Button>
                    <Button
                      variant="accent"
                      size="lg"
                      disabled={!isReadyToSubmit}
                      onClick={() => setConfirmOpen(true)}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Submit Evaluation
                    </Button>
                  </div>
                  {!isReadyToSubmit && (
                    <p className="text-[11px] text-ash text-right">
                      Score and comment on every required criterion to enable submission.
                    </p>
                  )}
                </Card>
              </div>
            )}
          </div>
        </div>

        {/* Submit Confirmation Dialog */}
        <ConfirmDialog
          open={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          onConfirm={handleConfirmSubmit}
          title="Lock independent evaluation?"
          description="Once submitted, your scores and written feedback will be locked unless an event organizer explicitly authorizes a revision with a recorded reason."
          confirmLabel="Submit & Lock Evaluation"
          tone="accent"
        />

        {/* Conflict of Interest Modal */}
        <Modal
          open={conflictOpen}
          onClose={() => setConflictOpen(false)}
          title="Declare Conflict of Interest"
          description={`If you advised, mentored, or hold a conflict with ${team?.name ?? "this team"}, declare it now. The organizer will remove this assignment and reassign another judge.`}
          size="sm"
        >
          <form onSubmit={handleDeclareConflict} className="space-y-4">
            <Textarea
              label="Conflict Reason"
              placeholder="e.g. Previously advised a team member on this problem domain…"
              value={conflictReason}
              onChange={(e) => setConflictReason(e.target.value)}
              required
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-stone">
              <Button variant="secondary" onClick={() => setConflictOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent">
                Declare &amp; Recuse
              </Button>
            </div>
          </form>
        </Modal>
      </PageTransition>
    </WorkspaceShell>
  );
}
