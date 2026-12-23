"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Lock, MessageSquare, RefreshCw, ShieldCheck, RotateCcw } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Button, Card, StatusBadge, Textarea } from "@/components/ui/Primitives";
import { EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { Modal } from "@/components/ui/Overlays";
import { useVerdict } from "@/context/VerdictContext";
import { organizerApi } from "@/services/verdictService";
import { useToast } from "@/components/ui/Toast";

interface CriterionScore {
  criterionId: string;
  name: string;
  weight: number;
  maxScore: number;
  score: number;
  comment: string;
}

interface EvaluationView {
  id: string;
  judgeName: string;
  status: string;
  submittedAt: string | null;
  overallSummary: string;
  criteriaScores: CriterionScore[];
}

interface SubmissionView {
  id: string;
  docketId: string;
  title: string;
  tagline: string;
  teamName: string;
  trackName: string;
  evaluations: EvaluationView[];
  notes: Array<{ id: string; body: string; createdAt: string; authorName: string }>;
}

interface InsightsView {
  eventName: string;
  submissions: SubmissionView[];
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function mapInsights(raw: unknown): InsightsView {
  const root = record(raw);
  const rows = array(root.submissions ?? root.projects);
  return {
    eventName: text(record(root.event).name, "Evaluation Insights"),
    submissions: rows.map((value) => {
      const item = record(value);
      const submission = record(item.submission ?? item);
      const team = record(item.team);
      const track = record(item.track);
      const evaluations = array(item.evaluations);
      const notes = array(item.notes ?? item.insightNotes);
      return {
        id: text(submission.id ?? item.submissionId ?? item.id),
        docketId: text(submission.docket_id ?? item.docketId, "—"),
        title: text(submission.title, "Project submission"),
        tagline: text(submission.tagline),
        teamName: text(item.teamName ?? team.name, "Team"),
        trackName: text(item.trackName ?? track.name, "Track"),
        evaluations: evaluations.map((value) => {
          const evaluation = record(value);
          const judge = record(evaluation.judge);
          return {
            id: text(evaluation.id),
            judgeName: text(evaluation.judgeName ?? judge.name, "Judge"),
            status: text(evaluation.status, "Submitted"),
            submittedAt: text(evaluation.submittedAt ?? evaluation.submitted_at) || null,
            overallSummary: text(evaluation.overallSummary ?? evaluation.overall_summary),
            criteriaScores: array(evaluation.criteriaScores ?? evaluation.criteria_scores).map((entry) => {
              const score = record(entry);
              return {
                criterionId: text(score.criterionId ?? score.criterion_id),
                name: text(score.name ?? score.criterionName, "Criterion"),
                weight: Number(score.weight ?? 0),
                maxScore: Number(score.maxScore ?? score.max_score ?? 10),
                score: Number(score.score ?? 0),
                comment: text(score.comment),
              };
            }),
          };
        }),
        notes: notes.map((value) => {
          const note = record(value);
          return {
            id: text(note.id),
            body: text(note.body ?? note.note),
            createdAt: text(note.created_at ?? note.createdAt),
            authorName: text(note.authorName ?? record(note.author).name, "Organizer"),
          };
        }),
      };
    }),
  };
}

export default function OrganizerInsightsPage() {
  const { pushToast } = useToast();
  const { hydrated, currentUser, selectedEvent } = useVerdict();
  const [data, setData] = useState<InsightsView | null>(null);
  const [selected, setSelected] = useState<SubmissionView | null>(null);
  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [noteText, setNoteText] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);
  const [revisionTarget, setRevisionTarget] = useState<EvaluationView | null>(null);
  const [revisionReason, setRevisionReason] = useState("");
  const [revisionSaving, setRevisionSaving] = useState(false);

  const eventId = selectedEvent?.id;
  const eventSlug = selectedEvent?.slug;
  const loading = Boolean(eventId && loadedEventId !== eventId);

  useEffect(() => {
    // Clear event-scoped insights and open review actions on event changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setData(null);
    setSelected(null);
    setLoadError(null);
    setRevealed(false);
    setNoteText("");
    setNoteSaving(false);
    setRevisionTarget(null);
    setRevisionReason("");
    setRevisionSaving(false);
  }, [eventId]);

  useEffect(() => {
    if (!eventId || !eventSlug || !currentUser) return;
    let active = true;
    organizerApi.insights(eventSlug).then((result) => {
      if (!active) return;
      if (!result.ok) {
        setData(null);
        setRevealed(false);
        setLoadError(result.error.message);
        setLoadedEventId(eventId);
        return;
      }
      const mapped = mapInsights(result.data);
      setData(mapped);
      setRevealed(true);
      setLoadError(null);
      setSelected((previous) =>
        previous && mapped.submissions.some((submission) => submission.id === previous.id)
          ? mapped.submissions.find((submission) => submission.id === previous.id) ?? null
          : mapped.submissions[0] ?? null
      );
      setLoadedEventId(eventId);
    }).catch((error: unknown) => {
      if (!active) return;
      setData(null);
      setRevealed(false);
      setLoadError(error instanceof Error ? error.message : "Evaluation insights are unavailable.");
      setLoadedEventId(eventId);
    });
    return () => { active = false; };
  }, [eventId, eventSlug, currentUser, reloadKey]);

  const allEvaluationCount = useMemo(
    () => data?.submissions.reduce((total, submission) => total + submission.evaluations.length, 0) ?? 0,
    [data]
  );

  if (!hydrated) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Evaluation Insights" breadcrumb="Organizer Workspace"><div className="py-16 text-center text-sm text-ash">Checking official reveal status…</div></WorkspaceShell>;
  }

  if (!selectedEvent || !currentUser) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Evaluation Insights" breadcrumb="Organizer Workspace"><NoEventSelected /></WorkspaceShell>;
  }

  if (loading) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Evaluation Insights" breadcrumb={"Organizer Workspace · " + selectedEvent.name}><div className="py-16 text-center text-sm text-ash">Loading reveal-authorized evaluation insights…</div></WorkspaceShell>;
  }

  if (!revealed || !data) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Evaluation Insights" breadcrumb={"Organizer Workspace · " + selectedEvent.name}>
        <Card className="max-w-2xl mx-auto p-8 sm:p-10 space-y-4 text-center">
          <div className="h-12 w-12 mx-auto rounded-xl bg-paper-soft border border-stone flex items-center justify-center"><Lock className="h-5 w-5 text-ash" /></div>
          <h2 className="font-editorial text-3xl font-semibold text-ink">Evaluation Insights are sealed</h2>
          <p className="text-sm text-umber leading-relaxed">{loadError ?? "Individual evaluations remain hidden until an authorized organizer completes the official reveal."}</p>
          <p className="text-xs text-ash">Operational progress remains available on the Judging Progress page. This surface never falls back to local or cached score data.</p>
          <Button variant="secondary" size="sm" onClick={() => setReloadKey((value) => value + 1)}><RefreshCw className="h-3.5 w-3.5" /> Check Reveal Status</Button>
        </Card>
      </WorkspaceShell>
    );
  }

  const current = data.submissions.find((submission) => submission.id === selected?.id) ?? selected;

  const addNote = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!eventSlug || !current || !noteText.trim() || noteSaving) return;
    setNoteSaving(true);
    const result = await organizerApi.addInsightNote(eventSlug, current.id, noteText.trim());
    setNoteSaving(false);
    if (!result.ok) {
      pushToast("Note not saved", result.error.message, "error");
      return;
    }
    setNoteText("");
    pushToast("Organizer note recorded", "The note is stored with its author and timestamp.", "success");
    setReloadKey((value) => value + 1);
  };

  const authorizeRevision = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!revisionTarget || !revisionReason.trim() || revisionSaving) return;
    setRevisionSaving(true);
    const result = await organizerApi.authorizeRevision(revisionTarget.id, revisionReason.trim());
    setRevisionSaving(false);
    if (!result.ok) {
      pushToast("Correction not authorized", result.error.message, "error");
      return;
    }
    setRevisionTarget(null);
    setRevisionReason("");
    pushToast("Evaluation correction authorized", "The judge may submit a correction with an immutable revision record.", "success");
    setReloadKey((value) => value + 1);
  };

  return (
    <WorkspaceShell requiredRole="organizer" pageTitle="Evaluation Insights" breadcrumb={"Organizer Workspace · " + data.eventName}>
      <PageTransition className="space-y-6">
        <Card className="p-5 border-l-[3px] border-l-pine space-y-2">
          <div className="flex items-center gap-2 text-pine"><ShieldCheck className="h-4 w-4" /><p className="font-mono text-[10px] uppercase tracking-[0.14em] font-semibold">Official Reveal Completed</p></div>
          <p className="text-sm text-umber">These evaluation comparisons are available only after the server-authorized reveal. The panel presents recorded scores and written context neutrally; it does not flag bias, force consensus, or select a winner.</p>
          <div className="flex flex-wrap gap-3 text-xs text-ash"><span>{data.submissions.length} submissions</span><span>{allEvaluationCount} submitted evaluations</span></div>
        </Card>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <Card className="xl:col-span-5 p-5 space-y-3">
            <h2 className="font-editorial text-xl font-semibold text-ink">Project Evaluations</h2>
            <div className="divide-y divide-stone">
              {data.submissions.map((submission) => (
                <button key={submission.id} type="button" onClick={() => setSelected(submission)} className={"w-full text-left py-3 px-3 rounded-lg transition-colors " + (current?.id === submission.id ? "bg-paper-soft border border-stone" : "hover:bg-paper-soft/60")}>
                  <p className="font-mono text-[10px] uppercase text-ash">{submission.docketId} · {submission.trackName}</p>
                  <p className="text-sm font-semibold text-ink">{submission.title}</p>
                  <p className="text-xs text-umber">{submission.teamName} · {submission.evaluations.length} evaluation(s)</p>
                </button>
              ))}
            </div>
          </Card>

          <div className="xl:col-span-7 space-y-5">
            {!current ? (
              <EmptyState title="Select a project" description="Choose a submission to review its revealed evaluations." />
            ) : (
              <>
                <Card className="p-5 space-y-2">
                  <p className="font-mono text-[10px] uppercase text-vermilion">{current.docketId}</p>
                  <h2 className="font-editorial text-2xl font-semibold text-ink">{current.title}</h2>
                  <p className="text-xs text-umber">{current.teamName} · {current.trackName}</p>
                  <p className="text-sm text-umber">{current.tagline}</p>
                </Card>

                <Card className="p-5 space-y-4">
                  <h3 className="font-editorial text-lg font-semibold text-ink">Submitted Evaluations</h3>
                  {current.evaluations.map((evaluation, index) => (
                    <div key={evaluation.id} className="border border-stone rounded-lg p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div><p className="text-sm font-semibold text-ink">Judge {index + 1} · {evaluation.judgeName}</p><p className="text-[11px] text-ash">{evaluation.submittedAt ? new Date(evaluation.submittedAt).toLocaleString("en-IN") : "Submission time unavailable"}</p></div>
                        <StatusBadge status={evaluation.status} />
                      </div>
                      {evaluation.criteriaScores.map((score) => (
                        <div key={score.criterionId} className="grid grid-cols-1 sm:grid-cols-[1fr_80px] gap-2 border-t border-stone pt-2">
                          <div><p className="text-xs font-semibold text-ink">{score.name} · {score.weight}%</p>{score.comment && <p className="text-xs text-umber mt-1 whitespace-pre-line">{score.comment}</p>}</div>
                          <p className="font-editorial text-lg font-semibold text-ink sm:text-right">{score.score}/{score.maxScore}</p>
                        </div>
                      ))}
                      {evaluation.overallSummary && <div className="bg-paper-soft p-3 rounded-lg"><p className="font-mono text-[10px] uppercase text-ash">Overall Summary</p><p className="text-xs text-umber mt-1 whitespace-pre-line">{evaluation.overallSummary}</p></div>}
                      <div className="flex justify-end border-t border-stone pt-2"><Button variant="secondary" size="sm" onClick={() => setRevisionTarget(evaluation)}><RotateCcw className="h-3.5 w-3.5" /> Authorize Correction</Button></div>
                    </div>
                  ))}
                  {current.evaluations.length === 0 && <p className="text-sm text-ash">No submitted evaluations are available for this project.</p>}
                </Card>

                <Card className="p-5 space-y-4">
                  <h3 className="font-editorial text-lg font-semibold text-ink flex items-center gap-2"><MessageSquare className="h-4 w-4" /> Organizer Context Notes</h3>
                  <div className="space-y-2">
                    {current.notes.map((note) => <div key={note.id} className="border border-stone bg-paper-soft rounded-lg p-3"><p className="text-xs text-ink whitespace-pre-line">{note.body}</p><p className="text-[10px] text-ash mt-2">{note.authorName} · {note.createdAt ? new Date(note.createdAt).toLocaleString("en-IN") : ""}</p></div>)}
                    {current.notes.length === 0 && <p className="text-xs text-ash">No organizer context notes have been added.</p>}
                  </div>
                  <form onSubmit={(event) => void addNote(event)} className="space-y-2">
                    <Textarea label="Add neutral context note" value={noteText} onChange={(event) => setNoteText(event.target.value)} rows={3} placeholder="Record context for the post-reveal review…" />
                    <div className="flex justify-end"><Button type="submit" size="sm" loading={noteSaving} disabled={noteSaving || !noteText.trim()}>Save Note</Button></div>
                  </form>
                </Card>
              </>
            )}
          </div>
        </div>

        <Modal open={Boolean(revisionTarget)} onClose={() => setRevisionTarget(null)} title="Authorize evaluation correction" description="The original submitted evaluation remains preserved. The judge must provide a correction through the authorized revision workflow." size="sm">
          <form onSubmit={(event) => void authorizeRevision(event)} className="space-y-4">
            <Textarea label="Organizer reason" value={revisionReason} onChange={(event) => setRevisionReason(event.target.value)} required rows={4} placeholder="Explain why a correction is authorized…" />
            <div className="flex justify-end gap-2 border-t border-stone pt-3">
              <Button variant="secondary" onClick={() => setRevisionTarget(null)} disabled={revisionSaving}>Cancel</Button>
              <Button type="submit" loading={revisionSaving} disabled={revisionSaving || !revisionReason.trim()}>Authorize Correction</Button>
            </div>
          </form>
        </Modal>
      </PageTransition>
    </WorkspaceShell>
  );
}
