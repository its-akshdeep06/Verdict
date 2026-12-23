"use client";

import { useEffect, useState } from "react";
import { Clock, FileCheck2, ShieldCheck } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Button, Card, StatusBadge } from "@/components/ui/Primitives";
import { EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { judgeApi } from "@/services/verdictService";
import { formatDateTime } from "@/lib/formatters";

type InsightsResponse = Extract<Awaited<ReturnType<typeof judgeApi.ownInsights>>, { ok: true }>["data"];

export default function JudgeInsightsPage() {
  const { hydrated, currentUser, selectedEvent } = useVerdict();
  const [data, setData] = useState<InsightsResponse | null>(null);
  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const eventId = selectedEvent?.id;
  const eventSlug = selectedEvent?.slug;
  const loading = Boolean(eventId && loadedEventId !== eventId);

  useEffect(() => {
    if (!eventId || !eventSlug || !currentUser) return;
    let active = true;
    judgeApi.ownInsights(eventSlug).then((result) => {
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
      setLoadError(error instanceof Error ? error.message : "Unable to load your evaluation receipt.");
      setLoadedEventId(eventId);
    });
    return () => { active = false; };
  }, [eventId, eventSlug, currentUser, reloadKey]);

  if (!hydrated) {
    return <WorkspaceShell requiredRole="judge" pageTitle="My Evaluation Receipt" breadcrumb="Judge Workspace"><div className="py-16 text-center text-sm text-ash">Loading your private receipt…</div></WorkspaceShell>;
  }

  if (!selectedEvent || !currentUser) {
    return <WorkspaceShell requiredRole="judge" pageTitle="My Evaluation Receipt" breadcrumb="Judge Workspace"><NoEventSelected /></WorkspaceShell>;
  }

  if (loading) {
    return <WorkspaceShell requiredRole="judge" pageTitle="My Evaluation Receipt" breadcrumb={"Judge Workspace · " + selectedEvent.name}><div className="py-16 text-center text-sm text-ash">Loading your own evaluations…</div></WorkspaceShell>;
  }

  if (!data) {
    return <WorkspaceShell requiredRole="judge" pageTitle="My Evaluation Receipt" breadcrumb={"Judge Workspace · " + selectedEvent.name}><EmptyState title="Evaluation receipt unavailable" description={loadError ?? "Unable to load your evaluations."} action={<Button variant="secondary" onClick={() => { setLoadedEventId(null); setReloadKey((value) => value + 1); }}>Retry</Button>} /></WorkspaceShell>;
  }

  return (
    <WorkspaceShell requiredRole="judge" pageTitle="My Evaluation Receipt" breadcrumb={"Judge Workspace · " + data.event.name}>
      <PageTransition className="max-w-4xl mx-auto space-y-6">
        <Card className="p-6 border-t-[3px] border-t-pine bg-ivory space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-pine font-semibold">Private Judge Receipt</p>
          <h2 className="font-editorial text-3xl font-semibold text-ink">{data.event.name}</h2>
          <p className="text-sm text-umber">This page contains only your own saved and submitted evaluations. It never displays another judge’s scores, comments, or status.</p>
          <StatusBadge status={data.event.status} />
        </Card>

        {data.ownEvaluations.length === 0 ? (
          <EmptyState icon={FileCheck2} title="No evaluation receipts yet" description="When you save or submit an assigned evaluation, its private receipt and status will appear here." />
        ) : (
          data.ownEvaluations.map((evaluation) => (
            <Card key={evaluation.id} className="p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-stone pb-4">
                <div className="space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">{evaluation.submission?.docket_id ?? "Assigned project"}</p>
                  <h3 className="font-editorial text-2xl font-semibold text-ink">{evaluation.submission?.title ?? "Project submission"}</h3>
                  <p className="text-xs text-umber">{evaluation.submission?.tagline ?? ""}</p>
                </div>
                <StatusBadge status={evaluation.status} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div><p className="font-mono text-[10px] uppercase text-ash">Last saved</p><p className="text-ink mt-1">{formatDateTime(evaluation.updatedAt, selectedEvent.timezone)}</p></div>
                <div><p className="font-mono text-[10px] uppercase text-ash">Finalized</p><p className="text-ink mt-1">{evaluation.submittedAt ? formatDateTime(evaluation.submittedAt, selectedEvent.timezone) : "Not submitted"}</p></div>
              </div>

              {evaluation.status === "Submitted" && (
                <div className="border border-pine-border bg-pine-soft/50 p-3 rounded-lg flex gap-2.5 text-xs text-umber">
                  <ShieldCheck className="h-4 w-4 text-pine shrink-0" />
                  Your final evaluation is locked. Any organizer-authorized correction is preserved as a separate revision; the original receipt remains part of the audit history.
                </div>
              )}

              <div className="space-y-3">
                <h4 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">Your Criterion Assessments</h4>
                {evaluation.criteriaScores.map((criterion) => (
                  <div key={criterion.criterionId} className="border-t border-stone pt-3 grid grid-cols-1 sm:grid-cols-[1fr_90px] gap-2">
                    <div>
                      <p className="text-sm font-semibold text-ink">{criterion.name} <span className="font-mono text-[10px] text-ash">· {criterion.weight}%</span></p>
                      {criterion.comment && <p className="text-xs text-umber mt-1 whitespace-pre-line">{criterion.comment}</p>}
                    </div>
                    <div className="sm:text-right">
                      <p className="font-editorial text-xl font-semibold text-ink">{criterion.score}</p>
                      <p className="font-mono text-[9px] uppercase text-ash">of {criterion.maxScore}</p>
                    </div>
                  </div>
                ))}
              </div>

              {evaluation.overallSummary && (
                <div className="bg-paper-soft border border-stone p-4 rounded-lg space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash">Your Overall Summary</p>
                  <p className="text-sm text-ink leading-relaxed whitespace-pre-line">{evaluation.overallSummary}</p>
                </div>
              )}
            </Card>
          ))
        )}

        <div className="border border-stone bg-paper-soft p-4 rounded-lg flex gap-2.5 text-xs text-umber">
          <Clock className="h-4 w-4 text-ash shrink-0" />
          Peer evaluations are deliberately not displayed here, including after reveal. This page remains your own evaluation receipt.
        </div>
      </PageTransition>
    </WorkspaceShell>
  );
}
