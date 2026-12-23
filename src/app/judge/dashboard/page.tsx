"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ClipboardCheck, Clock, FileText, ShieldCheck } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Button, ButtonLink, Card, StatusBadge } from "@/components/ui/Primitives";
import { EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { judgeApi } from "@/services/verdictService";
import { useToast } from "@/components/ui/Toast";

type AssignmentsResponse = Extract<Awaited<ReturnType<typeof judgeApi.assignments>>, { ok: true }>["data"];

export default function JudgeDashboardPage() {
  const { pushToast } = useToast();
  const { hydrated, currentUser, selectedEvent } = useVerdict();
  const [data, setData] = useState<AssignmentsResponse | null>(null);
  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const eventId = selectedEvent?.id;
  const eventSlug = selectedEvent?.slug;
  const loading = Boolean(eventId && loadedEventId !== eventId);

  useEffect(() => {
    if (!eventId || !eventSlug || !currentUser) return;
    let active = true;
    judgeApi.assignments(eventSlug).then((result) => {
      if (!active) return;
      if (!result.ok) {
        setData(null);
        setLoadError(result.error.message);
        setLoadedEventId(eventId);
        return;
      }
      setData(result.data);
      setLoadError(null);
      setLoadedEventId(eventId);
    }).catch((error: unknown) => {
      if (!active) return;
      setData(null);
      setLoadError(error instanceof Error ? error.message : "Unable to load judge assignments.");
      setLoadedEventId(eventId);
    });
    return () => { active = false; };
  }, [eventId, eventSlug, currentUser, reloadKey]);

  if (!hydrated) {
    return <WorkspaceShell requiredRole="judge" pageTitle="Review Chamber" breadcrumb="Judge Workspace"><div className="py-16 text-center text-sm text-ash">Checking your secure judge session…</div></WorkspaceShell>;
  }

  if (!selectedEvent || !currentUser) {
    return <WorkspaceShell requiredRole="judge" pageTitle="Review Chamber" breadcrumb="Judge Workspace"><NoEventSelected /></WorkspaceShell>;
  }

  if (loading) {
    return <WorkspaceShell requiredRole="judge" pageTitle="Review Chamber" breadcrumb={"Review Chamber · " + selectedEvent.name}><div className="py-16 text-center text-sm text-ash">Loading your assigned dossiers…</div></WorkspaceShell>;
  }

  if (!data) {
    return <WorkspaceShell requiredRole="judge" pageTitle="Review Chamber" breadcrumb={"Review Chamber · " + selectedEvent.name}><EmptyState title="Assignments unavailable" description={loadError ?? "Unable to load your assigned dossiers."} /></WorkspaceShell>;
  }

  const assignments = data.assignments;
  const submitted = assignments.filter((assignment) => assignment.status === "Submitted" || assignment.status === "Completed").length;
  const pending = assignments.length - submitted;
  const beforeWindow = assignments.filter((assignment) => assignment.judgingWindow === "before").length;
  const closedWindow = assignments.filter((assignment) => assignment.judgingWindow === "closed").length;

  return (
    <WorkspaceShell requiredRole="judge" pageTitle="Review Chamber" breadcrumb={"Review Chamber · " + selectedEvent.name}>
      <PageTransition className="space-y-6">
        <Card className="p-6 sm:p-8 border-t-[3px] border-t-pine bg-ivory">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-pine font-semibold">Independent Review</span>
                <StatusBadge status={data.event.status} />
              </div>
              <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-ink">{data.event.name}</h2>
              <p className="text-sm text-umber max-w-2xl">
                Only dossiers assigned to you appear here. Your drafts and submitted evaluations remain private from other judges.
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setReloadKey((value) => value + 1)}>
              <ClipboardCheck className="h-3.5 w-3.5" /> Refresh Assignments
            </Button>
          </div>
        </Card>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Assigned" value={assignments.length} />
          <Stat label="Submitted" value={submitted} />
          <Stat label="Pending" value={pending} />
          <Stat label="Before Window" value={beforeWindow} />
        </div>

        {closedWindow > 0 && (
          <div className="border border-brass-border bg-brass-soft/50 rounded-lg p-4 flex gap-2.5 text-xs text-umber">
            <Clock className="h-4 w-4 text-brass shrink-0 mt-0.5" />
            {closedWindow} assignment(s) are outside the active judging window. You can inspect your own saved receipt, but new final submissions are blocked unless the organizer authorizes an extension.
          </div>
        )}


        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-editorial text-xl font-semibold text-ink">Your Assigned Dossiers</h3>
            <StatusBadge status={assignments.length + " assigned"} />
          </div>
          {assignments.length === 0 ? (
            <EmptyState icon={FileText} title="No assigned dossiers yet" description="When the organizer assigns a project to you, it will appear here." />
          ) : (
            <div className="divide-y divide-stone">
              {assignments.map((assignment) => {
                const submission = assignment.submission;
                const submittedStatus = assignment.status === "Submitted" || assignment.status === "Completed";
                const windowLabel = assignment.judgingWindow === "open" ? "Window Open" : assignment.judgingWindow === "before" ? "Drafts Allowed" : "Window Closed";
                return (
                  <div key={assignment.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10px] uppercase text-ash">{submission?.docketId ?? "Dossier"}</span>
                        <StatusBadge status={submittedStatus ? "Submitted" : assignment.status} />
                        <span className="font-mono text-[9px] uppercase text-ash">{windowLabel}</span>
                      </div>
                      <p className="font-editorial text-xl font-semibold text-ink truncate">{submission?.title ?? "Assigned project"}</p>
                      <p className="text-xs text-umber">{submission?.teamName ?? "Team details"} · {submission?.tagline ?? "Project dossier"}</p>
                    </div>
                    {submission ? (
                      <ButtonLink href={"/judge/review/" + encodeURIComponent(submission.id)} size="sm" variant="secondary">
                        {submittedStatus ? "View My Receipt" : "Open Dossier"} <ArrowRight className="h-3.5 w-3.5" />
                      </ButtonLink>
                    ) : (
                      <span className="text-xs text-ash">Dossier unavailable</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <div className="border border-stone bg-paper-soft p-4 rounded-lg flex gap-2.5 text-xs text-umber">
          <ShieldCheck className="h-4 w-4 text-pine shrink-0 mt-0.5" />
          VERDICT keeps reviews independent. You cannot see peer scores, comments, draft activity, or individual evaluation status.
        </div>
      </PageTransition>
    </WorkspaceShell>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return <Card className="p-4"><p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash">{label}</p><p className="font-editorial text-2xl font-semibold text-ink mt-1">{value}</p></Card>;
}
