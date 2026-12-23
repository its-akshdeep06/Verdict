"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Clock, FileText, Lock, ShieldAlert, Trophy, Fingerprint } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Button, ButtonLink, Card, Countdown, StatusBadge } from "@/components/ui/Primitives";
import { EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { eventsApi, submissionsApi } from "@/services/verdictService";
import type { SubmissionApiFile, SubmissionView } from "@/lib/submissionMapping";
import { mapSubmissionRecord } from "@/lib/submissionMapping";
import { formatDateTime } from "@/lib/formatters";

type EventDetailsData = Extract<
  Awaited<ReturnType<typeof eventsApi.getBySlug>>,
  { ok: true }
>["data"];

export default function SubmissionStatusPage() {
  const { hydrated, currentUser, selectedEvent } = useVerdict();
  const eventId = selectedEvent?.id;
  const eventSlug = selectedEvent?.slug;
  const [submission, setSubmission] = useState<SubmissionView | null>(null);
  const [eventData, setEventData] = useState<EventDetailsData | null>(null);
  const [isLeader, setIsLeader] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const loading = Boolean(eventId && loadedEventId !== eventId);

  useEffect(() => {
    if (!eventId || !eventSlug || !currentUser) return;
    let active = true;
    Promise.all([
      submissionsApi.getMine(eventSlug),
      eventsApi.getBySlug(eventSlug),
    ]).then(([submissionResult, eventResult]) => {
      if (!active) return;
      if (!submissionResult.ok) {
        setSubmission(null);
        setEventData(null);
        setLoadError(submissionResult.error.message);
        setLoadedEventId(eventId);
        return;
      }
      if (!eventResult.ok) {
        setSubmission(null);
        setEventData(null);
        setLoadError(eventResult.error.message);
        setLoadedEventId(eventId);
        return;
      }

      setSubmission(mapSubmissionRecord(
        submissionResult.data.submission,
        submissionResult.data.files as SubmissionApiFile[],
        submissionResult.data.receipt
      ));
      setIsLeader(submissionResult.data.isLeader);
      setTeamName(submissionResult.data.teamName ?? "Your team");
      setEventData(eventResult.data);
      setLoadError(null);
      setLoadedEventId(eventId);
    }).catch((error: unknown) => {
      if (!active) return;
      setSubmission(null);
      setEventData(null);
      setLoadError(error instanceof Error ? error.message : "Unable to load the submission receipt.");
      setLoadedEventId(eventId);
    });
    return () => { active = false; };
  }, [eventId, eventSlug, currentUser, reloadKey]);

  if (!hydrated) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Submission Status" breadcrumb="Participant Workspace">
        <div className="py-16 text-center text-sm text-ash">Checking your participant session…</div>
      </WorkspaceShell>
    );
  }

  if (!selectedEvent || !currentUser) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Submission Status" breadcrumb="Participant Workspace">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  if (loading) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Submission Status" breadcrumb={"Participant Workspace · " + selectedEvent.name}>
        <div className="py-16 text-center text-sm text-ash">Loading your official submission record…</div>
      </WorkspaceShell>
    );
  }

  if (!eventData) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Submission Status" breadcrumb={"Participant Workspace · " + selectedEvent.name}>
        <EmptyState title="Submission status unavailable" description={loadError ?? "Unable to load your submission status."} action={<Button variant="secondary" onClick={() => { setLoadedEventId(null); setReloadKey((value) => value + 1); }}>Retry</Button>} />
      </WorkspaceShell>
    );
  }

  if (!submission) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Submission Status" breadcrumb={"Participant Workspace · " + selectedEvent.name}>
        <EmptyState
          icon={FileText}
          title="No submission on record"
          description="Once your team saves a draft or locks a final submission, its status and docket receipt will appear here."
          action={<ButtonLink href="/participant/submission">Open Submission Wizard</ButtonLink>}
        />
      </WorkspaceShell>
    );
  }

  const isLocked = submission.status === "Submitted" || submission.status === "Locked";
  const isReopened = submission.status === "Reopened";
  const receipt = submission.receipt;
  const milestoneTarget = isLocked
    ? eventData.schedule?.judging_closes_at ?? null
    : eventData.schedule?.submission_closes_at ?? null;
  const timestamp = isLocked
    ? receipt?.submitted_at ?? submission.submittedAt
    : submission.updatedAt;

  return (
    <WorkspaceShell
      requiredRole="participant"
      pageTitle="Submission Status"
      breadcrumb={"Participant Workspace · " + teamName}
    >
      <PageTransition className="max-w-3xl mx-auto space-y-6">
        <Card className="overflow-hidden border-t-[3px] border-t-ink">
          <div className="px-6 sm:px-8 py-6 bg-paper-soft border-b border-stone flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ash">
                {isLocked ? "Official Submission Receipt" : "Submission Record"}
              </p>
              <h2 className="font-editorial text-3xl font-semibold text-ink">
                {submission.title || "Untitled Draft"}
              </h2>
              <p className="text-xs text-ash">{submission.docketId} · {teamName}</p>
            </div>
            <StatusBadge status={submission.status} />
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {isReopened && (
              <div className="border border-vermilion-border bg-vermilion-soft/60 p-4 rounded-lg flex items-start gap-3">
                <ShieldAlert className="h-5 w-5 text-vermilion shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <p className="font-semibold text-ink">Reopened with organizer authorization</p>
                  <p className="text-umber"><strong>Reason:</strong> {submission.reopenedReason || "An update was authorized."}</p>
                  <p className="text-umber">
                    <strong>New permitted deadline:</strong>{" "}
                    <span className="font-mono text-ink">{submission.reopenedDeadline ? formatDateTime(submission.reopenedDeadline, selectedEvent.timezone) : "Not specified"}</span>
                  </p>
                </div>
              </div>
            )}

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 text-sm border-b border-stone pb-6">
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">Docket ID</dt>
                <dd className="font-mono font-semibold text-ink mt-1">{submission.docketId}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">Team Name</dt>
                <dd className="font-medium text-ink mt-1">{teamName}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">Event</dt>
                <dd className="font-medium text-ink mt-1">{selectedEvent.name}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                  {isLocked ? "Submitted Timestamp" : "Last Draft Saved"}
                </dt>
                <dd className="font-mono text-xs text-ink mt-1">
                  {timestamp ? formatDateTime(timestamp, selectedEvent.timezone) : "Not recorded"}
                </dd>
              </div>
            </dl>

            {isLocked && receipt && (
              <Card className="p-5 bg-paper-soft border border-pine-border shadow-none space-y-4">
                <div className="flex items-center gap-2 text-pine">
                  <Fingerprint className="h-4 w-4" />
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] font-semibold">Integrity Receipt</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.12em] text-ash font-mono">Receipt Code</p>
                  <p className="font-mono text-lg font-semibold text-ink mt-1 break-all">{receipt.receipt_code}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.12em] text-ash font-mono">SHA-256 Content Digest</p>
                  <p className="font-mono text-xs text-umber mt-1 break-all">{receipt.content_sha256}</p>
                </div>
                <p className="text-[11px] text-ash">This receipt and digest were returned by the submission finalization endpoint.</p>
              </Card>
            )}

            {isLocked && !receipt && (
              <div className="border border-brass-border bg-brass-soft/50 p-4 rounded-lg text-xs text-umber">
                The submission is locked, but the receipt record could not be loaded. Refresh this page or contact the event organizer with docket ID {submission.docketId}.
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-paper-soft border border-stone p-5 rounded-lg">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-ink flex items-center gap-2">
                  {isLocked ? <Lock className="h-4 w-4 text-pine" /> : <Clock className="h-4 w-4 text-brass" />}
                  {selectedEvent.status === "Published"
                    ? "Results Approved & Published"
                    : isLocked
                    ? "Locked — Awaiting Independent Judging"
                    : "Draft Only — Not Yet in Judging Pool"}
                </p>
                <p className="text-xs text-umber leading-relaxed">
                  {selectedEvent.status === "Published"
                    ? "Visit the Published Results to inspect the approved leaderboard."
                    : isLocked
                    ? "Your team submission is locked. Assigned judges evaluate independently."
                    : "The saved draft does not enter the judging pool until the team leader submits it."}
                </p>
              </div>
              {selectedEvent.status !== "Published" && milestoneTarget && (
                <div className="shrink-0">
                  <Countdown targetIso={milestoneTarget} timezone={selectedEvent.timezone} compact />
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs text-pine">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{submission.managedFiles.filter((file) => file.uploadStatus === "confirmed").length} confirmed supporting file(s) recorded for this submission.</span>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              {!isLocked && isLeader && <ButtonLink href="/participant/submission">Continue Editing</ButtonLink>}
              {!isLocked && !isLeader && (
                <p className="text-xs text-ash self-center">Only the team leader can continue editing this draft.</p>
              )}
              <ButtonLink href="/participant/submission/preview" variant="secondary">Inspect Judge Preview</ButtonLink>
              {selectedEvent.status === "Published" && (
                <ButtonLink href={"/events/" + selectedEvent.slug + "/results"}>
                  <Trophy className="h-4 w-4 text-brass-bright" /> View Published Results
                </ButtonLink>
              )}
            </div>
          </div>
        </Card>
      </PageTransition>
    </WorkspaceShell>
  );
}
