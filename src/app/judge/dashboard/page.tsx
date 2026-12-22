"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, GitCompareArrows, Lock, ShieldCheck } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import {
  ButtonLink,
  Card,
  Countdown,
  ProgressBar,
  StatCard,
  StatusBadge,
} from "@/components/ui/Primitives";
import { EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { getAssignedProjects } from "@/services/verdictService";
import { formatDateTime } from "@/lib/formatters";

export default function JudgeDashboardPage() {
  const { state, currentUser, selectedEvent } = useVerdict();

  if (!selectedEvent || !currentUser) {
    return (
      <WorkspaceShell requiredRole="judge" pageTitle="Chamber Dashboard" breadcrumb="Review Chamber">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  const assigned = getAssignedProjects(state, selectedEvent.id, currentUser.id);
  const completed = assigned.filter((a) => a.assignment.status === "Submitted");
  const pending = assigned.filter((a) => a.assignment.status !== "Submitted");

  return (
    <WorkspaceShell
      requiredRole="judge"
      pageTitle="Chamber Dashboard"
      breadcrumb={`Review Chamber · ${selectedEvent.name}`}
    >
      <PageTransition className="space-y-6">
        {/* Top Summary Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Assigned Projects"
            value={assigned.length}
            sublabel="Your independent review queue"
            href="/judge/projects"
          />
          <StatCard
            label="Completed"
            value={completed.length}
            sublabel="Locked evaluations submitted"
            accent="pine"
            href="/judge/projects"
          />
          <StatCard
            label="Pending Review"
            value={pending.length}
            sublabel={pending.length === 0 ? "Queue fully complete" : "Awaiting your score"}
            accent={pending.length > 0 ? "vermilion" : "pine"}
            href="/judge/projects"
          />
          <Card className="p-5 flex flex-col justify-between">
            <div>
              <span className="block h-[2px] w-7 mb-4 bg-brass" />
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                Judging Deadline
              </p>
              <div className="mt-2.5">
                <Countdown
                  targetIso={selectedEvent.dates.judgingDeadline}
                  timezone={selectedEvent.timezone}
                  compact
                />
              </div>
            </div>
            <p className="text-xs text-umber mt-2.5">
              {formatDateTime(selectedEvent.dates.judgingDeadline, selectedEvent.timezone).split(" (")[0]}
            </p>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Next to Review */}
          <div className="lg:col-span-8 space-y-6">
            <Card className="overflow-hidden border-t-[3px] border-t-ink">
              <div className="px-6 py-4 bg-paper-soft border-b border-stone flex items-center justify-between">
                <h2 className="font-editorial text-xl font-semibold text-ink">
                  Next to Review
                </h2>
                <Link
                  href="/judge/projects"
                  className="font-mono text-[10px] uppercase tracking-[0.12em] text-umber hover:text-vermilion"
                >
                  View All ({assigned.length}) →
                </Link>
              </div>

              {pending.length === 0 ? (
                <div className="p-8">
                  <EmptyState
                    icon={CheckCircle2}
                    title="All assigned reviews submitted"
                    description="You have locked evaluations for every project assigned to you in this event."
                    compact
                  />
                </div>
              ) : (
                <div className="divide-y divide-stone/75">
                  {pending.map((row) => {
                    const track = selectedEvent.tracks.find(
                      (t) => t.id === row.submission.trackId
                    );
                    return (
                      <div
                        key={row.assignment.id}
                        className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-paper-soft/60 transition-colors"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[10px] text-ash uppercase tracking-[0.12em]">
                              {row.submission.docketId}
                            </span>
                            <StatusBadge status={row.assignment.status} />
                          </div>
                          <h3 className="font-editorial text-2xl font-semibold text-ink leading-tight">
                            {row.submission.title}
                          </h3>
                          <p className="text-xs text-umber">
                            {row.team?.name} · {track?.name}
                          </p>
                        </div>
                        <ButtonLink href={`/judge/projects/${row.submission.id}`} size="sm">
                          Open Review
                          <ArrowRight className="h-3.5 w-3.5" />
                        </ButtonLink>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* Recently Submitted */}
            <Card className="overflow-hidden">
              <div className="px-6 py-4 bg-paper-soft border-b border-stone">
                <h2 className="font-editorial text-xl font-semibold text-ink">
                  Recently Submitted Evaluations
                </h2>
              </div>
              {completed.length === 0 ? (
                <p className="px-6 py-8 text-sm text-ash">
                  No submitted evaluations yet.
                </p>
              ) : (
                <div className="divide-y divide-stone/75">
                  {completed.map((row) => (
                    <div
                      key={row.assignment.id}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <p className="text-sm font-semibold text-ink flex items-center gap-2">
                          <Lock className="h-3.5 w-3.5 text-pine" />
                          {row.submission.title}
                        </p>
                        <p className="text-xs text-ash">
                          {row.team?.name} · Locked{" "}
                          {formatDateTime(row.evaluation?.submittedAt, selectedEvent.timezone).split(" (")[0]}
                        </p>
                      </div>
                      <ButtonLink
                        href={`/judge/projects/${row.submission.id}`}
                        variant="secondary"
                        size="sm"
                      >
                        Inspect Receipt
                      </ButtonLink>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Right Status Column */}
          <div className="lg:col-span-4 space-y-5">
            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                  Event Status
                </p>
                <StatusBadge status={selectedEvent.status} />
              </div>
              <h3 className="font-editorial text-2xl font-semibold text-ink">
                {selectedEvent.name}
              </h3>
              <ProgressBar
                value={completed.length}
                max={Math.max(1, assigned.length)}
                tone="pine"
                label={`Queue Progress: ${completed.length} / ${assigned.length}`}
                showPercent
              />
            </Card>

            <Card className="p-6 space-y-3 bg-paper-soft">
              <p className="text-xs font-semibold text-ink flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-ink" />
                Independent Evaluation Rule
              </p>
              <p className="text-xs text-umber leading-relaxed">
                Other judges&apos; scores and comments are never loaded or displayed while
                judging is open. Compare perspectives neutrally inside Evaluation Insights
                after the round closes and reveal is enabled.
              </p>
            </Card>

            <Card className="p-6 space-y-3">
              <div className="flex items-center gap-2 text-ink">
                {selectedEvent.rules.revealEnabled ? (
                  <GitCompareArrows className="h-4 w-4 text-vermilion" />
                ) : (
                  <Clock className="h-4 w-4 text-ash" />
                )}
                <h3 className="font-editorial text-lg font-semibold">
                  Evaluation Insights
                </h3>
              </div>
              <p className="text-xs text-umber leading-relaxed">
                {selectedEvent.rules.revealEnabled
                  ? "Reveal is active for closed dossiers. Inspect individual judge opinions and rationale neutrally."
                  : "Reveal is currently locked until the judging round closes."}
              </p>
              <ButtonLink
                href="/judge/insights"
                variant={selectedEvent.rules.revealEnabled ? "primary" : "secondary"}
                size="sm"
                className="w-full"
              >
                {selectedEvent.rules.revealEnabled ? "Open Evaluation Insights" : "Check Reveal Status"}
              </ButtonLink>
            </Card>
          </div>
        </div>
      </PageTransition>
    </WorkspaceShell>
  );
}
