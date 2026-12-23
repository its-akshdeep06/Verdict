"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Save, ShieldAlert, Users, RefreshCw } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Button, Card, ProgressBar, StatusBadge } from "@/components/ui/Primitives";
import { EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { organizerApi } from "@/services/verdictService";
import { useToast } from "@/components/ui/Toast";

interface JudgeItem {
  id: string;
  name: string;
  organization: string;
  roleStatus: string;
  assignedCount: number;
  completedCount: number;
  conflicts: Array<{ submissionId: string; reason: string | null }>;
}

interface AssignmentItem {
  id: string;
  judgeId: string;
  judgeName: string;
  status: string;
  conflictState: string;
}

interface ProjectItem {
  id: string;
  docketId: string;
  title: string;
  teamName: string;
  trackName: string;
  status: string;
  required: number;
  received: number;
  pending: number;
  isComplete: boolean;
  assignments: AssignmentItem[];
}

type ProgressResponse = Extract<Awaited<ReturnType<typeof organizerApi.judgingProgress>>, { ok: true }>["data"];
type JudgesResponse = Extract<Awaited<ReturnType<typeof organizerApi.judges>>, { ok: true }>["data"];

function mapProgressProjects(response: ProgressResponse): ProjectItem[] {
  return response.projects.map((raw) => {
    const project = raw as Record<string, unknown>;
    const nestedSubmission = (project.submission ?? project.sub ?? {}) as Record<string, unknown>;
    const assignmentsRaw = Array.isArray(project.assignments) ? project.assignments : [];
    const assignments = assignmentsRaw.map((value) => {
      const assignment = value as Record<string, unknown>;
      const judge = (assignment.judge ?? {}) as Record<string, unknown>;
      return {
        id: String(assignment.id ?? ""),
        judgeId: String(assignment.judgeId ?? assignment.judge_id ?? judge.id ?? ""),
        judgeName: String(assignment.judgeName ?? assignment.judge_name ?? judge.name ?? "Judge"),
        status: String(assignment.status ?? "Assigned"),
        conflictState: String(assignment.conflictState ?? assignment.conflict_state ?? "None"),
      };
    });

    const required = Number(project.required ?? project.requiredJudges ?? project.required_judges ?? response.requiredJudgesPerProject);
    const received = Number(project.received ?? project.assignedCount ?? assignments.length);
    const pending = Number(project.pending ?? Math.max(0, required - assignments.length));
    const isComplete = Boolean(project.isComplete ?? project.is_complete ?? project.complete ?? received >= required);

    return {
      id: String(project.submissionId ?? project.submission_id ?? nestedSubmission.id ?? project.id ?? ""),
      docketId: String(project.docketId ?? project.docket_id ?? nestedSubmission.docket_id ?? ""),
      title: String(project.title ?? nestedSubmission.title ?? "Untitled Project"),
      teamName: String(project.teamName ?? project.team_name ?? (project.team as Record<string, unknown> | undefined)?.name ?? "Team"),
      trackName: String(project.trackName ?? project.track_name ?? (project.track as Record<string, unknown> | undefined)?.name ?? "Unassigned Track"),
      status: String(project.status ?? nestedSubmission.status ?? "Submitted"),
      required,
      received,
      pending,
      isComplete,
      assignments,
    };
  });
}

function mapJudgeItems(response: JudgesResponse): JudgeItem[] {
  return response.judges.map((raw) => {
    const judge = raw as Record<string, unknown>;
    const conflictIds = Array.isArray(judge.declaredConflictSubmissionIds)
      ? judge.declaredConflictSubmissionIds
      : [];
    const conflicts = Array.isArray(judge.conflicts)
      ? judge.conflicts.map((value) => {
          const item = value as Record<string, unknown>;
          return {
            submissionId: String(item.submissionId ?? item.submission_id ?? ""),
            reason: typeof item.reason === "string" ? item.reason : null,
          };
        })
      : conflictIds.map((id) => ({ submissionId: String(id), reason: null }));

    return {
      id: String(judge.id ?? ""),
      name: String(judge.name ?? "Judge"),
      organization: String(judge.organization ?? ""),
      roleStatus: String(judge.roleStatus ?? "Invited"),
      assignedCount: Number(judge.assignedCount ?? 0),
      completedCount: Number(judge.completedCount ?? 0),
      conflicts,
    };
  });
}

export default function OrganizerAssignmentsPage() {
  const { pushToast } = useToast();
  const { hydrated, currentUser, selectedEvent } = useVerdict();
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [judges, setJudges] = useState<JudgeItem[]>([]);
  const [requiredJudges, setRequiredJudges] = useState(3);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedJudgeIds, setSelectedJudgeIds] = useState<string[]>([]);
  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const eventId = selectedEvent?.id;
  const eventSlug = selectedEvent?.slug;
  const loading = Boolean(eventId && loadedEventId !== eventId);

  useEffect(() => {
    if (!eventId || !eventSlug || !currentUser) return;
    let active = true;
    Promise.all([
      organizerApi.judgingProgress(eventSlug),
      organizerApi.judges(eventSlug),
    ]).then(([progressResult, judgesResult]) => {
      if (!active) return;
      if (!progressResult.ok) {
        setProjects([]);
        setJudges([]);
        setLoadError(progressResult.error.message);
        setLoadedEventId(eventId);
        return;
      }
      if (!judgesResult.ok) {
        setProjects(mapProgressProjects(progressResult.data));
        setJudges([]);
        setLoadError(judgesResult.error.message);
        setLoadedEventId(eventId);
        return;
      }

      const mappedProjects = mapProgressProjects(progressResult.data);
      setProjects(mappedProjects);
      setJudges(mapJudgeItems(judgesResult.data));
      setRequiredJudges(progressResult.data.requiredJudgesPerProject);
      setSelectedProjectId((previous) =>
        previous && mappedProjects.some((project) => project.id === previous)
          ? previous
          : mappedProjects[0]?.id ?? null
      );
      setLoadError(null);
      setLoadedEventId(eventId);
    }).catch((error: unknown) => {
      if (!active) return;
      setProjects([]);
      setJudges([]);
      setLoadError(error instanceof Error ? error.message : "Unable to load judging assignments.");
      setLoadedEventId(eventId);
    });
    return () => { active = false; };
  }, [eventId, eventSlug, currentUser, reloadKey]);

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === selectedProjectId) ?? null,
    [projects, selectedProjectId]
  );

  useEffect(() => {
    if (!selectedProject) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedJudgeIds([]);
      return;
    }
    const activeJudgeIds = new Set(
      judges.filter((judge) => judge.roleStatus === "Active").map((judge) => judge.id)
    );
    setSelectedJudgeIds(
      selectedProject.assignments
        .filter((assignment) =>
          !["Declared", "Recused", "Withdrawn"].includes(assignment.conflictState)
          && activeJudgeIds.has(assignment.judgeId)
        )
        .map((assignment) => assignment.judgeId)
        .filter(Boolean)
    );
  }, [selectedProjectId, selectedProject, judges]);

  if (!hydrated) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Judge Assignments" breadcrumb="Organizer Workspace"><div className="py-16 text-center text-sm text-ash">Loading assignment board…</div></WorkspaceShell>;
  }

  if (!selectedEvent || !currentUser) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Judge Assignments" breadcrumb="Organizer Workspace"><NoEventSelected /></WorkspaceShell>;
  }

  if (loading) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Judge Assignments" breadcrumb={"Organizer Workspace · " + selectedEvent.name}><div className="py-16 text-center text-sm text-ash">Loading submissions, judge eligibility, and existing assignments…</div></WorkspaceShell>;
  }

  if (loadError) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Judge Assignments" breadcrumb={"Organizer Workspace · " + selectedEvent.name}><EmptyState title="Assignment board unavailable" description={loadError} action={<Button variant="secondary" onClick={() => { setLoadedEventId(null); setReloadKey((value) => value + 1); }}>Retry</Button>} /></WorkspaceShell>;
  }

  const eligibleJudges = judges.filter((judge) => judge.roleStatus === "Active");
  const conflictsForSelected = selectedProject
    ? judges.filter((judge) => judge.conflicts.some((conflict) => conflict.submissionId === selectedProject.id))
    : [];

  const handleSave = async () => {
    if (!eventSlug || !selectedProject || saving) return;
    if (selectedJudgeIds.length !== requiredJudges) {
      pushToast("Judge panel incomplete", "Select exactly " + requiredJudges + " eligible judges for this project.", "error");
      return;
    }
    if (selectedJudgeIds.some((judgeId) => !judges.some((judge) => judge.id === judgeId && judge.roleStatus === "Active"))) {
      pushToast("Judge no longer eligible", "Only active judges who have accepted their event invitation can be assigned.", "error");
      return;
    }
    const conflictingIds = selectedJudgeIds.filter((judgeId) =>
      judges.find((judge) => judge.id === judgeId)?.conflicts.some((conflict) => conflict.submissionId === selectedProject.id)
    );
    if (conflictingIds.length > 0) {
      pushToast("Conflict detected", "A judge who declared a conflict cannot be assigned to this project.", "error");
      return;
    }

    setSaving(true);
    const result = await organizerApi.saveAssignments(eventSlug, selectedProject.id, selectedJudgeIds);
    setSaving(false);
    if (!result.ok) {
      pushToast("Assignments not saved", result.error.message, "error");
      return;
    }
    pushToast("Judge panel saved", "The event assignment API accepted the panel and recorded the change.", "success");
    setReloadKey((value) => value + 1);
  };

  return (
    <WorkspaceShell
      requiredRole="organizer"
      pageTitle="Judge Assignments"
      breadcrumb={"Organizer Workspace · " + selectedEvent.name}
    >
      <PageTransition className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-umber">Assign reviewers manually. Judges with a declared conflict are excluded from that project’s panel.</p>
          <div className="flex items-center gap-2">
            <StatusBadge status={judges.length + " judges"} />
            <Button variant="secondary" size="sm" onClick={() => setReloadKey((value) => value + 1)}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
          </div>
        </div>

        {projects.length === 0 ? (
          <EmptyState title="No submitted projects to assign" description="Finalized submissions appear here when they enter the independent judging pool." />
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <Card className="xl:col-span-5 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-editorial text-lg font-semibold text-ink">Projects</h3>
                <StatusBadge status={projects.length + " projects"} />
              </div>
              <div className="divide-y divide-stone">
                {projects.map((project) => (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => setSelectedProjectId(project.id)}
                    className={
                      "w-full text-left py-3 px-3 rounded-lg transition-colors cursor-pointer " +
                      (selectedProjectId === project.id ? "bg-paper-soft border border-stone" : "hover:bg-paper-soft/60")
                    }
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash">{project.docketId}</p>
                        <p className="text-sm font-semibold text-ink truncate">{project.title}</p>
                        <p className="text-xs text-umber">{project.teamName} · {project.trackName}</p>
                      </div>
                      {project.isComplete ? <CheckCircle2 className="h-4 w-4 text-pine shrink-0" /> : <Users className="h-4 w-4 text-ash shrink-0" />}
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="flex-1">
                        <ProgressBar value={project.received} max={project.required} tone={project.isComplete ? "pine" : "ink"} />
                      </div>
                      <span className="font-mono text-[10px] text-ash tabular-nums">{project.received}/{project.required}</span>
                    </div>
                  </button>
                ))}
              </div>
            </Card>

            <Card className="xl:col-span-7 p-5 space-y-5">
              {!selectedProject ? (
                <EmptyState title="Select a project" description="Choose a project to configure its judging panel." />
              ) : (
                <>
                  <div className="border-b border-stone pb-4 space-y-1">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-vermilion">{selectedProject.docketId}</p>
                    <h3 className="font-editorial text-2xl font-semibold text-ink">{selectedProject.title}</h3>
                    <p className="text-xs text-umber">{selectedProject.teamName} · {selectedProject.trackName}</p>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-ink">Independent review panel</p>
                      <p className="text-xs text-ash">Choose exactly {requiredJudges} eligible judges.</p>
                    </div>
                    <StatusBadge status={selectedJudgeIds.length + " / " + requiredJudges + " selected"} />
                  </div>

                  {conflictsForSelected.length > 0 && (
                    <div className="border border-vermilion-border bg-vermilion-soft/50 rounded-lg p-3 flex items-start gap-2 text-xs text-umber">
                      <ShieldAlert className="h-4 w-4 text-vermilion shrink-0 mt-0.5" />
                      {conflictsForSelected.length} judge(s) declared conflicts for this project and are disabled below.
                    </div>
                  )}

                  <div className="divide-y divide-stone border border-stone rounded-lg">
                    {eligibleJudges.map((judge) => {
                      const conflict = judge.conflicts.find((item) => item.submissionId === selectedProject.id);
                      const checked = selectedJudgeIds.includes(judge.id);
                      const disabled = Boolean(conflict);
                      return (
                        <label key={judge.id} className={"p-3 flex items-center justify-between gap-3 " + (disabled ? "bg-vermilion-soft/30" : "hover:bg-paper-soft/50")}>
                          <span className="flex items-center gap-3 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={disabled}
                              onChange={(event) => setSelectedJudgeIds((current) =>
                                event.target.checked
                                  ? [...current, judge.id]
                                  : current.filter((id) => id !== judge.id)
                              )}
                              className="accent-ink"
                            />
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold text-ink">{judge.name}</span>
                              <span className="block text-xs text-ash">{judge.organization}</span>
                              {conflict && <span className="block text-[11px] text-vermilion">Conflict: {conflict.reason || "Declared for this submission"}</span>}
                            </span>
                          </span>
                          <span className="font-mono text-[10px] text-ash shrink-0">{judge.completedCount}/{judge.assignedCount} complete</span>
                        </label>
                      );
                    })}
                  </div>

                  {eligibleJudges.length === 0 && (
                    <EmptyState title="No eligible judges available" description="Invite and activate judges before assigning the panel." />
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-stone">
                    <p className="text-xs text-ash">Assignment changes are audited. Judges see only the projects assigned to them.</p>
                    <Button onClick={() => void handleSave()} loading={saving} disabled={saving || selectedJudgeIds.length !== requiredJudges}>
                      <Save className="h-3.5 w-3.5" /> Save Panel
                    </Button>
                  </div>
                </>
              )}
            </Card>
          </div>
        )}
      </PageTransition>
    </WorkspaceShell>
  );
}
