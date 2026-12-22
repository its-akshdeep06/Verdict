"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Lock,
  Plus,
  Save,
  Trash2,
  Unlock,
} from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Button, Card, Input, StatusBadge, Textarea } from "@/components/ui/Primitives";
import { Modal } from "@/components/ui/Overlays";
import { NoEventSelected } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { getEventRubric } from "@/services/verdictService";
import { calculateRubricTotalWeight } from "@/lib/scoring";
import { useToast } from "@/components/ui/Toast";
import type { RubricCriterion } from "@/types/verdict";
import { cn } from "@/lib/formatters";

export default function OrganizerRubricPage() {
  const { pushToast } = useToast();
  const { state, selectedEvent, saveEventRubric } = useVerdict();

  const initialCriteria = selectedEvent ? getEventRubric(state, selectedEvent.id) : [];
  const [criteria, setCriteria] = useState<RubricCriterion[]>(initialCriteria);
  const [exceptionUnlocked, setExceptionUnlocked] = useState(false);
  const [exceptionReason, setExceptionReason] = useState("");
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);

  useEffect(() => {
    if (!selectedEvent) return;
    setCriteria(getEventRubric(state, selectedEvent.id));
    setExceptionUnlocked(false);
    setExceptionReason("");
  }, [selectedEvent?.id]);

  if (!selectedEvent) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Rubric Builder" breadcrumb="Command Hall">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  const totalWeight = calculateRubricTotalWeight(criteria);
  const weightValid = Math.abs(totalWeight - 100) < 0.01;
  const judgingStarted = ["Judging", "Review Insights", "Results Ready", "Published", "Archived"].includes(
    selectedEvent.status
  );
  const isLocked = judgingStarted && !exceptionUnlocked;

  const updateField = <K extends keyof RubricCriterion>(
    id: string,
    key: K,
    value: RubricCriterion[K]
  ) => {
    setCriteria((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [key]: value } : c))
    );
  };

  const move = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= criteria.length) return;
    setCriteria((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy.map((c, i) => ({ ...c, order: i + 1 }));
    });
  };

  const addCriterion = () => {
    setCriteria((prev) => [
      ...prev,
      {
        id: `crit-${Date.now()}`,
        eventId: selectedEvent.id,
        order: prev.length + 1,
        name: "New Criterion",
        description: "Explain what judges should inspect for this criterion.",
        weight: 0,
        maxScore: selectedEvent.rules.scoreScaleMax,
        requiredComment: true,
      },
    ]);
  };

  const handleSave = () => {
    const res = saveEventRubric(
      selectedEvent.id,
      criteria,
      exceptionUnlocked ? exceptionReason : undefined
    );
    if (!res.ok) {
      pushToast("Cannot save rubric", res.error, "error");
      return;
    }
    pushToast(
      "Rubric saved",
      "Total weight verified at 100% and synced to Judge Review Chamber.",
      "success"
    );
  };

  return (
    <WorkspaceShell
      requiredRole="organizer"
      pageTitle="Rubric Builder"
      breadcrumb={`Command Hall · ${selectedEvent.name}`}
    >
      <PageTransition className="space-y-6">
        {/* Persistent Total Weight Header */}
        <Card
          className={cn(
            "p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t-[3px]",
            weightValid ? "border-t-pine" : "border-t-vermilion"
          )}
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                Total Rubric Weight
              </span>
              <StatusBadge
                status={weightValid ? "Valid · 100%" : `Invalid · ${totalWeight}%`}
              />
              {judgingStarted && (
                <StatusBadge
                  status={exceptionUnlocked ? "Exception Unlocked" : "Locked (Judging Started)"}
                />
              )}
            </div>
            <p className="font-editorial text-3xl font-semibold text-ink font-tabular leading-none pt-1">
              {totalWeight}%{" "}
              <span className="text-sm font-sans font-normal text-umber">
                / 100% required to save
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isLocked && (
              <Button variant="secondary" size="sm" onClick={() => setUnlockModalOpen(true)}>
                <Unlock className="h-3.5 w-3.5" />
                Controlled Exception
              </Button>
            )}
            <Button variant="secondary" size="sm" disabled={isLocked} onClick={addCriterion}>
              <Plus className="h-3.5 w-3.5" />
              Add Criterion
            </Button>
            <Button size="sm" disabled={isLocked || !weightValid} onClick={handleSave}>
              <Save className="h-3.5 w-3.5" />
              Save Rubric
            </Button>
          </div>
        </Card>

        {isLocked && (
          <div className="flex items-center gap-2.5 border border-stone bg-paper-soft px-4 py-3 text-xs text-umber rounded-lg">
            <Lock className="h-4 w-4 text-ink shrink-0" />
            <span>
              Editing is locked once judging begins to protect scoring fairness. Use{" "}
              <strong>Controlled Exception</strong> only with a recorded audit reason.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Editable Criteria List */}
          <div className="xl:col-span-7 space-y-4">
            {criteria.map((c, idx) => (
              <Card key={c.id} className="p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-vermilion font-semibold">
                    Criterion 0{idx + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={isLocked || idx === 0}
                      onClick={() => move(idx, -1)}
                      aria-label="Move criterion up"
                      className="p-1.5 text-ash hover:text-ink disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isLocked || idx === criteria.length - 1}
                      onClick={() => move(idx, 1)}
                      aria-label="Move criterion down"
                      className="p-1.5 text-ash hover:text-ink disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isLocked || criteria.length <= 1}
                      onClick={() => setCriteria((prev) => prev.filter((item) => item.id !== c.id))}
                      aria-label="Remove criterion"
                      className="p-1.5 text-ash hover:text-vermilion disabled:opacity-30 cursor-pointer ml-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-6">
                    <Input
                      label="Name"
                      value={c.name}
                      disabled={isLocked}
                      onChange={(e) => updateField(c.id, "name", e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Input
                      label="Weight (%)"
                      type="number"
                      min={0}
                      max={100}
                      value={c.weight}
                      disabled={isLocked}
                      onChange={(e) => updateField(c.id, "weight", Number(e.target.value))}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Input
                      label="Max Score"
                      type="number"
                      min={1}
                      max={100}
                      value={c.maxScore}
                      disabled={isLocked}
                      onChange={(e) => updateField(c.id, "maxScore", Number(e.target.value))}
                    />
                  </div>
                </div>

                <Textarea
                  label="Explanation Shown to Judges"
                  value={c.description}
                  disabled={isLocked}
                  onChange={(e) => updateField(c.id, "description", e.target.value)}
                  className="min-h-[68px]"
                />

                <label className="flex items-center gap-2 text-xs text-umber cursor-pointer">
                  <input
                    type="checkbox"
                    checked={c.requiredComment}
                    disabled={isLocked}
                    onChange={(e) => updateField(c.id, "requiredComment", e.target.checked)}
                    className="accent-ink"
                  />
                  Require written justification comment before submitting
                </label>
              </Card>
            ))}
          </div>

          {/* Live Judge Scoring Form Preview */}
          <Card className="xl:col-span-5 p-6 space-y-5 xl:sticky xl:top-[88px] bg-paper-soft border-t-[3px] border-t-ink">
            <div className="border-b border-stone pb-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                Live Preview
              </p>
              <h2 className="font-editorial text-xl font-semibold text-ink mt-0.5">
                Judge Review Chamber Form
              </h2>
            </div>

            <div className="space-y-4">
              {criteria.map((c) => (
                <div
                  key={c.id}
                  className="bg-ivory border border-stone p-4 rounded-lg space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink">{c.name}</span>
                    <span className="font-mono text-[10px] text-umber bg-bone px-1.5 py-0.5">
                      {c.weight}%
                    </span>
                  </div>
                  <p className="text-[11px] text-ash leading-relaxed">{c.description}</p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {Array.from({ length: Math.min(10, c.maxScore) }).map((_, i) => (
                      <span
                        key={i}
                        className="h-6 w-6 border border-stone-strong text-[10px] font-mono text-ash flex items-center justify-center rounded-md"
                      >
                        {i + 1}
                      </span>
                    ))}
                    {c.maxScore > 10 && (
                      <span className="text-[10px] font-mono text-ash self-center ml-1">
                        …/{c.maxScore}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-ash">
                    {c.requiredComment ? "Written comment required" : "Comment optional"}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Controlled Exception Modal */}
        <Modal
          open={unlockModalOpen}
          onClose={() => setUnlockModalOpen(false)}
          title="Authorize Rubric Edit Exception"
          description="Record why the rubric is being adjusted after judging started. This action is preserved in the audit log."
          size="sm"
        >
          <div className="space-y-4">
            <Textarea
              label="Exception Reason"
              placeholder="e.g. Clarifying phrasing of Technical execution criterion without altering weights…"
              value={exceptionReason}
              onChange={(e) => setExceptionReason(e.target.value)}
              required
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-stone">
              <Button variant="secondary" onClick={() => setUnlockModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="accent"
                disabled={!exceptionReason.trim()}
                onClick={() => {
                  setExceptionUnlocked(true);
                  setUnlockModalOpen(false);
                  pushToast("Exception unlocked", "Save changes to record the audit entry.", "info");
                }}
              >
                Unlock for Editing
              </Button>
            </div>
          </div>
        </Modal>
      </PageTransition>
    </WorkspaceShell>
  );
}
