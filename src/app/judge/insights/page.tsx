"use client";

import React, { useMemo, useState } from "react";
import { Lock } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { ButtonLink, Card, Select } from "@/components/ui/Primitives";
import { EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { EvaluationInsightsView } from "@/components/features/EvaluationInsightsView";
import { useVerdict } from "@/context/VerdictContext";
import {
  getAssignedProjects,
  getEventRubric,
  getVisibleEvaluationsForInsights,
} from "@/services/verdictService";

export default function JudgeInsightsPage() {
  const { state, currentUser, selectedEvent } = useVerdict();
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<string>("");

  const assignedSubmitted = useMemo(() => {
    if (!selectedEvent || !currentUser) return [];
    return getAssignedProjects(state, selectedEvent.id, currentUser.id).filter(
      (r) => r.assignment.status === "Submitted"
    );
  }, [state, selectedEvent, currentUser]);

  if (!selectedEvent || !currentUser) {
    return (
      <WorkspaceShell requiredRole="judge" pageTitle="Evaluation Insights" breadcrumb="Review Chamber">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  // Strictly enforce independent evaluation before reveal!
  if (!selectedEvent.rules.revealEnabled) {
    return (
      <WorkspaceShell
        requiredRole="judge"
        pageTitle="Evaluation Insights"
        breadcrumb={`Review Chamber · ${selectedEvent.name}`}
      >
        <Card className="p-10 sm:p-14 max-w-2xl mx-auto text-center space-y-4">
          <div className="h-12 w-12 mx-auto border border-stone bg-paper-soft flex items-center justify-center rounded-lg">
            <Lock className="h-5 w-5 text-ink" />
          </div>
          <h2 className="font-editorial text-3xl font-semibold text-ink">
            Peer evaluations are sealed until reveal
          </h2>
          <p className="text-sm text-umber leading-relaxed max-w-md mx-auto">
            To preserve independent judgement, VERDICT does not request or display peer
            scores while judging is still open for {selectedEvent.name}.
          </p>
          <div className="pt-2">
            <ButtonLink href="/judge/projects">Return to Assigned Projects</ButtonLink>
          </div>
        </Card>
      </WorkspaceShell>
    );
  }

  if (assignedSubmitted.length === 0) {
    return (
      <WorkspaceShell
        requiredRole="judge"
        pageTitle="Evaluation Insights"
        breadcrumb={`Review Chamber · ${selectedEvent.name}`}
      >
        <EmptyState
          title="No closed dossiers available yet"
          description="Submit your evaluation for an assigned project before inspecting post-reveal comparisons."
          action={<ButtonLink href="/judge/projects">Open Assigned Projects</ButtonLink>}
        />
      </WorkspaceShell>
    );
  }

  const activeRow =
    assignedSubmitted.find((r) => r.submission.id === selectedSubmissionId) ??
    assignedSubmitted[0];
  const rubric = getEventRubric(state, selectedEvent.id);
  const visibleEvaluations = getVisibleEvaluationsForInsights(
    state,
    selectedEvent.id,
    activeRow.submission.id,
    "judge"
  );
  const eventJudges = state.judges.filter((j) => j.eventId === selectedEvent.id);

  return (
    <WorkspaceShell
      requiredRole="judge"
      pageTitle="Evaluation Insights"
      breadcrumb={`Review Chamber · ${selectedEvent.name}`}
    >
      <PageTransition className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-stone">
          <div className="space-y-1">
            <p className="text-sm text-umber">
              Neutral criterion-by-criterion comparison for your submitted, closed
              assignments. Private drafts are never exposed.
            </p>
          </div>
          <div className="w-full sm:w-[280px]">
            <Select
              label="Select Assigned Project"
              value={activeRow.submission.id}
              onChange={(e) => setSelectedSubmissionId(e.target.value)}
            >
              {assignedSubmitted.map((row) => (
                <option key={row.submission.id} value={row.submission.id}>
                  {row.submission.docketId} — {row.submission.title}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <EvaluationInsightsView
          submission={activeRow.submission}
          team={activeRow.team}
          rubric={rubric}
          evaluations={visibleEvaluations}
          judges={eventJudges}
          requiredJudgesCount={selectedEvent.rules.judgesRequiredPerProject}
          viewerRole="judge"
        />
      </PageTransition>
    </WorkspaceShell>
  );
}
