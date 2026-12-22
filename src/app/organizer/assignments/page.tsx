"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Check, Save } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Button, Card, StatusBadge } from "@/components/ui/Primitives";
import { NoEventSelected } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/formatters";

export default function OrganizerAssignmentsPage() {
  const { pushToast } = useToast();
  const { state, selectedEvent, saveProjectAssignments } = useVerdict();

  const submissions = selectedEvent
    ? state.submissions.filter(
        (s) => s.eventId === selectedEvent.id && s.status !== "Draft" && s.status !== "Not Started"
      )
    : [];
  const judges = selectedEvent
    ? state.judges.filter((j) => j.eventId === selectedEvent.id)
    : [];

  const [selectedSubId, setSelectedSubId] = useState<string>(submissions[0]?.id ?? "");
  const [selectedJudgeIds, setSelectedJudgeIds] = useState<string[]>([]);

  const activeSubId = submissions.some((s) => s.id === selectedSubId)
    ? selectedSubId
    : submissions[0]?.id ?? "";

  useEffect(() => {
    if (!selectedEvent || !activeSubId) return;
    const assigned = state.assignments
      .filter(
        (a) =>
          a.eventId === selectedEvent.id &&
          a.submissionId === activeSubId &&
          a.conflictState !== "Declared"
      )
      .map((a) => a.judgeId);
    setSelectedJudgeIds(Array.from(new Set(assigned)));
  }, [activeSubId, selectedEvent?.id, state.assignments]);

  if (!selectedEvent) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Judge Assignments" breadcrumb="Command Hall">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  const requiredCount = selectedEvent.rules.judgesRequiredPerProject;
  const activeSub = submissions.find((s) => s.id === activeSubId);

  const toggleJudge = (judgeId: string, hasConflict: boolean, isLockedSubmitted: boolean) => {
    if (hasConflict) {
      pushToast("Conflict blocked", "Cannot assign a judge with a declared conflict.", "error");
      return;
    }
    if (isLockedSubmitted) {
      pushToast("Already evaluated", "Locked submitted evaluations remain attached.", "info");
      return;
    }
    setSelectedJudgeIds((prev) =>
      prev.includes(judgeId) ? prev.filter((id) => id !== judgeId) : [...prev, judgeId]
    );
  };

  const handleSave = () => {
    if (!activeSubId) return;
    const res = saveProjectAssignments(selectedEvent.id, activeSubId, selectedJudgeIds);
    if (!res.ok) {
      pushToast("Assignment rejected", res.error, "error");
      return;
    }
    pushToast(
      "Assignments saved",
      `${selectedJudgeIds.length} judge(s) assigned to ${activeSub?.title}.`,
      "success"
    );
  };

  return (
    <WorkspaceShell
      requiredRole="organizer"
      pageTitle="Judge Assignments"
      breadcrumb={`Command Hall · ${selectedEvent.name}`}
    >
      <PageTransition className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-umber">
            Manual assignment prevents duplicate reviews and blocks judges with declared
            conflicts. Target panel size:{" "}
            <strong className="font-mono text-ink">{requiredCount} judges / project</strong>.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Project List */}
          <Card className="lg:col-span-5 overflow-hidden">
            <div className="px-5 py-3.5 bg-paper-soft border-b border-stone">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                Submitted Dossiers ({submissions.length})
              </p>
            </div>
            <div className="divide-y divide-stone/75">
              {submissions.map((sub) => {
                const count = state.assignments.filter(
                  (a) =>
                    a.eventId === selectedEvent.id &&
                    a.submissionId === sub.id &&
                    a.conflictState !== "Declared"
                ).length;
                const active = sub.id === activeSubId;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSelectedSubId(sub.id)}
                    className={cn(
                      "w-full text-left px-5 py-4 flex items-center justify-between gap-3 transition-colors cursor-pointer relative",
                      active ? "bg-paper" : "hover:bg-paper-soft"
                    )}
                  >
                    {active && <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-vermilion" />}
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] text-ash">{sub.docketId}</p>
                      <p className="font-editorial text-lg font-semibold text-ink truncate">
                        {sub.title}
                      </p>
                    </div>
                    <StatusBadge
                      status={count >= requiredCount ? `${count}/${requiredCount} complete` : `${count}/${requiredCount} assigned`}
                    />
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Judge Selection Panel */}
          <Card className="lg:col-span-7 p-6 space-y-5 border-t-[3px] border-t-ink">
            {activeSub ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                      Assigning Panel For
                    </p>
                    <h2 className="font-editorial text-2xl font-semibold text-ink mt-0.5">
                      {activeSub.title}
                    </h2>
                  </div>
                  <StatusBadge
                    status={`${selectedJudgeIds.length} of ${requiredCount} required`}
                  />
                </div>

                <div className="space-y-2.5">
                  {judges.map((judge) => {
                    const isSelected = selectedJudgeIds.includes(judge.id);
                    const hasConflict = judge.declaredConflictSubmissionIds.includes(activeSub.id);
                    const existingAssignment = state.assignments.find(
                      (a) =>
                        a.eventId === selectedEvent.id &&
                        a.submissionId === activeSub.id &&
                        a.judgeId === judge.id
                    );
                    const isLockedSubmitted = existingAssignment?.status === "Submitted";
                    const workload = state.assignments.filter(
                      (a) =>
                        a.eventId === selectedEvent.id &&
                        a.judgeId === judge.id &&
                        a.conflictState !== "Declared"
                    ).length;

                    return (
                      <div
                        key={judge.id}
                        onClick={() => toggleJudge(judge.id, hasConflict, isLockedSubmitted)}
                        role="checkbox"
                        aria-checked={isSelected}
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === " " || e.key === "Enter") {
                            e.preventDefault();
                            toggleJudge(judge.id, hasConflict, isLockedSubmitted);
                          }
                        }}
                        className={cn(
                          "p-4 border rounded-lg flex items-center justify-between gap-4 transition-colors",
                          hasConflict
                            ? "border-vermilion-border bg-vermilion-soft/45 opacity-80 cursor-not-allowed"
                            : isSelected
                            ? "border-ink bg-paper cursor-pointer"
                            : "border-stone bg-ivory hover:border-stone-strong cursor-pointer"
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={cn(
                              "h-5 w-5 mt-0.5 rounded-lg border flex items-center justify-center shrink-0",
                              isSelected
                                ? "bg-ink border-ink text-paper"
                                : "bg-ivory border-stone-strong"
                            )}
                          >
                            {isSelected && <Check className="h-3.5 w-3.5" />}
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-ink">
                              {judge.name}
                              {isLockedSubmitted && (
                                <span className="ml-2 font-mono text-[9px] uppercase text-pine">
                                  Eval Submitted
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-umber">{judge.title}</p>
                            {hasConflict && (
                              <p className="text-[11px] text-vermilion flex items-center gap-1 mt-1">
                                <AlertTriangle className="h-3 w-3 shrink-0" />
                                Conflict declared:{" "}
                                {judge.conflictNotes?.[activeSub.id] ?? "Blocked from assignment."}
                              </p>
                            )}
                          </div>
                        </div>

                        <span className="font-mono text-[11px] text-ash shrink-0">
                          Load: {workload}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-4 border-t border-stone flex items-center justify-between gap-3">
                  <span className="text-xs text-umber">
                    Changes immediately populate each judge&apos;s Review Chamber queue.
                  </span>
                  <Button onClick={handleSave}>
                    <Save className="h-3.5 w-3.5" />
                    Save Assignments
                  </Button>
                </div>
              </>
            ) : (
              <p className="text-sm text-ash">No finalized submissions available to assign.</p>
            )}
          </Card>
        </div>
      </PageTransition>
    </WorkspaceShell>
  );
}
