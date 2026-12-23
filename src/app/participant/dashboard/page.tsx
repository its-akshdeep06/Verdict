"use client";

import { useEffect, useState } from "react";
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
  Button,
  ButtonLink,
  Card,
  Countdown,
  ProgressBar,
  StatusBadge,
} from "@/components/ui/Primitives";
import { EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { eventsApi, submissionsApi, teamsApi } from "@/services/verdictService";
import { formatDateTime } from "@/lib/formatters";
import { validateFullSubmission } from "@/lib/validators";
import type { Submission } from "@/types/verdict";

interface DashboardSubmission {
  id: string;
  docketId: string;
  title: string;
  tagline: string;
  status: string;
  updatedAt: string;
  reopenedReason?: string;
  reopenedDeadline?: string;
  validationFields: Partial<Submission>;
}

interface DashboardData {
  team: null | {
    id: string;
    name: string;
    members: Array<{ userId: string; name: string; email: string; roleLabel: string; isLeader: boolean; joinedAt: string }>;
  };
  submission: DashboardSubmission | null;
  announcements: Array<{ id: string; title: string; body: string; pinned: boolean; author: string }>;
  maxTeamSize: number | null;
  submissionDeadline: string | null;
  submissionWindowState: "before" | "open" | "closed";
  schedule: Array<{ id: string; phase: string; title: string; dateTime: string }>;
}

export default function ParticipantDashboardPage() {
  const { hydrated, currentUser, selectedEvent } = useVerdict();
  const eventId = selectedEvent?.id;
  const eventSlug = selectedEvent?.slug;
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const loading = Boolean(eventId && loadedEventId !== eventId);

  useEffect(() => {
    if (!eventId || !eventSlug || !currentUser) return;
    let active = true;

    Promise.all([
      teamsApi.getMine(eventSlug),
      submissionsApi.getMine(eventSlug),
      eventsApi.announcements(eventSlug),
      eventsApi.getBySlug(eventSlug),
    ]).then(([teamResult, submissionResult, announcementResult, eventResult]) => {
      if (!active) return;
      const failure = [teamResult, submissionResult, announcementResult, eventResult].find((item) => !item.ok);
      if (failure && !failure.ok) {
        setDashboard(null);
        setLoadError(failure.error.message);
        setLoadedEventId(eventId);
        return;
      }

      if (!teamResult.ok || !submissionResult.ok || !announcementResult.ok || !eventResult.ok) return;

      const raw = submissionResult.data.submission as Record<string, unknown> | null;
      const readText = (key: string) => typeof raw?.[key] === "string" ? raw[key] as string : "";
      const readList = (key: string) => Array.isArray(raw?.[key]) ? (raw[key] as string[]) : [];
      const validationFields: Partial<Submission> = raw ? {
        title: readText("title"),
        tagline: readText("tagline"),
        trackId: readText("track_id"),
        problem: readText("problem"),
        targetUsers: readText("target_users"),
        solution: readText("solution"),
        valueProposition: readText("value_proposition"),
        differentiator: readText("differentiator"),
        features: readList("features"),
        techStack: readList("tech_stack"),
        githubUrl: readText("github_url"),
        liveDemoUrl: readText("live_demo_url"),
        videoUrl: readText("video_url"),
        preExistingWorkDisclosure: readText("pre_existing_work_disclosure"),
        aiToolsDisclosure: readText("ai_tools_disclosure"),
      } : {};

      const submission: DashboardSubmission | null = raw ? {
        id: readText("id"),
        docketId: readText("docket_id"),
        title: readText("title"),
        tagline: readText("tagline"),
        status: readText("status"),
        updatedAt: readText("updated_at"),
        reopenedReason: readText("reopened_reason") || undefined,
        reopenedDeadline: readText("reopened_deadline_at") || undefined,
        validationFields,
      } : null;

      setDashboard({
        team: teamResult.data.team
          ? { ...teamResult.data.team, members: teamResult.data.members }
          : null,
        submission,
        announcements: announcementResult.data.announcements.map((announcement) => ({
          id: announcement.id,
          title: announcement.title,
          body: announcement.body,
          pinned: announcement.pinned,
          author: "Event organizer",
        })),
        maxTeamSize: eventResult.data.rules?.max_team_size ?? null,
        submissionDeadline: eventResult.data.schedule?.submission_closes_at ?? null,
        submissionWindowState: submission?.status === "Reopened" && submission.reopenedDeadline
          ? (eventResult.data.schedule?.server_now && Date.parse(eventResult.data.schedule.server_now) <= Date.parse(submission.reopenedDeadline) ? "open" : "closed")
          : eventResult.data.schedule?.submission_window_state ?? "before",
        schedule: eventResult.data.scheduleItems.map((item) => ({
          id: item.id,
          phase: item.phase,
          title: item.title,
          dateTime: item.display_time,
        })),
      });
      setLoadError(null);
      setLoadedEventId(eventId);
    }).catch((error: unknown) => {
      if (!active) return;
      setDashboard(null);
      setLoadError(error instanceof Error ? error.message : "Unable to load your event workspace.");
      setLoadedEventId(eventId);
    });

    return () => {
      active = false;
    };
  }, [eventId, eventSlug, currentUser, reloadKey]);

  if (!hydrated) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Mission Dashboard" breadcrumb="Participant Workspace">
        <div className="py-16 text-center text-sm text-ash">Loading Participant Workspace…</div>
      </WorkspaceShell>
    );
  }

  if (!selectedEvent || !currentUser) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Mission Dashboard" breadcrumb="Participant Workspace">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  if (loading) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Mission Dashboard" breadcrumb={"Participant Workspace · " + selectedEvent.name}>
        <div className="py-16 text-center text-sm text-ash">Loading your team and submission…</div>
      </WorkspaceShell>
    );
  }

  if (!dashboard) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Mission Dashboard" breadcrumb={"Participant Workspace · " + selectedEvent.name}>
        <EmptyState title="Mission data unavailable" description={loadError ?? "Unable to load this event's participant data."} action={<Button variant="secondary" onClick={() => { setLoadedEventId(null); setReloadKey((value) => value + 1); }}>Retry</Button>} />
      </WorkspaceShell>
    );
  }

  const { team, submission, announcements } = dashboard;
  const isFinalized = submission?.status === "Submitted" || submission?.status === "Locked";
  const validation = submission ? validateFullSubmission(submission.validationFields) : { isValid: false };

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

  const nextAction = selectedEvent.status === "Published"
    ? {
        title: "Results are published",
        desc: "The final results are available. Review the official leaderboard and your team’s outcome.",
        cta: "View Results",
        href: "/events/" + selectedEvent.slug + "/results",
      }
    : !team
    ? {
        title: "Form or join your team",
        desc: "You need an active team (solo allowed if permitted by event rules) before starting a project submission.",
        cta: "Open My Team",
        href: "/participant/team",
      }
    : !submission && dashboard.submissionWindowState !== "open"
    ? {
        title: dashboard.submissionWindowState === "before" ? "Prepare your project submission" : "Submission window closed",
        desc: dashboard.submissionWindowState === "before"
          ? "Get your project ready. The five-step submission form becomes available when the scheduled window opens."
          : "The submission window has closed. Contact the event organizer if you need an authorized extension.",
        cta: dashboard.submissionWindowState === "before" ? "Check Event Schedule" : "View Submission Window",
        href: dashboard.submissionWindowState === "before" ? "/events/" + selectedEvent.slug : "/participant/submission",
      }
    : !submission
    ? {
        title: "Start your project submission",
        desc: "The submission window is open. Complete the five-step form and submit before the cutoff.",
        cta: "Start Submission",
        href: "/participant/submission",
      }
    : (submission.status === "Draft" || submission.status === "Reopened") && dashboard.submissionWindowState !== "open"
    ? {
        title: dashboard.submissionWindowState === "before" ? "Submission opens soon" : "Submission window closed",
        desc: dashboard.submissionWindowState === "before"
          ? "Your project editor will be available when the event organizer opens submissions."
          : "The submission deadline has passed. Contact the event organizer if you need an authorized extension.",
        cta: dashboard.submissionWindowState === "before" ? "Check Event Schedule" : "View Submission Window",
        href: dashboard.submissionWindowState === "before" ? "/events/" + selectedEvent.slug : "/participant/submission",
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
        desc: `Your submission (${submission.docketId}) is safely recorded for independent judging.`,
        cta: "View Receipt",
        href: "/participant/submission/status",
      };

  return (
    <WorkspaceShell
      requiredRole="participant"
      pageTitle="Mission Dashboard"
      breadcrumb={`Participant Workspace · ${selectedEvent.name}`}
      mobileAction={{ href: nextAction.href, label: nextAction.cta }}
    >
      <PageTransition className="space-y-6">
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
                  ? "Final results are approved and published. Visit the Published Results to inspect the leaderboard."
                  : dashboard.submissionWindowState === "closed"
                  ? "The submission window has closed. Check your submission status or contact the organizer about an authorized extension."
                  : dashboard.submissionWindowState === "before"
                  ? "Get your team ready. The project editor becomes available when the scheduled submission window opens."
                  : "Track your team readiness, finish every submission section, and submit your project before the deadline."}
              </p>
            </div>
            <div className="shrink-0">
              {selectedEvent.status === "Published" ? (
                <ButtonLink href={`/events/${selectedEvent.slug}/results`} size="lg">
                  <Trophy className="h-4 w-4 text-brass-bright" />
                  View Published Results
                </ButtonLink>
              ) : dashboard.submissionDeadline ? (
                <Countdown targetIso={dashboard.submissionDeadline} timezone={selectedEvent.timezone} label="Submission Cutoff" />
              ) : (
                <p className="text-xs text-ash">Submission cutoff to be announced</p>
              )}
            </div>
          </div>
        </Card>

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
                    ? `${team.members.length} members`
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
                    : "The five-step wizard becomes available when submissions open."}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-ink">
                {submission ? "Open project" : "View Window"} <ArrowRight className="h-3 w-3" />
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

          <Card className="p-5 h-full !bg-chamber !text-paper border-chamber hover:border-brass/60 transition-all duration-200 hover:-translate-y-[2px] hover:shadow-lg flex flex-col justify-between">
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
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
                {dashboard.schedule.slice(0, 4).map((sch) => (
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
