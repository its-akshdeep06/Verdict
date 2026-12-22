"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckSquare,
  ListChecks,
  Megaphone,
  Settings2,
  Trophy,
  Users,
} from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import {
  Button,
  ButtonLink,
  Card,
  Countdown,
  Input,
  ProgressBar,
  Select,
  StatCard,
  StatusBadge,
  Textarea,
} from "@/components/ui/Primitives";
import { Modal } from "@/components/ui/Overlays";
import { NoEventSelected } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { useToast } from "@/components/ui/Toast";
import { formatRelativeTime } from "@/lib/formatters";
import { rankEventResults } from "@/lib/scoring";
import { getEventRubric } from "@/services/verdictService";
import type { EventStage } from "@/types/verdict";

const STAGES: EventStage[] = [
  "Draft",
  "Registration Open",
  "Submission Open",
  "Submission Locked",
  "Judging",
  "Review Insights",
  "Results Ready",
  "Published",
  "Archived",
];

export default function OrganizerDashboardPage() {
  const { pushToast } = useToast();
  const { state, selectedEvent, updateEventStage, postAnnouncement } = useVerdict();
  const [annOpen, setAnnOpen] = useState(false);
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annPinned, setAnnPinned] = useState(true);

  if (!selectedEvent) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Command Dashboard" breadcrumb="Command Hall">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  const teams = state.teams.filter((t) => t.eventId === selectedEvent.id);
  const submissions = state.submissions.filter((s) => s.eventId === selectedEvent.id);
  const finalizedSubs = submissions.filter((s) => s.status !== "Draft" && s.status !== "Not Started");
  const judges = state.judges.filter((j) => j.eventId === selectedEvent.id);
  const assignments = state.assignments.filter(
    (a) => a.eventId === selectedEvent.id && a.conflictState !== "Declared"
  );
  const completedEvals = assignments.filter((a) => a.status === "Submitted").length;
  const pendingEvals = assignments.length - completedEvals;
  const rubric = getEventRubric(state, selectedEvent.id);
  const conflicts = judges.filter((j) => j.declaredConflictSubmissionIds.length > 0);
  const ranked = rankEventResults(
    submissions,
    rubric,
    state.evaluations.filter((e) => e.eventId === selectedEvent.id),
    state.awards.filter((a) => a.eventId === selectedEvent.id),
    selectedEvent.rules.judgesRequiredPerProject,
    selectedEvent.rules.tieBreakOrder
  );
  const tieCount = ranked.filter((r) => r.isTied).length;

  const recentLogs = state.auditLog
    .filter((l) => l.eventId === selectedEvent.id)
    .slice(0, 6);

  const tasks: { label: string; detail: string; href: string }[] = [];
  if (pendingEvals > 0) {
    tasks.push({
      label: `${pendingEvals} pending evaluation(s)`,
      detail: "Track completion counts across assigned dossiers.",
      href: "/organizer/judging",
    });
  }
  if (tieCount > 0) {
    tasks.push({
      label: `${tieCount} project(s) share an exact weighted tie`,
      detail: "Inspect tie-break order and record a panel decision before publishing.",
      href: "/organizer/results",
    });
  }
  if (conflicts.length > 0) {
    tasks.push({
      label: `${conflicts.length} judge(s) declared a conflict`,
      detail: "Verify replacement coverage inside Judge Assignments.",
      href: "/organizer/assignments",
    });
  }
  if (selectedEvent.status !== "Published") {
    tasks.push({
      label: "Public results remain unpublished",
      detail: "Run readiness checklist and confirm approval when ready.",
      href: "/organizer/results",
    });
  }

  return (
    <WorkspaceShell
      requiredRole="organizer"
      pageTitle="Command Dashboard"
      breadcrumb={`Command Hall · ${selectedEvent.name}`}
    >
      <PageTransition className="space-y-6">
        {/* Control Room Header */}
        <Card className="p-6 border-t-[3px] border-t-vermilion bg-ivory">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-vermilion font-semibold">
                  {selectedEvent.docketCode}
                </span>
                <StatusBadge status={selectedEvent.status} />
              </div>
              <h2 className="font-editorial text-3xl font-semibold text-ink tracking-[-0.02em]">
                {selectedEvent.name}
              </h2>
              <p className="text-xs text-umber">
                Next milestone cutoff:{" "}
                <Countdown
                  targetIso={selectedEvent.dates.judgingDeadline}
                  timezone={selectedEvent.timezone}
                  compact
                />
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div className="w-[200px]">
                <Select
                  label="Event Stage"
                  value={selectedEvent.status}
                  onChange={(e) => {
                    const nextStage = e.target.value as EventStage;
                    updateEventStage(selectedEvent.id, nextStage);
                    pushToast("Event stage updated", `Moved to "${nextStage}".`, "success");
                  }}
                >
                  {STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </Select>
              </div>
              <Button variant="secondary" size="md" onClick={() => setAnnOpen(true)}>
                <Megaphone className="h-3.5 w-3.5" />
                Post Notice
              </Button>
            </div>
          </div>

          {/* Quick Actions Bar */}
          <div className="mt-5 pt-4 border-t border-stone flex flex-wrap gap-2">
            <ButtonLink href="/organizer/event" variant="secondary" size="sm">
              <Settings2 className="h-3.5 w-3.5" /> Edit Event
            </ButtonLink>
            <ButtonLink href="/organizer/teams" variant="secondary" size="sm">
              <Users className="h-3.5 w-3.5" /> Manage Teams
            </ButtonLink>
            <ButtonLink href="/organizer/assignments" variant="secondary" size="sm">
              <CheckSquare className="h-3.5 w-3.5" /> Assign Judges
            </ButtonLink>
            <ButtonLink href="/organizer/rubric" variant="secondary" size="sm">
              <ListChecks className="h-3.5 w-3.5" /> Configure Rubric
            </ButtonLink>
            <ButtonLink href="/organizer/results" size="sm">
              <Trophy className="h-3.5 w-3.5 text-brass-bright" /> Review Results
            </ButtonLink>
          </div>
        </Card>

        {/* 6 Operational Stats */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          <StatCard label="Registrations" value={selectedEvent.participantCount} />
          <StatCard label="Teams" value={teams.length} href="/organizer/teams" />
          <StatCard
            label="Submissions"
            value={submissions.length}
            sublabel={`${finalizedSubs.length} finalized`}
            href="/organizer/submissions"
          />
          <StatCard label="Judges" value={judges.length} href="/organizer/judges" />
          <StatCard
            label="Pending Evals"
            value={pendingEvals}
            accent={pendingEvals > 0 ? "vermilion" : "pine"}
            href="/organizer/judging"
          />
          <StatCard
            label="Completed Evals"
            value={completedEvals}
            accent="pine"
            href="/organizer/judging"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Tasks Needing Attention + Progress */}
          <div className="lg:col-span-7 space-y-6">
            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-editorial text-xl font-semibold text-ink flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-vermilion" />
                  Needs Organizer Attention
                </h3>
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash">
                  {tasks.length} open
                </span>
              </div>
              <div className="divide-y divide-stone/75">
                {tasks.map((task) => (
                  <Link
                    key={task.label}
                    href={task.href}
                    className="py-3.5 flex items-center justify-between gap-4 hover:text-vermilion transition-colors"
                  >
                    <div>
                      <p className="text-sm font-semibold text-ink">{task.label}</p>
                      <p className="text-xs text-umber mt-0.5">{task.detail}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-ash shrink-0" />
                  </Link>
                ))}
              </div>
            </Card>

            <Card className="p-6 space-y-5">
              <h3 className="font-editorial text-xl font-semibold text-ink">
                Submission &amp; Judging Progress
              </h3>
              <ProgressBar
                value={finalizedSubs.length}
                max={Math.max(1, submissions.length)}
                tone="pine"
                label={`Finalized Submissions: ${finalizedSubs.length} of ${submissions.length}`}
                showPercent
              />
              <ProgressBar
                value={completedEvals}
                max={Math.max(1, assignments.length)}
                tone="vermilion"
                label={`Completed Evaluations: ${completedEvals} of ${assignments.length}`}
                showPercent
              />

              <div className="pt-2 border-t border-stone space-y-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash">
                  Judge Workload
                </p>
                <div className="space-y-2.5">
                  {judges.map((judge) => {
                    const jAssigned = assignments.filter((a) => a.judgeId === judge.id);
                    const jDone = jAssigned.filter((a) => a.status === "Submitted").length;
                    return (
                      <div key={judge.id} className="grid grid-cols-12 items-center gap-3 text-xs">
                        <span className="col-span-5 font-medium text-ink truncate">
                          {judge.name}
                        </span>
                        <div className="col-span-5">
                          <ProgressBar
                            value={jDone}
                            max={Math.max(1, jAssigned.length)}
                            tone={jDone === jAssigned.length && jAssigned.length > 0 ? "pine" : "ink"}
                          />
                        </div>
                        <span className="col-span-2 text-right font-mono text-ash font-tabular">
                          {jDone}/{jAssigned.length}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Card>
          </div>

          {/* Audit Activity */}
          <Card className="lg:col-span-5 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-xl font-semibold text-ink">
                Recent Audit Record
              </h3>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash">
                Recorded Actions
              </span>
            </div>
            <div className="divide-y divide-stone/75">
              {recentLogs.map((log) => (
                <div key={log.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">{log.action}</span>
                    <span className="font-mono text-[10px] text-ash">
                      {formatRelativeTime(log.timestamp)}
                    </span>
                  </div>
                  <p className="text-xs text-umber leading-relaxed">{log.detail}</p>
                  <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-ash">
                    {log.actor} ({log.role})
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Announcement Modal */}
        <Modal
          open={annOpen}
          onClose={() => setAnnOpen(false)}
          title="Post Event Announcement"
          description="Announcements appear on participant Mission Scrolls dashboards."
          size="sm"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!annTitle.trim() || !annBody.trim()) return;
              postAnnouncement(selectedEvent.id, annTitle, annBody, annPinned);
              setAnnTitle("");
              setAnnBody("");
              setAnnOpen(false);
              pushToast("Announcement posted", "Visible to participants in this event.", "success");
            }}
            className="space-y-4"
          >
            <Input
              label="Headline"
              placeholder="e.g. Final submission reminder"
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              required
            />
            <Textarea
              label="Message"
              placeholder="Concise operational guidance for teams…"
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              required
            />
            <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={annPinned}
                onChange={(e) => setAnnPinned(e.target.checked)}
                className="accent-ink"
              />
              Pin to top of participant dashboards
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-stone">
              <Button variant="secondary" onClick={() => setAnnOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Publish Notice</Button>
            </div>
          </form>
        </Modal>
      </PageTransition>
    </WorkspaceShell>
  );
}
