"use client";

import React, { useEffect, useRef, useState } from "react";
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
  StatCard,
  StatusBadge,
  Textarea,
} from "@/components/ui/Primitives";
import { Modal } from "@/components/ui/Overlays";
import { EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { eventsApi, organizerApi } from "@/services/verdictService";
import { useToast } from "@/components/ui/Toast";
import { formatRelativeTime } from "@/lib/formatters";

type DashboardResponse = Extract<
  Awaited<ReturnType<typeof organizerApi.dashboard>>,
  { ok: true }
>["data"];

interface JudgeWorkload {
  id: string;
  name: string;
  assignedCount: number;
  completedCount: number;
}

interface AuditEntry {
  id: string;
  action: string;
  detail: string;
  role: string;
  timestamp: string;
}

export default function OrganizerDashboardPage() {
  const { pushToast } = useToast();
  const { hydrated, currentUser, selectedEvent } = useVerdict();
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [judges, setJudges] = useState<JudgeWorkload[]>([]);
  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [annOpen, setAnnOpen] = useState(false);
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annPinned, setAnnPinned] = useState(true);
  const [posting, setPosting] = useState(false);

  const eventId = selectedEvent?.id;
  const eventSlug = selectedEvent?.slug;
  const loading = Boolean(eventId && loadedEventId !== eventId);

  const eventIdRef = useRef<string | undefined>(eventId);
  useEffect(() => {
    eventIdRef.current = eventId;
    // Reset event-scoped announcement state when the selected event changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAnnOpen(false);
    setAnnTitle("");
    setAnnBody("");
    setAnnPinned(true);
    setPosting(false);
  }, [eventId]);

  useEffect(() => {
    if (!eventId || !eventSlug || !currentUser) return;
    let active = true;

    Promise.all([
      organizerApi.dashboard(eventSlug),
      organizerApi.judges(eventSlug),
    ]).then(([dashboardResult, judgesResult]) => {
      if (!active) return;
      if (!dashboardResult.ok) {
        setDashboard(null);
        setJudges([]);
        setLoadError(dashboardResult.error.message);
        setLoadedEventId(eventId);
        return;
      }
      if (!judgesResult.ok) {
        setDashboard(dashboardResult.data);
        setJudges([]);
        setLoadError(judgesResult.error.message);
        setLoadedEventId(eventId);
        return;
      }

      setDashboard(dashboardResult.data);
      setJudges(judgesResult.data.judges.map((raw) => {
        const judge = raw as Record<string, unknown>;
        return {
          id: String(judge.id ?? ""),
          name: String(judge.name ?? "Judge"),
          assignedCount: Number(judge.assignedCount ?? 0),
          completedCount: Number(judge.completedCount ?? 0),
        };
      }));
      setLoadError(null);
      setLoadedEventId(eventId);
    }).catch((error: unknown) => {
      if (!active) return;
      setDashboard(null);
      setJudges([]);
      setLoadError(error instanceof Error ? error.message : "Unable to load organizer dashboard.");
      setLoadedEventId(eventId);
    });

    return () => {
      active = false;
    };
  }, [eventId, eventSlug, currentUser, reloadKey]);

  if (!hydrated) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Organizer Dashboard" breadcrumb="Organizer Workspace">
        <div className="py-16 text-center text-sm text-ash">Loading Organizer Workspace…</div>
      </WorkspaceShell>
    );
  }

  if (!selectedEvent || !currentUser) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Organizer Dashboard" breadcrumb="Organizer Workspace">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  if (loading) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Organizer Dashboard" breadcrumb={"Organizer Workspace · " + selectedEvent.name}>
        <div className="py-16 text-center text-sm text-ash">Loading operational counts and audit activity…</div>
      </WorkspaceShell>
    );
  }

  if (!dashboard) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Organizer Dashboard" breadcrumb={"Organizer Workspace · " + selectedEvent.name}>
        <EmptyState title="Organizer dashboard unavailable" description={loadError ?? "Unable to load this event's operational dashboard."} action={<Button variant="secondary" onClick={() => { setLoadedEventId(null); setReloadKey((value) => value + 1); }}>Retry</Button>} />
      </WorkspaceShell>
    );
  }

  const counts = dashboard.counts;
  const revealed = dashboard.event.isRevealed;
  const schedule = dashboard.schedule as Record<string, string | null> | null;
  const recentLogs: AuditEntry[] = dashboard.recentAudit.map((raw) => {
    const entry = raw as Record<string, unknown>;
    const entityType = String(entry.entity_type ?? "event");
    const reason = typeof entry.reason === "string" ? entry.reason : "";
    return {
      id: String(entry.id ?? ""),
      action: String(entry.action ?? "recorded_action").replaceAll("_", " "),
      detail: reason || entityType + " record updated",
      role: String(entry.actor_role ?? "system"),
      timestamp: String(entry.created_at ?? ""),
    };
  });

  const tasks: { label: string; detail: string; href: string }[] = [];
  if (counts.evaluationsPending > 0) {
    tasks.push({
      label: counts.evaluationsPending + " evaluation(s) pending",
      detail: "Track progress across assigned projects. Individual scores remain concealed until reveal.",
      href: "/organizer/judging",
    });
  }
  if (counts.conflictsDeclared > 0) {
    tasks.push({
      label: counts.conflictsDeclared + " declared conflict(s)",
      detail: "Review conflict coverage and arrange eligible replacement assignments.",
      href: "/organizer/assignments",
    });
  }
  if (dashboard.event.status !== "Published") {
    tasks.push({
      label: "Public results remain unpublished",
      detail: "Check the publication schedule and operational readiness when the judging process is complete.",
      href: "/organizer/results",
    });
  }

  const handlePostAnnouncement = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!eventSlug || !annTitle.trim() || !annBody.trim() || posting) return;
    setPosting(true);
    const requestEventId = eventId;
    const result = await eventsApi.postAnnouncement(eventSlug, {
      title: annTitle.trim(),
      body: annBody.trim(),
      pinned: annPinned,
    });
    if (eventIdRef.current !== requestEventId) return;
    setPosting(false);
    if (!result.ok) {
      pushToast("Announcement not posted", result.error.message, "error");
      return;
    }
    setAnnTitle("");
    setAnnBody("");
    setAnnPinned(true);
    setAnnOpen(false);
    pushToast("Announcement posted", "Visible to participants in this event.", "success");
  };

  return (
    <WorkspaceShell
      requiredRole="organizer"
      pageTitle="Organizer Dashboard"
      breadcrumb={"Organizer Workspace · " + selectedEvent.name}
    >
      <PageTransition className="space-y-6">
        <Card className="p-6 border-t-[3px] border-t-vermilion bg-ivory">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-vermilion font-semibold">
                  {dashboard.event.docketCode}
                </span>
                <StatusBadge status={dashboard.event.status} />
                {revealed && <StatusBadge status="Review Revealed" />}
              </div>
              <h2 className="font-editorial text-3xl font-semibold text-ink tracking-[-0.02em]">
                {dashboard.event.name}
              </h2>
              <p className="text-xs text-umber">
                {schedule?.judging_closes_at ? (
                  <>
                    Judging cutoff:{" "}
                    <Countdown targetIso={schedule.judging_closes_at} timezone={dashboard.event.ianaTimezone} compact />
                  </>
                ) : schedule?.results_announcement_at ? (
                  <>
                    Results announcement:{" "}
                    <Countdown targetIso={schedule.results_announcement_at} timezone={dashboard.event.ianaTimezone} compact />
                  </>
                ) : "Event milestone schedule not configured"}
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex flex-col gap-1">
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-ash">Event Stage</span>
                <StatusBadge status={dashboard.event.status} />
              </div>
              <Button variant="secondary" size="md" onClick={() => setAnnOpen(true)}>
                <Megaphone className="h-3.5 w-3.5" />
                Post Notice
              </Button>
            </div>
          </div>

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

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          <StatCard label="Registrations" value={counts.participants} />
          <StatCard label="Teams" value={counts.teams} href="/organizer/teams" />
          <StatCard
            label="Submissions"
            value={counts.submissionsTotal}
            sublabel={counts.submissionsFinalized + " finalized"}
            href="/organizer/submissions"
          />
          <StatCard label="Judges" value={counts.judges} href="/organizer/judges" />
          <StatCard
            label="Pending Evals"
            value={counts.evaluationsPending}
            accent={counts.evaluationsPending > 0 ? "vermilion" : "pine"}
            href="/organizer/judging"
          />
          <StatCard
            label="Completed Evals"
            value={counts.evaluationsCompleted}
            accent="pine"
            href="/organizer/judging"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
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
              {tasks.length === 0 ? (
                <p className="text-sm text-ash py-3">No operational alerts for this event.</p>
              ) : (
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
              )}
            </Card>

            <Card className="p-6 space-y-5">
              <h3 className="font-editorial text-xl font-semibold text-ink">
                Submission &amp; Judging Progress
              </h3>
              <ProgressBar
                value={counts.submissionsFinalized}
                max={Math.max(1, counts.submissionsTotal)}
                tone="pine"
                label={"Finalized Submissions: " + counts.submissionsFinalized + " of " + counts.submissionsTotal}
                showPercent
              />
              <ProgressBar
                value={counts.evaluationsCompleted}
                max={Math.max(1, counts.assignmentsTotal)}
                tone="vermilion"
                label={"Completed Evaluations: " + counts.evaluationsCompleted + " of " + counts.assignmentsTotal}
                showPercent
              />

              <div className="pt-2 border-t border-stone space-y-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash">
                  Judge Workload
                </p>
                {judges.length === 0 ? (
                  <p className="text-xs text-ash">No judges have been invited to this event yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {judges.map((judge) => (
                      <div key={judge.id} className="grid grid-cols-12 items-center gap-3 text-xs">
                        <span className="col-span-5 font-medium text-ink truncate">{judge.name}</span>
                        <div className="col-span-5">
                          <ProgressBar
                            value={judge.completedCount}
                            max={Math.max(1, judge.assignedCount)}
                            tone={judge.completedCount >= judge.assignedCount && judge.assignedCount > 0 ? "pine" : "ink"}
                          />
                        </div>
                        <span className="col-span-2 text-right font-mono text-ash font-tabular">
                          {judge.completedCount}/{judge.assignedCount}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </div>

          <Card className="lg:col-span-5 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-xl font-semibold text-ink">Recent Audit Record</h3>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash">Recorded Actions</span>
            </div>
            {recentLogs.length === 0 ? (
              <p className="text-sm text-ash py-3">No audit actions have been recorded yet.</p>
            ) : (
              <div className="divide-y divide-stone/75">
                {recentLogs.map((log) => (
                  <div key={log.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-ink">{log.action}</span>
                      <span className="font-mono text-[10px] text-ash">{formatRelativeTime(log.timestamp)}</span>
                    </div>
                    <p className="text-xs text-umber leading-relaxed">{log.detail}</p>
                    <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-ash">Actor role: {log.role}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <Modal
          open={annOpen}
          onClose={() => setAnnOpen(false)}
          title="Post Event Announcement"
          description="Announcements appear on participant dashboards."
          size="sm"
        >
          <form onSubmit={handlePostAnnouncement} className="space-y-4">
            <Input
              label="Headline"
              placeholder="e.g. Final submission reminder"
              value={annTitle}
              onChange={(event) => setAnnTitle(event.target.value)}
              required
            />
            <Textarea
              label="Message"
              placeholder="Concise operational guidance for teams…"
              value={annBody}
              onChange={(event) => setAnnBody(event.target.value)}
              required
            />
            <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={annPinned}
                onChange={(event) => setAnnPinned(event.target.checked)}
                className="accent-ink"
              />
              Pin to top of participant dashboards
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-stone">
              <Button variant="secondary" onClick={() => setAnnOpen(false)}>Cancel</Button>
              <Button type="submit" loading={posting} disabled={posting}>Publish Notice</Button>
            </div>
          </form>
        </Modal>
      </PageTransition>
    </WorkspaceShell>
  );
}
