"use client";

import React, { useMemo, useState } from "react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Select } from "@/components/ui/Primitives";
import { EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { EvaluationInsightsView } from "@/components/features/EvaluationInsightsView";
import { useVerdict } from "@/context/VerdictContext";
import { getEventRubric, getVisibleEvaluationsForInsights } from "@/services/verdictService";
import { useToast } from "@/components/ui/Toast";

export default function OrganizerInsightsPage() {
  const { pushToast } = useToast();
  const {
    state,
    selectedEvent,
    addInsightNote,
    authorizeEvaluationRevision,
  } = useVerdict();

  const [trackFilter, setTrackFilter] = useState("all");
  const [selectedSubId, setSelectedSubId] = useState("sub-pulsegrid");
  const [criterionFilter, setCriterionFilter] = useState("all");

  const submissions = useMemo(() => {
    if (!selectedEvent) return [];
    return state.submissions.filter((s) => {
      if (s.eventId !== selectedEvent.id) return false;
      if (s.status === "Draft" || s.status === "Not Started") return false;
      if (trackFilter !== "all" && s.trackId !== trackFilter) return false;
      return true;
    });
  }, [state.submissions, selectedEvent, trackFilter]);

  if (!selectedEvent) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Evaluation Insights" breadcrumb="Command Hall">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  const activeSub =
    submissions.find((s) => s.id === selectedSubId) ?? submissions[0];
  const rubric = getEventRubric(state, selectedEvent.id);
  const eventJudges = state.judges.filter((j) => j.eventId === selectedEvent.id);

  return (
    <WorkspaceShell
      requiredRole="organizer"
      pageTitle="Evaluation Insights"
      breadcrumb={`Command Hall · ${selectedEvent.name}`}
    >
      <PageTransition className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-5 border-b border-stone">
          <Select
            label="Filter by Track"
            value={trackFilter}
            onChange={(e) => setTrackFilter(e.target.value)}
          >
            <option value="all">All Tracks</option>
            {selectedEvent.tracks.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </Select>

          <Select
            label="Project Dossier"
            value={activeSub?.id ?? ""}
            onChange={(e) => setSelectedSubId(e.target.value)}
          >
            {submissions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.docketId} — {s.title}
              </option>
            ))}
          </Select>

          <Select
            label="Criterion Filter"
            value={criterionFilter}
            onChange={(e) => setCriterionFilter(e.target.value)}
          >
            <option value="all">All Criteria</option>
            {rubric.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.weight}%)
              </option>
            ))}
          </Select>
        </div>

        {!activeSub ? (
          <EmptyState
            title="No matching dossiers"
            description="Adjust the track filter to inspect submitted evaluations."
          />
        ) : (
          <EvaluationInsightsView
            submission={activeSub}
            team={state.teams.find((t) => t.id === activeSub.teamId)}
            rubric={rubric}
            evaluations={getVisibleEvaluationsForInsights(
              state,
              selectedEvent.id,
              activeSub.id,
              "organizer"
            )}
            judges={eventJudges}
            requiredJudgesCount={selectedEvent.rules.judgesRequiredPerProject}
            viewerRole="organizer"
            selectedCriterionId={criterionFilter}
            notes={state.insightNotes.filter(
              (n) => n.eventId === selectedEvent.id && n.submissionId === activeSub.id
            )}
            onAddNote={(note) => {
              const res = addInsightNote(selectedEvent.id, activeSub.id, note);
              if (res.ok) {
                pushToast("Discussion note saved", "Stored privately for organizers.", "success");
              }
            }}
            onAuthorizeRevision={(evaluationId, reason) => {
              const res = authorizeEvaluationRevision(evaluationId, reason);
              if (res.ok) {
                pushToast(
                  "Revision authorized",
                  "Evaluation unlocked and logged in audit history.",
                  "info"
                );
              }
            }}
          />
        )}
      </PageTransition>
    </WorkspaceShell>
  );
}
