"use client";

import React, { useEffect, useMemo, useState } from "react";
import { FileText, RefreshCw, RotateCcw, Search, ShieldAlert } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Button, ButtonLink, Card, Input, StatusBadge, Textarea } from "@/components/ui/Primitives";
import { DataTable, EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { Drawer, Modal } from "@/components/ui/Overlays";
import { useVerdict } from "@/context/VerdictContext";
import { submissionsApi } from "@/services/verdictService";
import { useToast } from "@/components/ui/Toast";
import { formatDateTime } from "@/lib/formatters";

interface SubmissionRow {
  id: string;
  docketId: string;
  title: string;
  tagline: string;
  teamName: string;
  trackName: string;
  status: string;
  submittedAt: string | null;
  updatedAt: string | null;
  reopenedReason: string | null;
  reopenedDeadlineAt: string | null;
  assignmentCount: number;
  fileCount: number;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

function asText(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function mapSubmissionRows(response: { submissions: Array<Record<string, unknown>> }): SubmissionRow[] {
  return response.submissions.map((raw) => {
    const team = asRecord(raw.team);
    const track = asRecord(raw.track);
    const files = Array.isArray(raw.files) ? raw.files : [];
    const assignments = Array.isArray(raw.assignments) ? raw.assignments : [];
    return {
      id: asText(raw.id),
      docketId: asText(raw.docket_id, "—"),
      title: asText(raw.title, "Untitled Project"),
      tagline: asText(raw.tagline),
      teamName: asText(raw.team_name, asText(team.name, "Team")),
      trackName: asText(raw.track_name, asText(track.name, "Unassigned")),
      status: asText(raw.status, "Unknown"),
      submittedAt: asText(raw.submitted_at) || null,
      updatedAt: asText(raw.updated_at) || null,
      reopenedReason: asText(raw.reopened_reason) || null,
      reopenedDeadlineAt: asText(raw.reopened_deadline_at) || null,
      assignmentCount: assignments.length,
      fileCount: files.length,
    };
  });
}

function localDeadlineToIso(value: string): string {
  const parsed = new Date(value);
  if (!value || Number.isNaN(parsed.getTime())) {
    throw new Error("Enter a valid new submission deadline.");
  }
  return parsed.toISOString();
}

export default function OrganizerSubmissionsPage() {
  const { pushToast } = useToast();
  const { hydrated, currentUser, selectedEvent } = useVerdict();
  const [rows, setRows] = useState<SubmissionRow[]>([]);
  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState<SubmissionRow | null>(null);
  const [reopenTarget, setReopenTarget] = useState<SubmissionRow | null>(null);
  const [reason, setReason] = useState("");
  const [newDeadline, setNewDeadline] = useState("");
  const [saving, setSaving] = useState(false);

  const eventId = selectedEvent?.id;
  const eventSlug = selectedEvent?.slug;
  const loading = Boolean(eventId && loadedEventId !== eventId);

  useEffect(() => {
    // Close event-scoped submission details and correction forms on event changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelected(null);
    setReopenTarget(null);
    setReason("");
    setNewDeadline("");
    setQuery("");
    setFilter("all");
    setSaving(false);
  }, [eventId]);

  useEffect(() => {
    if (!eventId || !eventSlug || !currentUser) return;
    let active = true;
    submissionsApi.listAllForOrganizer(eventSlug).then((result) => {
      if (!active) return;
      if (!result.ok) {
        setRows([]);
        setLoadError(result.error.message);
        setLoadedEventId(eventId);
        return;
      }
      setRows(mapSubmissionRows(result.data));
      setLoadError(null);
      setLoadedEventId(eventId);
    }).catch((error: unknown) => {
      if (!active) return;
      setRows([]);
      setLoadError(error instanceof Error ? error.message : "Unable to load event submissions.");
      setLoadedEventId(eventId);
    });
    return () => { active = false; };
  }, [eventId, eventSlug, currentUser, reloadKey]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter !== "all" && row.status.toLowerCase() !== filter) return false;
      if (!term) return true;
      return [row.docketId, row.title, row.tagline, row.teamName, row.trackName]
        .some((value) => value.toLowerCase().includes(term));
    });
  }, [rows, query, filter]);

  if (!hydrated) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Submission Oversight" breadcrumb="Organizer Workspace"><div className="py-16 text-center text-sm text-ash">Loading submission registry…</div></WorkspaceShell>;
  }

  if (!selectedEvent || !currentUser) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Submission Oversight" breadcrumb="Organizer Workspace"><NoEventSelected /></WorkspaceShell>;
  }

  if (loading) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Submission Oversight" breadcrumb={"Organizer Workspace · " + selectedEvent.name}><div className="py-16 text-center text-sm text-ash">Loading submitted projects…</div></WorkspaceShell>;
  }

  if (loadError) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Submission Oversight" breadcrumb={"Organizer Workspace · " + selectedEvent.name}><EmptyState title="Submission registry unavailable" description={loadError} action={<Button variant="secondary" onClick={() => { setLoadedEventId(null); setReloadKey((value) => value + 1); }}>Retry</Button>} /></WorkspaceShell>;
  }

  const handleReopen = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reopenTarget || saving) return;
    setSaving(true);
    let deadline: string;
    try {
      deadline = localDeadlineToIso(newDeadline);
    } catch (error) {
      setSaving(false);
      pushToast("Invalid deadline", error instanceof Error ? error.message : "Enter a valid deadline.", "error");
      return;
    }
    const result = await submissionsApi.reopen(reopenTarget.id, {
      reason: reason.trim(),
      newDeadlineAt: deadline,
    });
    setSaving(false);
    if (!result.ok) {
      pushToast("Submission not reopened", result.error.message, "error");
      return;
    }
    pushToast("Submission reopened", "The organizer reason and new deadline were recorded in the audit log.", "success");
    setReason("");
    setNewDeadline("");
    setReopenTarget(null);
    setReloadKey((value) => value + 1);
  };

  const statuses = ["all", ...Array.from(new Set(rows.map((row) => row.status.toLowerCase())))];

  return (
    <WorkspaceShell requiredRole="organizer" pageTitle="Submission Oversight" breadcrumb={"Organizer Workspace · " + selectedEvent.name}>
      <PageTransition className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-umber">Review the event’s submission registry, operational status, assignment coverage, and supporting-file counts.</p>
          <Button variant="secondary" size="sm" onClick={() => setReloadKey((value) => value + 1)}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
        </div>

        <Card className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ash" />
              <Input aria-label="Search submissions" className="pl-9" placeholder="Search docket, project, team, or track…" value={query} onChange={(event) => setQuery(event.target.value)} />
            </div>
            <select aria-label="Filter submissions by status" value={filter} onChange={(event) => setFilter(event.target.value)} className="bg-ivory border border-stone-strong rounded-lg px-3 py-2 text-xs font-medium text-ink">
              {statuses.map((status) => <option key={status} value={status}>{status === "all" ? "All statuses" : status}</option>)}
            </select>
          </div>

          {filtered.length === 0 ? (
            <EmptyState icon={FileText} title="No matching submissions" description={rows.length === 0 ? "Submitted projects and saved drafts will appear here." : "Try clearing the search or status filter."} />
          ) : (
            <DataTable
              rows={filtered}
              onRowClick={(row) => setSelected(row)}
              columns={[
                {
                  key: "project",
                  header: "Project",
                  render: (row) => <div><p className="font-mono text-[10px] text-ash">{row.docketId}</p><p className="font-semibold text-ink">{row.title}</p><p className="text-xs text-ash">{row.teamName} · {row.trackName}</p></div>,
                },
                { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
                { key: "submitted", header: "Finalized", render: (row) => <span className="text-xs text-umber">{row.submittedAt ? formatDateTime(row.submittedAt, selectedEvent.timezone) : "Not submitted"}</span> },
                { key: "assignments", header: "Assignments", render: (row) => <span className="font-mono text-xs tabular-nums">{row.assignmentCount}</span> },
                { key: "files", header: "Files", render: (row) => <span className="font-mono text-xs tabular-nums">{row.fileCount}</span> },
              ]}
            />
          )}
        </Card>

        <Drawer open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.title ?? ""} subtitle={selected?.docketId}>
          {selected && (
            <div className="space-y-5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2"><StatusBadge status={selected.status} /><span className="text-xs text-ash break-words">{selected.teamName}</span></div>
              <p className="text-xs text-umber leading-relaxed">{selected.tagline || "No project tagline supplied."}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div><p className="text-ash font-mono uppercase text-[10px]">Track</p><p className="text-ink mt-1">{selected.trackName}</p></div>
                <div><p className="text-ash font-mono uppercase text-[10px]">Supporting files</p><p className="text-ink mt-1">{selected.fileCount}</p></div>
                <div><p className="text-ash font-mono uppercase text-[10px]">Last updated</p><p className="text-ink mt-1">{selected.updatedAt ? formatDateTime(selected.updatedAt, selectedEvent.timezone) : "—"}</p></div>
                <div><p className="text-ash font-mono uppercase text-[10px]">Submitted</p><p className="text-ink mt-1">{selected.submittedAt ? formatDateTime(selected.submittedAt, selectedEvent.timezone) : "Not submitted"}</p></div>
              </div>
              {selected.reopenedReason && <div className="border border-brass-border bg-brass-soft/40 p-3 rounded-lg text-xs"><p className="font-semibold text-ink">Last reopen reason</p><p className="text-umber mt-1">{selected.reopenedReason}</p></div>}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => setReopenTarget(selected)} disabled={selected.status === "Draft" || selected.status === "Reopened"}><RotateCcw className="h-3.5 w-3.5" /> Reopen Submission</Button>
                <ButtonLink href="/organizer/assignments" variant="secondary" size="sm">Manage Assignments</ButtonLink>
              </div>
            </div>
          )}
        </Drawer>

        <Modal open={Boolean(reopenTarget)} onClose={() => setReopenTarget(null)} title="Authorize submission reopening" description="The reason and revised deadline are recorded. The team leader may edit; other teammates remain view-only." size="sm">
          <form onSubmit={(event) => void handleReopen(event)} className="space-y-4">
            <div className="border border-brass-border bg-brass-soft/40 rounded-lg p-3 flex gap-2 text-xs text-umber"><ShieldAlert className="h-4 w-4 text-brass shrink-0" /> Reopening never erases the original submission or its audit history.</div>
            <Textarea label="Organizer reason" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Explain what needs correction and why…" required />
            <Input label={"New deadline (" + selectedEvent.timezone + ") — your browser's local time"} type="datetime-local" value={newDeadline} onChange={(event) => setNewDeadline(event.target.value)} required />
            <div className="flex justify-end gap-2 pt-2 border-t border-stone">
              <Button variant="secondary" onClick={() => setReopenTarget(null)} disabled={saving}>Cancel</Button>
              <Button type="submit" loading={saving} disabled={saving || !reason.trim() || !newDeadline}>Authorize Reopen</Button>
            </div>
          </form>
        </Modal>
      </PageTransition>
    </WorkspaceShell>
  );
}
