"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, FolderKanban } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Button, Card, Select, StatusBadge } from "@/components/ui/Primitives";
import { EmptyState, NoEventSelected, SearchInput, Skeleton } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { judgeApi } from "@/services/verdictService";

type Assignment = { id: string; submissionId: string; status: string; judgingWindow: "before" | "open" | "closed"; submission: { id: string; docketId: string; title: string; tagline: string; trackId: string | null } | null };

export default function JudgeProjectsPage() {
  const { selectedEvent } = useVerdict();
  const [assignments, setAssignments] = useState<Assignment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadedEvent, setLoadedEvent] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");

  useEffect(() => {
    if (!selectedEvent) return;
    const event = selectedEvent;
    let live = true;
    void judgeApi.assignments(event.slug).then((result) => {
      if (!live) return;
      if (!result.ok) {
        setError(result.error.message);
        setAssignments([]);
      } else {
        setError(null);
        setAssignments(result.data.assignments);
      }
      setLoadedEvent(event.id);
    }).catch((reason: unknown) => {
      if (!live) return;
      setError(reason instanceof Error ? reason.message : "Unable to load assigned projects.");
      setAssignments([]);
      setLoadedEvent(event.id);
    });
    return () => { live = false; };
  }, [selectedEvent, reloadKey]);

  const loading = Boolean(selectedEvent && loadedEvent !== selectedEvent.id);

  const visible = useMemo(() => (assignments ?? []).filter((row) => {
    const haystack = `${row.submission?.title ?? ""} ${row.submission?.docketId ?? ""} ${row.submission?.tagline ?? ""}`.toLowerCase();
    return (!query || haystack.includes(query.toLowerCase())) && (status === "All" || row.status === status);
  }), [assignments, query, status]);

  if (!selectedEvent) return <WorkspaceShell requiredRole="judge" pageTitle="Assigned Projects" breadcrumb="Judge Workspace"><NoEventSelected /></WorkspaceShell>;
  return <WorkspaceShell requiredRole="judge" pageTitle="Assigned Projects" breadcrumb={`Judge Workspace · ${selectedEvent.name}`}><PageTransition className="space-y-6"><div className="flex flex-col sm:flex-row gap-3"><SearchInput aria-label="Search assigned projects" value={query} onChange={setQuery} placeholder="Search project, docket ID, or tagline…" /><Select label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-48"><option>All</option><option>Not Started</option><option>In Progress</option><option>Submitted</option><option>Revision Requested</option></Select></div>{loading ? <Skeleton className="h-72" /> : error ? <EmptyState title="Could not load assignments" description={error} action={<Button variant="secondary" onClick={() => { setLoadedEvent(null); setReloadKey((value) => value + 1); }}>Retry</Button>} /> : assignments === null ? <Skeleton className="h-72" /> : visible.length === 0 ? <EmptyState icon={FolderKanban} title="No assigned projects" description="Projects assigned to you will appear here." /> : <div className="grid gap-4">{visible.map((assignment) => <Card key={assignment.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"><div><p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">{assignment.submission?.docketId ?? "Unavailable project"}</p><h2 className="font-editorial text-2xl font-semibold text-ink mt-1">{assignment.submission?.title ?? "Assigned project"}</h2><p className="text-sm text-umber mt-1">{assignment.submission?.tagline ?? "Project submission"}</p></div><div className="flex items-center gap-3"><StatusBadge status={assignment.status} /><Link href={`/judge/projects/${assignment.submissionId}`} className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-3 py-2 text-xs font-semibold text-paper hover:bg-umber">Review <ArrowRight className="h-3.5 w-3.5" /></Link></div></Card>)}</div>}</PageTransition></WorkspaceShell>;
}
