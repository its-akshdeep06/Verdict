"use client";

import { useEffect, useMemo, useState } from "react";
import { RefreshCw, ShieldCheck, Users, ClipboardCheck } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Button, ButtonLink, Card, ProgressBar, StatusBadge } from "@/components/ui/Primitives";
import { DataTable, EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { organizerApi } from "@/services/verdictService";

interface ProjectProgress {
  id: string;
  docketId: string;
  title: string;
  teamName: string;
  trackName: string;
  submissionStatus: string;
  required: number;
  received: number;
  pending: number;
  isComplete: boolean;
  assignedJudgeNames: string[];
}

type ProgressResponse = Extract<Awaited<ReturnType<typeof organizerApi.judgingProgress>>, { ok: true }>["data"];

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

function toText(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function mapProjectProgress(response: ProgressResponse): ProjectProgress[] {
  return response.projects.map((raw) => {
    const project = raw as Record<string, unknown>;
    const submission = toRecord(project.submission ?? project.sub);
    const team = toRecord(project.team);
    const track = toRecord(project.track);
    const assignments = Array.isArray(project.assignments) ? project.assignments : [];
    const assignedJudgeNames = assignments.map((value) => {
      const assignment = toRecord(value);
      const judge = toRecord(assignment.judge);
      return toText(assignment.judgeName ?? assignment.judge_name ?? judge.name, "Assigned judge");
    });
    const required = Number(project.required ?? project.requiredJudges ?? project.required_judges ?? response.requiredJudgesPerProject);
    const received = Number(project.received ?? project.assignedCount ?? assignments.length);
    return {
      id: toText(project.submissionId ?? project.submission_id ?? submission.id ?? project.id),
      docketId: toText(project.docketId ?? project.docket_id ?? submission.docket_id, "—"),
      title: toText(project.title ?? submission.title, "Untitled Project"),
      teamName: toText(project.teamName ?? project.team_name ?? team.name, "Team"),
      trackName: toText(project.trackName ?? project.track_name ?? track.name, "Unassigned"),
      submissionStatus: toText(project.submissionStatus ?? project.submission_status ?? submission.status, "Submitted"),
      required,
      received,
      pending: Number(project.pending ?? Math.max(0, required - received)),
      isComplete: Boolean(project.isComplete ?? project.is_complete ?? (received >= required)),
      assignedJudgeNames,
    };
  });
}

export default function OrganizerJudgingProgressPage() {
  const { hydrated, currentUser, selectedEvent } = useVerdict();
  const [projects, setProjects] = useState<ProjectProgress[]>([]);
  const [requiredJudges, setRequiredJudges] = useState(3);
  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const eventId = selectedEvent?.id;
  const eventSlug = selectedEvent?.slug;
  const loading = Boolean(eventId && loadedEventId !== eventId);

  useEffect(() => {
    if (!eventId || !eventSlug || !currentUser) return;
    let active = true;
    organizerApi.judgingProgress(eventSlug).then((result) => {
      if (!active) return;
      if (!result.ok) {
        setProjects([]);
        setLoadError(result.error.message);
        setLoadedEventId(eventId);
        return;
      }
      const mapped = mapProjectProgress(result.data);
      setProjects(mapped);
      setRequiredJudges(result.data.requiredJudgesPerProject);
      setLoadError(null);
      setLoadedEventId(eventId);
    }).catch((error: unknown) => {
      if (!active) return;
      setProjects([]);
      setLoadError(error instanceof Error ? error.message : "Unable to load judging progress.");
      setLoadedEventId(eventId);
    });
    return () => { active = false; };
  }, [eventId, eventSlug, currentUser, reloadKey]);

  const completed = projects.filter((project) => project.isComplete).length;
  const assignmentsTotal = projects.reduce((total, project) => total + project.required, 0);
  const assignmentsReceived = projects.reduce((total, project) => total + project.received, 0);
  const pending = Math.max(0, assignmentsTotal - assignmentsReceived);
  const incomplete = useMemo(() => projects.filter((project) => !project.isComplete), [projects]);

  if (!hydrated) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Judging Progress" breadcrumb="Organizer Workspace"><div className="py-16 text-center text-sm text-ash">Loading judging progress…</div></WorkspaceShell>;
  }

  if (!selectedEvent || !currentUser) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Judging Progress" breadcrumb="Organizer Workspace"><NoEventSelected /></WorkspaceShell>;
  }

  if (loading) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Judging Progress" breadcrumb={"Organizer Workspace · " + selectedEvent.name}><div className="py-16 text-center text-sm text-ash">Loading operational assignment counts…</div></WorkspaceShell>;
  }

  if (loadError) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Judging Progress" breadcrumb={"Organizer Workspace · " + selectedEvent.name}><EmptyState title="Judging progress unavailable" description={loadError} action={<Button variant="secondary" onClick={() => { setLoadedEventId(null); setReloadKey((value) => value + 1); }}>Retry</Button>} /></WorkspaceShell>;
  }

  return (
    <WorkspaceShell requiredRole="organizer" pageTitle="Judging Progress" breadcrumb={"Organizer Workspace · " + selectedEvent.name}>
      <PageTransition className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-umber">Operational completion only. Each project requires {requiredJudges} independent judges. Scores, comments, rankings, and tie indicators remain concealed until official reveal.</p>
          <Button variant="secondary" size="sm" onClick={() => setReloadKey((value) => value + 1)}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Projects" value={projects.length} />
          <Stat label="Panels Complete" value={completed} />
          <Stat label="Assignments Needed" value={assignmentsTotal} />
          <Stat label="Assignments Pending" value={pending} />
        </div>

        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-editorial text-xl font-semibold text-ink">Event Judging Completion</h2>
            <StatusBadge status={completed + " / " + projects.length + " complete"} />
          </div>
          <ProgressBar value={assignmentsReceived} max={Math.max(1, assignmentsTotal)} tone="pine" label={"Operational assignments completed: " + assignmentsReceived + " / " + assignmentsTotal} showPercent />
          <div className="border border-stone rounded-lg divide-y divide-stone">
            {projects.map((project) => (
              <div key={project.id} className="p-4 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] uppercase text-ash">{project.docketId} · {project.trackName}</p>
                    <p className="text-sm font-semibold text-ink">{project.title}</p>
                    <p className="text-xs text-umber">{project.teamName}</p>
                  </div>
                  {project.isComplete ? <StatusBadge status="Panel Complete" /> : <StatusBadge status="Assignments Pending" />}
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex-1"><ProgressBar value={project.received} max={Math.max(1, project.required)} tone={project.isComplete ? "pine" : "ink"} /></div>
                  <span className="font-mono text-[10px] text-ash tabular-nums">{project.received}/{project.required}</span>
                </div>
                {project.assignedJudgeNames.length > 0 && (
                  <p className="text-[11px] text-ash">Assigned reviewers: {project.assignedJudgeNames.join(" · ")}</p>
                )}
              </div>
            ))}
            {projects.length === 0 && <p className="p-5 text-sm text-ash">No submitted projects are awaiting evaluation.</p>}
          </div>
        </Card>

        {incomplete.length > 0 && (
          <Card className="p-5 space-y-3">
            <h2 className="font-editorial text-lg font-semibold text-ink flex items-center gap-2"><Users className="h-4 w-4" /> Incomplete Panels</h2>
            <p className="text-xs text-umber">These projects still need one or more eligible, non-conflicted judge assignments.</p>
            <DataTable
              rows={incomplete}
              columns={[
                { key: "project", header: "Project", render: (project) => <div><p className="font-semibold text-ink">{project.title}</p><p className="text-xs text-ash">{project.docketId}</p></div> },
                { key: "received", header: "Assigned", render: (project) => <span className="font-mono text-xs">{project.received}/{project.required}</span> },
                { key: "pending", header: "Pending", render: (project) => <span className="font-mono text-xs text-vermilion">{project.pending}</span> },
              ]}
            />
            <ButtonLink href="/organizer/assignments" variant="secondary" size="sm"><ClipboardCheck className="h-3.5 w-3.5" /> Open Assignment Board</ButtonLink>
          </Card>
        )}

        <div className="border border-pine-border bg-pine-soft/40 p-4 rounded-lg flex gap-2.5 text-xs text-umber">
          <ShieldCheck className="h-4 w-4 text-pine shrink-0" />
          Judge evaluations remain sealed. This page does not read or calculate any score-derived result before reveal.
        </div>
      </PageTransition>
    </WorkspaceShell>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return <Card className="p-4"><p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash">{label}</p><p className="font-editorial text-2xl font-semibold text-ink mt-1">{value}</p></Card>;
}
