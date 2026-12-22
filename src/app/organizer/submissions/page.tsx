"use client";

import React, { useMemo, useState } from "react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Button, Input, LinkField, StatusBadge, Textarea } from "@/components/ui/Primitives";
import { DataTable, FilterBar, NoEventSelected, SearchInput } from "@/components/ui/DataDisplay";
import { Drawer } from "@/components/ui/Overlays";
import { FilePreview } from "@/components/ui/FileControls";
import { useVerdict } from "@/context/VerdictContext";
import { useToast } from "@/components/ui/Toast";
import type { Submission } from "@/types/verdict";
import { formatDateTime } from "@/lib/formatters";

export default function OrganizerSubmissionsPage() {
  const { pushToast } = useToast();
  const { state, selectedEvent, reopenSubmission, recordSubmissionCorrection } = useVerdict();
  const [search, setSearch] = useState("");
  const [trackFilter, setTrackFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [activeSub, setActiveSub] = useState<Submission | null>(null);
  const [reopenReason, setReopenReason] = useState("");
  const [reopenDeadline, setReopenDeadline] = useState("2026-12-30 · 18:00 CST");
  const [noteReason, setNoteReason] = useState("");

  const submissions = useMemo(() => {
    if (!selectedEvent) return [];
    return state.submissions.filter((s) => {
      if (s.eventId !== selectedEvent.id) return false;
      if (trackFilter !== "all" && s.trackId !== trackFilter) return false;
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      const team = state.teams.find((t) => t.id === s.teamId);
      return (
        s.title.toLowerCase().includes(q) ||
        s.docketId.toLowerCase().includes(q) ||
        (team?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [state.submissions, state.teams, selectedEvent, trackFilter, statusFilter, search]);

  if (!selectedEvent) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Project Submissions" breadcrumb="Command Hall">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  const liveActiveSub = activeSub
    ? state.submissions.find((s) => s.id === activeSub.id) ?? activeSub
    : null;

  return (
    <WorkspaceShell
      requiredRole="organizer"
      pageTitle="Project Submissions"
      breadcrumb={`Command Hall · ${selectedEvent.name}`}
    >
      <PageTransition className="space-y-5">
        <p className="text-sm text-umber">
          <strong className="text-ink font-tabular">{submissions.length}</strong> dossiers.
          Participant content is never casually overwritten—reopenings and notes are
          explicit and recorded in the audit log.
        </p>

        <FilterBar>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by track"
              value={trackFilter}
              onChange={(e) => setTrackFilter(e.target.value)}
              className="bg-ivory border border-stone-strong rounded-lg px-3 py-2 text-xs font-medium text-ink cursor-pointer"
            >
              <option value="all">All Tracks</option>
              {selectedEvent.tracks.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-ivory border border-stone-strong rounded-lg px-3 py-2 text-xs font-medium text-ink cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Submitted">Submitted</option>
              <option value="Locked">Locked</option>
              <option value="Reopened">Reopened</option>
            </select>
          </div>
          <SearchInput value={search} onChange={setSearch} placeholder="Search project, docket, team…" />
        </FilterBar>

        <DataTable
          rows={submissions}
          onRowClick={(s) => setActiveSub(s)}
          columns={[
            {
              key: "docket",
              header: "Docket",
              render: (s) => <span className="font-mono text-xs text-ash">{s.docketId}</span>,
            },
            {
              key: "project",
              header: "Project",
              render: (s) => (
                <span className="font-editorial text-lg font-semibold text-ink">{s.title}</span>
              ),
            },
            {
              key: "team",
              header: "Team",
              render: (s) => state.teams.find((t) => t.id === s.teamId)?.name ?? "—",
            },
            {
              key: "track",
              header: "Track",
              render: (s) => {
                const trk = selectedEvent.tracks.find((t) => t.id === s.trackId);
                return (
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] bg-bone px-2 py-0.5 text-umber rounded-lg">
                    {trk?.name ?? "—"}
                  </span>
                );
              },
            },
            {
              key: "submitted",
              header: "Timestamp",
              render: (s) => (
                <span className="font-mono text-[11px] text-ash">
                  {s.submittedAt
                    ? formatDateTime(s.submittedAt, selectedEvent.timezone).split(" (")[0]
                    : "Not submitted"}
                </span>
              ),
            },
            {
              key: "status",
              header: "Status",
              render: (s) => <StatusBadge status={s.status} />,
            },
          ]}
        />

        <Drawer
          open={Boolean(liveActiveSub)}
          onClose={() => setActiveSub(null)}
          title={liveActiveSub?.title ?? ""}
          subtitle={liveActiveSub ? `Docket ${liveActiveSub.docketId}` : undefined}
        >
          {liveActiveSub && (
            <div className="space-y-6 text-sm">
              <div className="flex items-center justify-between border-b border-stone pb-3">
                <StatusBadge status={liveActiveSub.status} />
                <span className="text-xs text-umber">
                  {state.teams.find((t) => t.id === liveActiveSub.teamId)?.name}
                </span>
              </div>

              <div className="space-y-3">
                <p className="text-umber leading-relaxed">{liveActiveSub.tagline}</p>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash mb-1">
                    Problem
                  </p>
                  <p className="text-ink leading-relaxed">{liveActiveSub.problem}</p>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash mb-1">
                    Solution
                  </p>
                  <p className="text-ink leading-relaxed">{liveActiveSub.solution}</p>
                </div>
              </div>

              <div className="space-y-2">
                <LinkField label="Repository URL" url={liveActiveSub.githubUrl} />
                <LinkField label="Live Demo" url={liveActiveSub.liveDemoUrl} />
              </div>

              <FilePreview files={liveActiveSub.files} />

              {/* Controlled Reopen Action */}
              {(liveActiveSub.status === "Submitted" || liveActiveSub.status === "Locked") && (
                <div className="pt-5 border-t border-stone space-y-3">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-vermilion font-semibold">
                    Reopen Entry (Recorded)
                  </p>
                  <Input
                    label="New Permitted Deadline"
                    value={reopenDeadline}
                    onChange={(e) => setReopenDeadline(e.target.value)}
                  />
                  <Textarea
                    label="Reason for Reopening"
                    placeholder="Document why this locked entry is being reopened…"
                    value={reopenReason}
                    onChange={(e) => setReopenReason(e.target.value)}
                    className="min-h-[72px]"
                  />
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={!reopenReason.trim()}
                    onClick={() => {
                      const res = reopenSubmission(liveActiveSub.id, reopenReason, reopenDeadline);
                      if (res.ok) {
                        setReopenReason("");
                        pushToast("Submission reopened", "Logged in audit history.", "info");
                      }
                    }}
                  >
                    Authorize Reopen
                  </Button>
                </div>
              )}

              {/* Administrative Correction Note */}
              <div className="pt-5 border-t border-stone space-y-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                  Administrative Correction Log
                </p>
                {(liveActiveSub.correctionLog ?? []).map((entry) => (
                  <div key={entry.id} className="bg-paper-soft border border-stone p-3 text-xs rounded-lg">
                    <p className="text-ink">{entry.reason}</p>
                    <p className="font-mono text-[9px] text-ash mt-1">
                      {entry.actor} · {formatDateTime(entry.timestamp)}
                    </p>
                  </div>
                ))}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={noteReason}
                    onChange={(e) => setNoteReason(e.target.value)}
                    placeholder="Record administrative note…"
                    className="flex-1 bg-ivory border border-stone-strong rounded-lg px-3 py-1.5 text-xs"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!noteReason.trim()}
                    onClick={() => {
                      recordSubmissionCorrection(liveActiveSub.id, noteReason);
                      setNoteReason("");
                      pushToast("Note recorded", "Saved to submission audit trail.", "success");
                    }}
                  >
                    Log
                  </Button>
                </div>
              </div>
            </div>
          )}
        </Drawer>
      </PageTransition>
    </WorkspaceShell>
  );
}
