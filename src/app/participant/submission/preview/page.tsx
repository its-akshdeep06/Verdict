"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Lock } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import {
  Button,
  ButtonLink,
  Card,
  LinkField,
  StatusBadge,
} from "@/components/ui/Primitives";
import { ConfirmDialog } from "@/components/ui/Overlays";
import { EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { FilePreview } from "@/components/ui/FileControls";
import { useVerdict } from "@/context/VerdictContext";
import { getMyTeam, getTeamSubmission } from "@/services/verdictService";
import { useToast } from "@/components/ui/Toast";
import { validateFullSubmission } from "@/lib/validators";

export default function SubmissionPreviewPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const { state, currentUser, selectedEvent, submitFinalSubmission } = useVerdict();
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (!selectedEvent || !currentUser) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Submission Preview" breadcrumb="Mission Scrolls">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  const team = getMyTeam(state, selectedEvent.id, currentUser.id);
  const submission = team ? getTeamSubmission(state, selectedEvent.id, team.id) : undefined;

  if (!team || !submission) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Submission Preview" breadcrumb="Mission Scrolls">
        <EmptyState
          title="No draft to preview"
          description="Start and save your project submission before previewing the judge-facing view."
          action={<ButtonLink href="/participant/submission">Start Submission</ButtonLink>}
        />
      </WorkspaceShell>
    );
  }

  const track = selectedEvent.tracks.find((t) => t.id === submission.trackId);
  const validation = validateFullSubmission(submission);
  const isLocked = submission.status === "Submitted" || submission.status === "Locked";

  const handleConfirm = () => {
    const res = submitFinalSubmission(submission.id);
    setConfirmOpen(false);
    if (!res.ok) {
      pushToast("Submission failed", res.error, "error");
      return;
    }
    pushToast("Final submission locked", `Docket ${submission.docketId} recorded.`, "success");
    router.push("/participant/submission/status");
  };

  return (
    <WorkspaceShell
      requiredRole="participant"
      pageTitle="Submission Preview"
      breadcrumb={`Mission Scrolls · ${team.name}`}
    >
      <PageTransition className="max-w-4xl mx-auto space-y-6">
        {/* Banner */}
        <div className="border border-stone bg-paper-soft px-5 py-4 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-umber leading-relaxed">
            <strong className="text-ink">Judge-facing view:</strong> This exact structure
            and section order appears inside the Review Chamber once assigned.
          </p>
          <StatusBadge status={submission.status} />
        </div>

        {/* Full Judge-Facing Dossier */}
        <Card className="p-6 sm:p-10 space-y-8 border-t-[3px] border-t-ink">
          <header className="space-y-2 pb-6 border-b border-stone">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-vermilion font-semibold">
              {submission.docketId} · {track?.name ?? "Track"} · {team.name}
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-ink tracking-[-0.025em]">
              {submission.title || "Untitled Project"}
            </h2>
            <p className="text-base text-umber leading-relaxed">{submission.tagline}</p>
          </header>

          <section className="space-y-5">
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-1.5">
                Problem Statement
              </h3>
              <p className="text-sm text-ink leading-relaxed whitespace-pre-line">
                {submission.problem || "—"}
              </p>
            </div>
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-1.5">
                Target Users
              </h3>
              <p className="text-sm text-ink leading-relaxed">
                {submission.targetUsers || "—"}
              </p>
            </div>
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-1.5">
                Proposed Solution
              </h3>
              <p className="text-sm text-ink leading-relaxed whitespace-pre-line">
                {submission.solution || "—"}
              </p>
            </div>
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-1.5">
                Value Proposition
              </h3>
              <p className="text-sm text-ink leading-relaxed">
                {submission.valueProposition || "—"}
              </p>
            </div>
          </section>

          <section className="pt-6 border-t border-stone space-y-5">
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-1.5">
                Differentiator
              </h3>
              <p className="text-sm text-ink leading-relaxed">
                {submission.differentiator || "—"}
              </p>
            </div>
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-2">
                Key Features
              </h3>
              {submission.features.length > 0 ? (
                <ul className="space-y-1.5 text-sm text-ink list-disc list-inside">
                  {submission.features.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ash">—</p>
              )}
            </div>
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-2">
                Technology Stack
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {submission.techStack.map((tech) => (
                  <span
                    key={tech}
                    className="font-mono text-[11px] bg-bone text-ink px-2.5 py-0.5 rounded-lg"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          </section>

          <section className="pt-6 border-t border-stone space-y-4">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
              Links &amp; Supporting Material
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <LinkField label="Repository URL" url={submission.githubUrl} />
              <LinkField label="Live Demo URL" url={submission.liveDemoUrl} />
              {submission.videoUrl && (
                <LinkField label="Demo Video" url={submission.videoUrl} />
              )}
            </div>
            <FilePreview files={submission.files} />
          </section>

          <section className="pt-6 border-t border-stone grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div className="bg-paper-soft border border-stone p-4 rounded-lg">
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash mb-1.5">
                Pre-Existing Work Disclosure
              </p>
              <p className="text-ink leading-relaxed">
                {submission.preExistingWorkDisclosure || "Not provided"}
              </p>
            </div>
            <div className="bg-paper-soft border border-stone p-4 rounded-lg">
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash mb-1.5">
                AI Tools Disclosure
              </p>
              <p className="text-ink leading-relaxed">
                {submission.aiToolsDisclosure || "Not provided"}
              </p>
            </div>
          </section>
        </Card>

        {!validation.isValid && !isLocked && (
          <div className="border border-vermilion-border bg-vermilion-soft px-5 py-4 rounded-lg text-xs text-vermilion">
            <strong className="font-semibold">Complete required fields before submitting:</strong>{" "}
            {validation.flatErrors[0]}
          </div>
        )}

        {/* Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <ButtonLink href="/participant/submission" variant="secondary">
            <ArrowLeft className="h-4 w-4" />
            {isLocked ? "Back to Submission Status" : "Back to Edit"}
          </ButtonLink>

          {isLocked ? (
            <ButtonLink href="/participant/submission/status">
              <Lock className="h-4 w-4" />
              View Locked Receipt
            </ButtonLink>
          ) : (
            <Button
              size="lg"
              disabled={!validation.isValid}
              onClick={() => setConfirmOpen(true)}
            >
              <CheckCircle2 className="h-4 w-4" />
              Confirm Final Submission
            </Button>
          )}
        </div>

        <ConfirmDialog
          open={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          onConfirm={handleConfirm}
          title="Submit final project dossier?"
          description="Once confirmed, your submission will be locked and queued for independent judging. Edits are only possible if an organizer reopens the entry with a recorded reason."
          confirmLabel="Submit & Lock Dossier"
          tone="accent"
        />
      </PageTransition>
    </WorkspaceShell>
  );
}
