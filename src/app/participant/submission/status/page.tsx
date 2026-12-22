"use client";

import React from "react";
import { CheckCircle2, Clock, FileText, Lock, ShieldAlert, Trophy } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { ButtonLink, Card, Countdown, StatusBadge } from "@/components/ui/Primitives";
import { EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { getMyTeam, getTeamSubmission } from "@/services/verdictService";
import { formatDateTime } from "@/lib/formatters";

export default function SubmissionStatusPage() {
  const { state, currentUser, selectedEvent } = useVerdict();

  if (!selectedEvent || !currentUser) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Submission Status" breadcrumb="Mission Scrolls">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  const team = getMyTeam(state, selectedEvent.id, currentUser.id);
  const submission = team ? getTeamSubmission(state, selectedEvent.id, team.id) : undefined;

  if (!team || !submission) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Submission Status" breadcrumb="Mission Scrolls">
        <EmptyState
          icon={FileText}
          title="No submission on record"
          description="Once your team saves a draft or locks a final submission, your docket receipt and status history will appear here."
          action={<ButtonLink href="/participant/submission">Start Submission</ButtonLink>}
        />
      </WorkspaceShell>
    );
  }

  const isLocked = submission.status === "Submitted" || submission.status === "Locked";
  const isReopened = submission.status === "Reopened";

  return (
    <WorkspaceShell
      requiredRole="participant"
      pageTitle="Submission Status"
      breadcrumb={`Mission Scrolls · ${team.name}`}
    >
      <PageTransition className="max-w-3xl mx-auto space-y-6">
        <Card className="overflow-hidden border-t-[3px] border-t-ink">
          {/* Receipt Header */}
          <div className="px-6 sm:px-8 py-6 bg-paper-soft border-b border-stone flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ash">
                Official Submission Receipt
              </p>
              <h2 className="font-editorial text-3xl font-semibold text-ink">
                {submission.title || "Untitled Draft"}
              </h2>
            </div>
            <StatusBadge status={submission.status} />
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {isReopened && (
              <div className="border border-vermilion-border bg-vermilion-soft/60 p-4 rounded-lg flex items-start gap-3">
                <ShieldAlert className="h-5 w-5 text-vermilion shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <p className="font-semibold text-ink">Reopened with organizer authorization</p>
                  <p className="text-umber">
                    <strong>Reason:</strong> {submission.reopenedReason}
                  </p>
                  <p className="text-umber">
                    <strong>New permitted deadline:</strong>{" "}
                    <span className="font-mono text-ink">{submission.reopenedDeadline}</span>
                  </p>
                </div>
              </div>
            )}

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 text-sm border-b border-stone pb-6">
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                  Submission ID
                </dt>
                <dd className="font-mono font-semibold text-ink mt-1">{submission.docketId}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                  Team Name
                </dt>
                <dd className="font-medium text-ink mt-1">{team.name}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                  Event
                </dt>
                <dd className="font-medium text-ink mt-1">{selectedEvent.name}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                  {isLocked ? "Submitted Timestamp" : "Last Draft Saved"}
                </dt>
                <dd className="font-mono text-xs text-ink mt-1">
                  {formatDateTime(
                    isLocked ? submission.submittedAt : submission.updatedAt,
                    selectedEvent.timezone
                  )}
                </dd>
              </div>
            </dl>

            {/* Next Milestone */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-paper-soft border border-stone p-5 rounded-lg">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-ink flex items-center gap-2">
                  {isLocked ? (
                    <Lock className="h-4 w-4 text-pine" />
                  ) : (
                    <Clock className="h-4 w-4 text-brass" />
                  )}
                  {selectedEvent.status === "Published"
                    ? "Results Approved & Published"
                    : isLocked
                    ? "Locked — Next Milestone: Independent Judging"
                    : "Draft Only — Not Yet in Judging Pool"}
                </p>
                <p className="text-xs text-umber leading-relaxed">
                  {selectedEvent.status === "Published"
                    ? "Visit the Hall of Champions to inspect the approved leaderboard."
                    : isLocked
                    ? "Assigned judges evaluate independently. Your dossier cannot be altered while locked."
                    : "Complete validation and submit before the cutoff to enter the judging round."}
                </p>
              </div>
              {selectedEvent.status !== "Published" && (
                <div className="shrink-0">
                  <Countdown
                    targetIso={
                      isLocked
                        ? selectedEvent.dates.judgingDeadline
                        : selectedEvent.dates.submissionDeadline
                    }
                    timezone={selectedEvent.timezone}
                    compact
                  />
                </div>
              )}
            </div>

            {isLocked && (
              <div className="flex items-center gap-2 text-xs text-pine">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {submission.files.length} attached file(s) and disclosures preserved in this
                  docket receipt.
                </span>
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              {!isLocked && (
                <ButtonLink href="/participant/submission">
                  Continue Editing
                </ButtonLink>
              )}
              <ButtonLink href="/participant/submission/preview" variant="secondary">
                Inspect Judge Preview
              </ButtonLink>
              {selectedEvent.status === "Published" && (
                <ButtonLink href={`/events/${selectedEvent.slug}/results`}>
                  <Trophy className="h-4 w-4 text-brass-bright" />
                  View Published Results
                </ButtonLink>
              )}
            </div>
          </div>
        </Card>
      </PageTransition>
    </WorkspaceShell>
  );
}
