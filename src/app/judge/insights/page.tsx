"use client";

import React, { useEffect, useState } from "react";
import { ClipboardCheck, Lock } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Card, StatusBadge } from "@/components/ui/Primitives";
import { EmptyState, ErrorState, NoEventSelected, Skeleton } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { judgeApi } from "@/services/verdictService";
import { formatDateTime } from "@/lib/formatters";

type OwnEvaluation = {
  id: string;
  submissionId: string;
  submission: { id: string; docket_id: string; title: string; tagline: string } | null;
  status: string;
  overallSummary: string | null;
  submittedAt: string | null;
  criteriaScores: Array<{ criterionId: string; name: string; weight: number; maxScore: number; score: number; comment: string }>;
};

export default function JudgeInsightsPage() {
  const { selectedEvent } = useVerdict();
  const [evaluations, setEvaluations] = useState<OwnEvaluation[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedEvent) return;
    let live = true;
    void judgeApi.ownInsights(selectedEvent.slug).then((result) => {
      if (!live) return;
      if (!result.ok) setError(result.error.message);
      else setEvaluations(result.data.ownEvaluations);
    });
    return () => { live = false; };
  }, [selectedEvent]);

  if (!selectedEvent) return <WorkspaceShell requiredRole="judge" pageTitle="My Evaluations" breadcrumb="Review Chamber"><NoEventSelected /></WorkspaceShell>;

  return (
    <WorkspaceShell requiredRole="judge" pageTitle="My Evaluations" breadcrumb={`Review Chamber · ${selectedEvent.name}`}>
      <PageTransition className="space-y-6">
        <Card className="p-5 border-verdigris/30 bg-verdigris-soft/30"><div className="flex gap-3"><Lock className="h-5 w-5 text-verdigris shrink-0 mt-0.5" /><div><h2 className="font-semibold text-ink">Private evaluation receipts</h2><p className="text-sm text-umber mt-1">This chamber displays only your own scores and written feedback. Peer evaluations remain unavailable before and after results reveal.</p></div></div></Card>
        {error ? <ErrorState title="Could not load your evaluation receipts" description={error} /> : evaluations === null ? <Skeleton className="h-72" /> : evaluations.length === 0 ? <EmptyState icon={ClipboardCheck} title="No evaluation receipts yet" description="Your saved drafts and submitted evaluations will appear here after you begin reviewing an assigned project." /> : <div className="space-y-4">{evaluations.map((evaluation) => <Card key={evaluation.id} className="p-5 sm:p-6"><div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-stone pb-4"><div><p className="font-mono text-[10px] tracking-[0.14em] uppercase text-ash">{evaluation.submission?.docket_id ?? "Assigned dossier"}</p><h2 className="font-editorial text-2xl font-semibold text-ink mt-1">{evaluation.submission?.title ?? "Project"}</h2><p className="text-sm text-umber mt-1">{evaluation.submission?.tagline}</p></div><div className="text-left sm:text-right"><StatusBadge status={evaluation.status} /><p className="text-xs text-ash mt-2">{evaluation.submittedAt ? `Submitted ${formatDateTime(evaluation.submittedAt, selectedEvent.timezone)}` : "Private draft"}</p></div></div><div className="mt-4 grid gap-3 md:grid-cols-2">{evaluation.criteriaScores.map((criterion) => <div key={criterion.criterionId} className="rounded-lg border border-stone bg-paper-soft p-3"><div className="flex justify-between gap-3"><p className="text-sm font-semibold text-ink">{criterion.name}</p><p className="font-mono text-sm text-ink">{criterion.score}/{criterion.maxScore}</p></div><p className="mt-2 text-xs leading-relaxed text-umber">{criterion.comment || "No written note recorded."}</p></div>)}</div>{evaluation.overallSummary && <p className="mt-4 border-t border-stone pt-4 text-sm leading-relaxed text-umber">{evaluation.overallSummary}</p>}</Card>)}</div>}
      </PageTransition>
    </WorkspaceShell>
  );
}
