"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  FileText,
  Pin,
  Trophy,
  Users,
} from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import {
  ButtonLink,
  Card,
  Countdown,
  ProgressBar,
  StatusBadge,
} from "@/components/ui/Primitives";
import { NoEventSelected } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { getMyTeam, getTeamSubmission } from "@/services/verdictService";
import { formatDateTime } from "@/lib/formatters";
import { validateFullSubmission } from "@/lib/validators";

export default function ParticipantDashboardPage() {
  const { state, currentUser, selectedEvent } = useVerdict();

  if (!selectedEvent || !currentUser) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Mission Dashboard" breadcrumb="Mission Scrolls">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  const team = getMyTeam(state, selectedEvent.id, currentUser.id);
  const submission = team ? getTeamSubmission(state, selectedEvent.id, team.id) : undefined;
  const announcements = state.announcements.filter((a) => a.eventId === selectedEvent.id);
  const isFinalized = submission?.status === "Submitted" || submission?.status === "Locked";
  const validation = submission ? validateFullSubmission(submission) : { isValid: false };

  const checklist = [
    {
      label: "Register for event",
      done: true,
      href: `/events/${selectedEvent.slug}`,
    },
    {
      label: "Create or join a team",
      done: Boolean(team),
      href: "/participant/team",
    },
    {
      label: "Complete all 5 submission steps",
      done: validation.isValid || isFinalized,
      href: "/participant/submission",
    },
    {
      label: "Review judge-facing preview",
      done: isFinalized,
      href: "/participant/submission/preview",
    },
    {
      label: "Submit and receive docket receipt",
      done: isFinalized,
      href: "/participant/submission/status",
    },
  ];
  const completedCount = checklist.filter((c) => c.done).length;

  const nextAction = !team
    ? {
        title: "Form or join your team",
        desc: "You need an active team (solo allowed if permitted by event rules) before starting a project dossier.",
        cta: "Open My Team",
        href: "/participant/team",
      }
    : !submission
    ? {
        title: "Start your project submission",
        desc: "Walk through the calm five-step Mission Scroll wizard. Save drafts anytime before the cutoff.",
        cta: "Start Submission",
        href: "/participant/submission",
      }
    : submission.status === "Draft" || submission.status === "Reopened"
    ? {
        title:
          submission.status === "Reopened"
            ? "Update your reopened submission"
            : "Continue & finalize your draft",
        desc:
          submission.status === "Reopened"
            ? `Organizer reopened this entry. Reason: ${submission.reopenedReason ?? "Update requested."}`
            : `"${submission.title || "Untitled draft"}" is saved. Complete all required fields and submit before the deadline.`,
        cta: "Continue Submission",
        href: "/participant/submission",
      }
    : {
        title: "Submission locked — check receipt",
        desc: `Your dossier (${submission.docketId}) is safely recorded for independent judging.`,
        cta: "View Receipt",
        href: "/participant/submission/status",
      };

  return (
    <WorkspaceShell
      requiredRole="participant"
      pageTitle="Mission Dashboard"
      breadcrumb={`Mission Scrolls · ${selectedEvent.name}`}
    >
      <PageTransition className="space-y-6">
        {/* Hero Greeting Card */}
        <Card className="p-6 sm:p-8 border-t-[3px] border-t-pine bg-ivory">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-pine font-semibold">
                  {selectedEvent.docketCode} · {selectedEvent.name}
                </span>
                <StatusBadge status={selectedEvent.status} />
              </div>
              <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-ink tracking-[-0.025em] leading-[1.08]">
                Good to see you, {currentUser.name.split(" ")[0]}.
              </h2>
              <p className="text-sm text-umber leading-relaxed">
                {selectedEvent.status === "Published"
                  ? "Final results are approved and published. Visit the Hall of Champions to inspect the leaderboard."
                  : "Track your team readiness, finish every submission section, and lock your project dossier before cutoff."}
              </p>
            </div>
            <div className="shrink-0">
              {selectedEvent.status === "Published" ? (
                <ButtonLink href={`/events/${selectedEvent.slug}/results`} size="lg">
                  <Trophy className="h-4 w-4 text-brass-bright" />
                  View Published Results
                </ButtonLink>
              ) : (
                <Countdown
                  targetIso={selectedEvent.dates.submissionDeadline}
                  timezone={selectedEvent.timezone}
                  label="Submission Cutoff"
                />
              )}
            </div>
          </div>
        </Card>

        {/* Primary 4 Clickable Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <Link href="/participant/team" className="group block">
            <Card className="lift-card-subtle p-5 h-full flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                    My Team
                  </span>
                  <Users className="h-4 w-4 text-ash group-hover:text-pine transition-colors" />
                </div>
                <p className="font-editorial text-2xl font-semibold text-ink leading-tight">
                  {team ? team.name : "No team yet"}
                </p>
                <p className="text-xs text-umber">
                  {team
                    ? `${team.members.length} of ${selectedEvent.rules.maxTeamSize} members · ${team.inviteCode}`
                    : "Create a team or join with an invite code."}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-ink">
                Manage <ArrowRight className="h-3 w-3" />
              </span>
            </Card>
          </Link>

          <Link href="/participant/submission" className="group block">
            <Card className="lift-card-subtle p-5 h-full flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                    My Submission
                  </span>
                  <FileText className="h-4 w-4 text-ash group-hover:text-pine transition-colors" />
                </div>
                <p className="font-editorial text-2xl font-semibold text-ink leading-tight">
                  {submission?.title || "Not started"}
                </p>
                <p className="text-xs text-umber">
                  {submission
                    ? `${submission.docketId} · Updated ${formatDateTime(submission.updatedAt, selectedEvent.timezone).split(" (")[0]}`
                    : "Begin the five-step submission wizard."}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-ink">
                {submission ? "Open Dossier" : "Start Submission"} <ArrowRight className="h-3 w-3" />
              </span>
            </Card>
          </Link>

          <Link href="/participant/submission/status" className="group block">
            <Card className="lift-card-subtle p-5 h-full flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                    Submission Status
                  </span>
                  <ClipboardCheck className="h-4 w-4 text-ash group-hover:text-pine transition-colors" />
                </div>
                <div>
                  <StatusBadge status={submission?.status ?? "Not Started"} />
                </div>
                <p className="text-xs text-umber">
                  {isFinalized
                    ? "Locked receipt issued for independent judging."
                    : submission?.status === "Reopened"
                    ? "Reopened with recorded organizer reason."
                    : "Drafts do not enter judging until submitted."}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-ink">
                View Receipt <ArrowRight className="h-3 w-3" />
              </span>
            </Card>
          </Link>

          <Card className="p-5 h-full bg-chamber text-paper border-chamber hover:border-brass/60 transition-all duration-200 hover:-translate-y-[2px] hover:shadow-lg flex flex-col justify-between">
            <div className="space-y-2.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-brass-bright">
                Next Action
              </span>
              <p className="font-editorial text-xl font-semibold text-paper leading-snug">
                {nextAction.title}
              </p>
              <p className="text-xs text-stone/85 leading-relaxed">{nextAction.desc}</p>
            </div>
            <Link
              href={nextAction.href}
              className="mt-4 inline-flex items-center justify-center gap-1.5 bg-paper text-ink hover:bg-bone py-2 text-xs font-semibold rounded-lg transition-all duration-200 hover:-translate-y-[1px]"
            >
              {nextAction.cta}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Card>
        </div>

        {/* Lower Split: Checklist + Announcements / Schedule */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Checklist */}
          <Card className="lg:col-span-5 p-6 space-y-5">
            <div className="space-y-2">
              <h3 className="font-editorial text-xl font-semibold text-ink">
                Mission Checklist
              </h3>
              <ProgressBar
                value={completedCount}
                max={checklist.length}
                tone="pine"
                label={`${completedCount} of ${checklist.length} milestones complete`}
                showPercent
              />
            </div>

            <ul className="divide-y divide-stone/75">
              {checklist.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="flex items-center justify-between gap-3 py-3 text-sm hover:text-pine transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      {item.done ? (
                        <CheckCircle2 className="h-4 w-4 text-pine shrink-0" />
                      ) : (
                        <Circle className="h-4 w-4 text-stone-strong shrink-0" />
                      )}
                      <span className={item.done ? "text-ash line-through" : "text-ink font-medium"}>
                        {item.label}
                      </span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-ash shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          {/* Announcements & Compact Schedule */}
          <div className="lg:col-span-7 space-y-6">
            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-editorial text-xl font-semibold text-ink">
                  Pinned Announcements
                </h3>
                <Pin className="h-4 w-4 text-vermilion" />
              </div>
              {announcements.length === 0 ? (
                <p className="text-sm text-ash">No announcements posted yet.</p>
              ) : (
                <div className="space-y-3">
                  {announcements.map((ann) => (
                    <div
                      key={ann.id}
                      className="border border-stone bg-paper-soft px-4 py-3.5 rounded-lg space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-ink">{ann.title}</p>
                        {ann.pinned && <StatusBadge status="Pinned" />}
                      </div>
                      <p className="text-xs text-umber leading-relaxed">{ann.body}</p>
                      <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-ash pt-1">
                        {ann.author}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-editorial text-xl font-semibold text-ink flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-vermilion" />
                  Compact Schedule
                </h3>
                <Link
                  href={`/events/${selectedEvent.slug}#schedule`}
                  className="font-mono text-[10px] uppercase tracking-[0.1em] text-umber hover:text-vermilion"
                >
                  Full Event Info →
                </Link>
              </div>
              <div className="divide-y divide-stone/75">
                {selectedEvent.schedule.slice(0, 4).map((sch) => (
                  <div key={sch.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                    <span className="font-medium text-ink">
                      <span className="font-editorial italic text-vermilion mr-1.5">
                        {sch.phase}.
                      </span>
                      {sch.title}
                    </span>
                    <span className="font-mono text-[11px] text-ash">{sch.dateTime}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </PageTransition>
    </WorkspaceShell>
  );
}
