"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { ButtonLink, StatusBadge } from "@/components/ui/Primitives";
import { DataTable, FilterBar, NoEventSelected, SearchInput } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { getAssignedProjects } from "@/services/verdictService";
import { cn } from "@/lib/formatters";

type StatusFilter = "All" | "Not Started" | "In Progress" | "Submitted";

export default function JudgeAssignedProjectsPage() {
  const { state, currentUser, selectedEvent } = useVerdict();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");

  const assigned = useMemo(() => {
    if (!selectedEvent || !currentUser) return [];
    return getAssignedProjects(state, selectedEvent.id, currentUser.id);
  }, [state, selectedEvent, currentUser]);

  const filtered = useMemo(() => {
    return assigned
      .filter((row) => {
        if (statusFilter !== "All" && row.assignment.status !== statusFilter) {
          return false;
        }
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          row.submission.title.toLowerCase().includes(q) ||
          row.submission.docketId.toLowerCase().includes(q) ||
          (row.team?.name.toLowerCase().includes(q) ?? false)
        );
      })
      .map((row) => ({ id: row.submission.id, ...row }));
  }, [assigned, statusFilter, search]);

  if (!selectedEvent || !currentUser) {
    return (
      <WorkspaceShell requiredRole="judge" pageTitle="Assigned Projects" breadcrumb="Review Chamber">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  return (
    <WorkspaceShell
      requiredRole="judge"
      pageTitle="Assigned Projects"
      breadcrumb={`Review Chamber · ${selectedEvent.name}`}
    >
      <PageTransition className="space-y-6">
        <div className="space-y-1">
          <p className="text-sm text-umber">
            Only dossiers explicitly assigned to <strong className="text-ink">{currentUser.name}</strong>{" "}
            appear here. Unassigned projects are restricted by chamber access guards.
          </p>
        </div>

        <FilterBar>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by evaluation status">
            {(["All", "Not Started", "In Progress", "Submitted"] as StatusFilter[]).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={cn(
                    "px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer",
                    statusFilter === st
                      ? "bg-ink text-paper border-ink"
                      : "bg-ivory text-umber border-stone-strong hover:border-ink"
                  )}
                >
                  {st}
                </button>
              )
            )}
          </div>
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search project, docket ID, or team…"
          />
        </FilterBar>

        <DataTable
          rows={filtered}
          emptyTitle="No assigned projects match"
          emptyDescription="Adjust your search or status filter to see more assigned dossiers."
          columns={[
            {
              key: "docket",
              header: "Docket",
              render: (row) => (
                <span className="font-mono text-xs text-ash">{row.submission.docketId}</span>
              ),
            },
            {
              key: "project",
              header: "Project",
              render: (row) => (
                <div>
                  <p className="font-editorial text-lg font-semibold text-ink leading-tight">
                    {row.submission.title}
                  </p>
                  <p className="text-xs text-umber line-clamp-1 mt-0.5">
                    {row.submission.tagline}
                  </p>
                </div>
              ),
            },
            {
              key: "team",
              header: "Team",
              render: (row) => <span className="text-sm text-ink">{row.team?.name ?? "—"}</span>,
            },
            {
              key: "track",
              header: "Track",
              render: (row) => {
                const trk = selectedEvent.tracks.find((t) => t.id === row.submission.trackId);
                return (
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] bg-bone px-2 py-0.5 text-umber rounded-lg">
                    {trk?.name ?? "—"}
                  </span>
                );
              },
            },
            {
              key: "status",
              header: "Status",
              render: (row) => <StatusBadge status={row.assignment.status} />,
            },
            {
              key: "action",
              header: "",
              className: "text-right",
              render: (row) => (
                <ButtonLink
                  href={`/judge/projects/${row.submission.id}`}
                  size="sm"
                  variant={row.assignment.status === "Submitted" ? "secondary" : "primary"}
                >
                  {row.assignment.status === "Submitted" ? "View Receipt" : "Open Review"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </ButtonLink>
              ),
            },
          ]}
        />
      </PageTransition>
    </WorkspaceShell>
  );
}
