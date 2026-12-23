"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Lock, ShieldAlert } from "lucide-react";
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
import { submissionsApi } from "@/services/verdictService";
import type { SubmissionApiFile, SubmissionView } from "@/lib/submissionMapping";
import { toSubmissionValidationInput } from "@/lib/submissionMapping";
import { mapSubmissionRecord } from "@/lib/submissionMapping";
import { useToast } from "@/components/ui/Toast";
import { validateFullSubmission } from "@/lib/validators";

export default function SubmissionPreviewPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const { hydrated, currentUser, selectedEvent } = useVerdict();
  const eventId = selectedEvent?.id;
  const eventSlug = selectedEvent?.slug;
  const [submission, setSubmission] = useState<SubmissionView | null>(null);
  const [isLeader, setIsLeader] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const loading = Boolean(eventId && loadedEventId !== eventId);

  useEffect(() => {
    // Clear event-specific preview and confirmation state before loading another event.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSubmission(null);
    setIsLeader(false);
    setTeamName("Your team");
    setLoadError(null);
    setConfirmOpen(false);
    setSubmitting(false);
  }, [eventId]);

  useEffect(() => {
    if (!eventId || !eventSlug || !currentUser) return;
    let active = true;
    submissionsApi.getMine(eventSlug).then((result) => {
      if (!active) return;
      if (!result.ok) {
        setSubmission(null);
        setLoadError(result.error.message);
        setLoadedEventId(eventId);
        return;
      }
      setSubmission(
        mapSubmissionRecord(
          result.data.submission,
          result.data.files as SubmissionApiFile[],
          result.data.receipt
        )
      );
      setIsLeader(result.data.isLeader);
      setTeamName(result.data.teamName ?? "Your team");
      setLoadError(null);
      setLoadedEventId(eventId);
    }).catch((error: unknown) => {
      if (!active) return;
      setSubmission(null);
      setLoadError(error instanceof Error ? error.message : "Unable to load the saved project.");
      setLoadedEventId(eventId);
    });
    return () => { active = false; };
  }, [eventId, eventSlug, currentUser, reloadKey]);

  const handleDownload = async (fileId: string) => {
    if (!submission) return;
    const result = await submissionsApi.getDownloadUrl(submission.id, fileId);
    if (!result.ok) {
      pushToast("Unable to download file", result.error.message, "error");
      return;
    }
    window.location.assign(result.data.downloadUrl);
  };

  const handleConfirm = async () => {
    if (!submission || !isLeader || submitting) return;
    setSubmitting(true);
    const result = await submissionsApi.submitFinal(submission.id);
    setSubmitting(false);
    setConfirmOpen(false);
    if (!result.ok) {
      pushToast("Submission failed", result.error.message, "error");
      return;
    }
    pushToast(
      "Final submission locked",
      "Docket " + submission.docketId + " was recorded by VERDICT.",
      "success"
    );
    router.push("/participant/submission/status");
  };

  if (!hydrated) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Submission Preview" breadcrumb="Participant Workspace">
        <div className="py-16 text-center text-sm text-ash">Checking your participant session…</div>
      </WorkspaceShell>
    );
  }

  if (!selectedEvent || !currentUser) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Submission Preview" breadcrumb="Participant Workspace">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  if (loading) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Submission Preview" breadcrumb={"Participant Workspace · " + selectedEvent.name}>
        <div className="py-16 text-center text-sm text-ash">Loading the saved project preview…</div>
      </WorkspaceShell>
    );
  }

  if (!submission) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Submission Preview" breadcrumb={"Participant Workspace · " + selectedEvent.name}>
        <EmptyState
          title="No saved submission to preview"
          description={loadError ?? "Your team must save a project draft before its judge-facing preview can be shown."}
          action={loadError ? <Button variant="secondary" onClick={() => { setLoadedEventId(null); setReloadKey((value) => value + 1); }}>Retry</Button> : <ButtonLink href="/participant/submission">Open Submission Wizard</ButtonLink>}
        />
      </WorkspaceShell>
    );
  }

  const track = selectedEvent.tracks.find((item) => item.id === submission.trackId);
  const validation = validateFullSubmission(toSubmissionValidationInput(submission));
  const isLocked = submission.status === "Submitted" || submission.status === "Locked";

  return (
    <WorkspaceShell
      requiredRole="participant"
      pageTitle="Submission Preview"
      breadcrumb={"Participant Workspace · " + teamName}
    >
      <PageTransition className="max-w-4xl mx-auto space-y-6">
        <div className="border border-stone bg-paper-soft px-5 py-4 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-umber leading-relaxed">
            <strong className="text-ink">Judge-facing view:</strong> This is the saved project structure and section order shown inside the Judge Workspace once assigned.
          </p>
          <StatusBadge status={submission.status} />
        </div>

        {!isLeader && (
          <div className="border border-stone bg-ivory px-5 py-4 rounded-lg flex items-start gap-3 text-xs text-umber">
            <ShieldAlert className="h-4 w-4 text-ash shrink-0 mt-0.5" />
            Only the team leader can make changes or submit this project. You can still review the complete saved version.
          </div>
        )}

        <Card className="p-6 sm:p-10 space-y-8 border-t-[3px] border-t-ink">
          <header className="space-y-2 pb-6 border-b border-stone">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-vermilion font-semibold">
              {submission.docketId} · {track?.name ?? "Track"} · {teamName}
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-ink tracking-[-0.025em]">
              {submission.title || "Untitled Project"}
            </h2>
            <p className="text-base text-umber leading-relaxed">{submission.tagline || "—"}</p>
          </header>

          <section className="space-y-5">
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-1.5">Problem Statement</h3>
              <p className="text-sm text-ink leading-relaxed whitespace-pre-line">{submission.problem || "—"}</p>
            </div>
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-1.5">Target Users</h3>
              <p className="text-sm text-ink leading-relaxed">{submission.targetUsers || "—"}</p>
            </div>
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-1.5">Proposed Solution</h3>
              <p className="text-sm text-ink leading-relaxed whitespace-pre-line">{submission.solution || "—"}</p>
            </div>
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-1.5">Value Proposition</h3>
              <p className="text-sm text-ink leading-relaxed">{submission.valueProposition || "—"}</p>
            </div>
          </section>

          <section className="pt-6 border-t border-stone space-y-5">
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-1.5">Differentiator</h3>
              <p className="text-sm text-ink leading-relaxed">{submission.differentiator || "—"}</p>
            </div>
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-2">Key Features</h3>
              {submission.features.length > 0 ? (
                <ul className="space-y-1.5 text-sm text-ink list-disc list-inside">
                  {submission.features.map((feature, index) => <li key={index}>{feature}</li>)}
                </ul>
              ) : <p className="text-sm text-ash">—</p>}
            </div>
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-2">Technology Stack</h3>
              <div className="flex flex-wrap gap-1.5">
                {submission.techStack.map((tech) => (
                  <span key={tech} className="font-mono text-[11px] bg-bone text-ink px-2.5 py-0.5 rounded-lg">{tech}</span>
                ))}
              </div>
            </div>
          </section>

          <section className="pt-6 border-t border-stone space-y-4">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">Links &amp; Supporting Material</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <LinkField label="Repository URL" url={submission.githubUrl} />
              <LinkField label="Live Demo URL" url={submission.liveDemoUrl} />
              {submission.videoUrl && <LinkField label="Demo Video" url={submission.videoUrl} />}
            </div>
            <FilePreview files={submission.managedFiles.filter((file) => file.uploadStatus === "confirmed")} onDownload={(file) => void handleDownload(file.id)} />
          </section>

          <section className="pt-6 border-t border-stone grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div className="bg-paper-soft border border-stone p-4 rounded-lg">
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash mb-1.5">Pre-Existing Work Disclosure</p>
              <p className="text-ink leading-relaxed">{submission.preExistingWorkDisclosure || "Not provided"}</p>
            </div>
            <div className="bg-paper-soft border border-stone p-4 rounded-lg">
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash mb-1.5">AI Tools Disclosure</p>
              <p className="text-ink leading-relaxed">{submission.aiToolsDisclosure || "Not provided"}</p>
            </div>
          </section>
        </Card>

        {!validation.isValid && !isLocked && (
          <div className="border border-vermilion-border bg-vermilion-soft px-5 py-4 rounded-lg text-xs text-vermilion">
            <strong className="font-semibold">Complete required fields before submitting:</strong>{" "}
            {validation.flatErrors[0]}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <ButtonLink href="/participant/submission" variant="secondary">
            <ArrowLeft className="h-4 w-4" />
            {isLocked ? "Back to Submission Status" : "Back to Edit"}
          </ButtonLink>

          {isLocked ? (
            <ButtonLink href="/participant/submission/status"><Lock className="h-4 w-4" /> View Locked Receipt</ButtonLink>
          ) : (
            <Button
              size="lg"
              disabled={!validation.isValid || !isLeader || submitting}
              loading={submitting}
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
          title="Submit final project?"
          description="Once confirmed, your submission will be locked and queued for independent judging. Edits are only possible if an organizer reopens the entry with a recorded reason."
          confirmLabel="Submit project"
          tone="accent"
        />
      </PageTransition>
    </WorkspaceShell>
  );
}
