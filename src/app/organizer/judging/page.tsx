"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { ButtonLink, ProgressBar, StatusBadge } from "@/components/ui/Primitives";
import { DataTable, FilterBar, NoEventSelected } from "@/components/ui/DataDisplay";
import { Drawer } from "@/components/ui/Overlays";
import { useVerdict } from "@/context/VerdictContext";
import { cn } from "@/lib/formatters";

type ProgressFilter = "all" | "complete" | "incomplete";

export default function OrganizerJudgingProgressPage() {
  const { state, selectedEvent } = useVerdict();
  const [filter, setFilter] = useState<ProgressFilter>("all");
  const [activeSubId, setActiveSubId] = useState<string | null>(null);

  const rows = useMemo(() => {
    if (!selectedEvent) return [];
    const required = selectedEvent.rules.judgesRequiredPerProject;
    const subs = state.submissions.filter(
      (s) => s.eventId === selectedEvent.id && s.status !== "Draft" && s.status !== "Not Started"
    );

    return subs
      .map((sub) => {
        const subAssignments = state.assignments.filter(
          (a) =>
            a.eventId === selectedEvent.id &&
            a.submissionId === sub.id &&
            a.conflictState !== "Declared"
        );
        const received = subAssignments.filter((a) => a.status === "Submitted").length;
        const pending = Math.max(0, required - received);
        const isComplete = received >= required;
        const team = state.teams.find((t) => t.id === sub.teamId);
        return {
          id: sub.id,
          sub,
          team,
          required,
          received,
          pending,
          isComplete,
          assignments: subAssignments,
        };
      })
      .filter((r) => {
        if (filter === "complete") return r.isComplete;
        if (filter === "incomplete") return !r.isComplete;
        return true;
      });
  }, [state, selectedEvent, filter]);

  if (!selectedEvent) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Judging Progress" breadcrumb="Command Hall">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  const activeRow = rows.find((r) => r.id === activeSubId) ?? null;

  return (
    <WorkspaceShell
      requiredRole="organizer"
      pageTitle="Judging Progress"
      breadcrumb={`Command Hall · ${selectedEvent.name}`}
    >
      <PageTransition className="space-y-5">
        <p className="text-sm text-umber">
          Monitor required vs. received evaluations for every submitted dossier. Click a
          project to inspect individual judge completion status.
        </p>

        <FilterBar>
          <div className="flex gap-1.5">
            {(["all", "complete", "incomplete"] as ProgressFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={cn(
                  "px-3.5 py-1.5 text-xs font-medium capitalize rounded-lg border cursor-pointer",
                  filter === f
                    ? "bg-ink text-paper border-ink"
                    : "bg-ivory text-umber border-stone-strong hover:border-ink"
                )}
              >
                {f}
              </button>
            ))}
          </div>
          {selectedEvent.rules.revealEnabled && (
            <ButtonLink href="/organizer/insights" variant="secondary" size="sm">
              Open Evaluation Insights
              <ArrowRight className="h-3.5 w-3.5" />
            </ButtonLink>
          )}
        </FilterBar>

        <DataTable
          rows={rows}
          onRowClick={(r) => setActiveSubId(r.id)}
          columns={[
            {
              key: "project",
              header: "Project",
              render: (r) => (
                <div>
                  <p className="font-editorial text-lg font-semibold text-ink leading-tight">
                    {r.sub.title}
                  </p>
                  <p className="text-xs text-ash">{r.team?.name}</p>
                </div>
              ),
            },
            {
              key: "progress",
              header: "Completion",
              render: (r) => (
                <div className="w-40">
                  <ProgressBar
                    value={r.received}
                    max={r.required}
                    tone={r.isComplete ? "pine" : "brass"}
                  />
                </div>
              ),
            },
            {
              key: "required",
              header: "Required",
              render: (r) => <span className="font-mono text-xs font-tabular">{r.required}</span>,
            },
            {
              key: "received",
              header: "Received",
              render: (r) => (
                <span className="font-mono text-xs font-semibold font-tabular text-pine">
                  {r.received}
                </span>
              ),
            },
            {
              key: "pending",
              header: "Pending",
              render: (r) => (
                <span className="font-mono text-xs font-tabular text-umber">{r.pending}</span>
              ),
            },
            {
              key: "status",
              header: "Status",
              render: (r) => (
                <StatusBadge status={r.isComplete ? "Complete" : "Incomplete"} />
              ),
            },
          ]}
        />

        <Drawer
          open={Boolean(activeRow)}
          onClose={() => setActiveSubId(null)}
          title={activeRow?.sub.title ?? ""}
          subtitle={activeRow ? `${activeRow.received} of ${activeRow.required} evaluations submitted` : undefined}
        >
          {activeRow && (
            <div className="space-y-6">
              <div className="divide-y divide-stone border border-stone bg-paper-soft rounded-lg">
                {activeRow.assignments.map((asg) => {
                  const judge = state.judges.find((j) => j.id === asg.judgeId);
                  return (
                    <div key={asg.id} className="p-4 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-ink">{judge?.name ?? asg.judgeId}</p>
                        <p className="text-xs text-ash">{judge?.title}</p>
                      </div>
                      <StatusBadge status={asg.status} />
                    </div>
                  );
                })}
                {activeRow.assignments.length === 0 && (
                  <p className="p-4 text-xs text-ash">No judges assigned yet.</p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <ButtonLink href="/organizer/assignments" variant="secondary" size="sm">
                  Adjust Assignments
                </ButtonLink>
                {selectedEvent.rules.revealEnabled && (
                  <ButtonLink href="/organizer/insights" size="sm">
                    Inspect Insights →
                  </ButtonLink>
                )}
              </div>
            </div>
          )}
        </Drawer>
      </PageTransition>
    </WorkspaceShell>
  );
}
