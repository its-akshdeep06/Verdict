"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AlertTriangle, Download, Save, Send } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Button, Card, Textarea } from "@/components/ui/Primitives";
import { ErrorState, Skeleton } from "@/components/ui/DataDisplay";
import { ConfirmDialog } from "@/components/ui/Overlays";
import { useVerdict } from "@/context/VerdictContext";
import { judgeApi, submissionsApi } from "@/services/verdictService";
import { useToast } from "@/components/ui/Toast";

type Dossier = {
  assignment: { id: string };
  judgingWindow: "before" | "open" | "closed";
  submission: { id: string; docket_id: string; title: string; tagline: string; problem: string; solution: string; tech_stack: string[] | null };
  files: Array<{ id: string; mime_type: string; size_bytes: number; category: string }>;
  rubric: Array<{ id: string; name: string; description: string; max_score: number; required_comment: boolean }>;
  evaluation: { status: string; scoresByCriterion: Record<string, number>; commentsByCriterion: Record<string, string>; overallSummary: string } | null;
};

export default function JudgeProjectPage() {
  const params = useParams<{ submissionId: string }>();
  const router = useRouter();
  const { selectedEvent } = useVerdict();
  const { pushToast } = useToast();
  const [dossier, setDossier] = useState<Dossier | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadedSubmissionId, setLoadedSubmissionId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [comments, setComments] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState("");
  const [saving, setSaving] = useState(false);
  const [downloadingFileId, setDownloadingFileId] = useState<string | null>(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [conflictReason, setConflictReason] = useState("");

  useEffect(() => {
    let live = true;
    void judgeApi.getDossier(params.submissionId)
      .then((result) => {
        if (!live) return;
        if (!result.ok) {
          setError(result.error.message);
          setLoadedSubmissionId(params.submissionId);
          return;
        }
        setError(null);
        setDossier(result.data);
        setScores(result.data.evaluation?.scoresByCriterion ?? {});
        setComments(result.data.evaluation?.commentsByCriterion ?? {});
        setSummary(result.data.evaluation?.overallSummary ?? "");
        setLoadedSubmissionId(params.submissionId);
      })
      .catch((requestError: unknown) => {
        if (!live) return;
        setError(requestError instanceof Error ? requestError.message : "Unable to load this project.");
        setLoadedSubmissionId(params.submissionId);
      });
    return () => { live = false; };
  }, [params.submissionId, reloadKey]);

  const loading = loadedSubmissionId !== params.submissionId;
  const invalid = useMemo(() => dossier?.rubric.some((criterion) => !scores[criterion.id] || (criterion.required_comment && !comments[criterion.id]?.trim())) ?? false, [dossier, scores, comments]);
  const evaluationLocked = dossier?.evaluation?.status === "Submitted";
  const editsBlocked = dossier?.judgingWindow === "closed" || evaluationLocked;
  const save = async (finalize: boolean) => {
    if (!dossier || saving) return;
    if (finalize && dossier.judgingWindow !== "open") {
      pushToast("Judging window unavailable", "Final evaluations can only be submitted during the scheduled judging window.", "error");
      return;
    }
    if (!finalize && editsBlocked) {
      pushToast("Evaluation locked", evaluationLocked ? "This evaluation has already been submitted." : "The judging deadline has passed. Draft edits require an organizer-authorized extension.", "error");
      return;
    }

    setSaving(true);
    try {
      const payload = { scoresByCriterion: scores, commentsByCriterion: comments, overallSummary: summary };
      const result = finalize
        ? await judgeApi.submitEvaluation(String(dossier.assignment.id), payload)
        : await judgeApi.saveDraft(String(dossier.assignment.id), payload);
      if (!result.ok) {
        pushToast("Could not save evaluation", result.error.message, "error");
        return;
      }
      pushToast(finalize ? "Evaluation submitted" : "Private draft saved", finalize ? "Your locked receipt is now available." : "Only you can view this draft.", "success");
      if (finalize) router.push("/judge/projects");
    } catch (requestError) {
      pushToast("Could not save evaluation", requestError instanceof Error ? requestError.message : "Please try again.", "error");
    } finally {
      setSaving(false);
    }
  };
  const downloadFile = async (fileId: string) => {
    if (!dossier || downloadingFileId) return;
    setDownloadingFileId(fileId);
    try {
      const result = await submissionsApi.getDownloadUrl(params.submissionId, fileId);
      if (!result.ok) {
        pushToast("Unable to download file", result.error.message, "error");
        return;
      }
      window.location.assign(result.data.downloadUrl);
    } catch (requestError) {
      pushToast("Unable to download file", requestError instanceof Error ? requestError.message : "Please try again.", "error");
    } finally {
      setDownloadingFileId(null);
    }
  };

  const declareConflict = async () => {
    if (!dossier || conflictReason.trim().length < 5) return;
    try {
      const result = await judgeApi.declareConflict(String(dossier.assignment.id), conflictReason.trim());
      if (!result.ok) {
        pushToast("Could not declare conflict", result.error.message, "error");
        return;
      }
      pushToast("Conflict declared", "This project is no longer available in your review queue.", "success");
      router.push("/judge/projects");
    } catch (requestError) {
      pushToast("Could not declare conflict", requestError instanceof Error ? requestError.message : "Please try again.", "error");
    }
  };

  return <WorkspaceShell requiredRole="judge" pageTitle="Review project" breadcrumb={`Judge Workspace${selectedEvent ? ` · ${selectedEvent.name}` : ""}`}><PageTransition className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_430px]">{loading ? <Skeleton className="h-[600px] xl:col-span-2" /> : error ? <ErrorState title="Project unavailable" description={error} onRetry={() => { setLoadedSubmissionId(null); setReloadKey((value) => value + 1); }} /> : !dossier || String(dossier.submission.id) !== params.submissionId ? <Skeleton className="h-[600px] xl:col-span-2" /> : <><Card className="p-6 space-y-6"><div><p className="font-mono text-[10px] tracking-[0.14em] uppercase text-ash">{String(dossier.submission.docket_id)}</p><h1 className="font-editorial text-3xl font-semibold text-ink mt-2">{String(dossier.submission.title)}</h1><p className="text-umber mt-2">{String(dossier.submission.tagline)}</p></div><section><h2 className="font-semibold text-ink">Problem</h2><p className="mt-2 text-sm leading-relaxed text-umber">{String(dossier.submission.problem)}</p></section><section><h2 className="font-semibold text-ink">Solution</h2><p className="mt-2 text-sm leading-relaxed text-umber">{String(dossier.submission.solution)}</p></section><section><h2 className="font-semibold text-ink">Technical approach</h2><p className="mt-2 text-sm leading-relaxed text-umber">{Array.isArray(dossier.submission.tech_stack) ? dossier.submission.tech_stack.join(", ") : "Not provided"}</p></section>{dossier.files.length > 0 && <section><h2 className="font-semibold text-ink">Supporting materials</h2><div className="mt-3 space-y-2">{dossier.files.map((file, index) => <div key={file.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-stone p-3"><div className="min-w-0"><p className="text-sm font-semibold text-ink">Supporting file {index + 1}</p><p className="text-xs text-ash mt-1">{(file.category || "supporting material").replace(/_/g, " ")} · {(file.mime_type || "file").split("/")[1]?.toUpperCase() ?? "FILE"} · {file.size_bytes >= 1048576 ? (file.size_bytes / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(file.size_bytes / 1024)) + " KB"}</p></div><Button variant="secondary" size="sm" disabled={Boolean(downloadingFileId && downloadingFileId !== file.id)} loading={downloadingFileId === file.id} onClick={() => void downloadFile(file.id)}><Download className="h-4 w-4" />Download</Button></div>)}</div></section>}<Button variant="secondary" disabled={evaluationLocked} onClick={() => setConflictOpen(true)}><AlertTriangle className="h-4 w-4" />Declare a conflict</Button></Card><Card className="p-5 h-fit xl:sticky xl:top-6"><h2 className="font-editorial text-2xl font-semibold text-ink">Independent review</h2><p className="text-xs text-ash mt-1">Your scores and notes are private to you.</p><div className="mt-5 space-y-5">{dossier.rubric.map((criterion) => <div key={criterion.id} className="border-b border-stone pb-5 last:border-0"><div className="flex justify-between gap-3"><div><p className="font-semibold text-sm text-ink">{criterion.name}</p><p className="text-xs text-umber mt-1">{criterion.description}</p></div><select aria-label={`${criterion.name} score`} disabled={editsBlocked} value={scores[criterion.id] ?? ""} onChange={(e) => setScores((previous) => ({ ...previous, [criterion.id]: Number(e.target.value) }))} className="h-9 rounded-lg border border-stone bg-ivory px-2 text-sm"><option value="">—</option>{Array.from({ length: criterion.max_score }, (_, i) => i + 1).map((value) => <option key={value} value={value}>{value}/{criterion.max_score}</option>)}</select></div><Textarea label="Private reasoning" disabled={editsBlocked} value={comments[criterion.id] ?? ""} onChange={(e) => setComments((previous) => ({ ...previous, [criterion.id]: e.target.value }))} required={criterion.required_comment} className="mt-3 min-h-[76px]" /></div>)}<Textarea label="Overall summary" disabled={editsBlocked} value={summary} onChange={(e) => setSummary(e.target.value)} /><div className="flex gap-2"><Button variant="secondary" disabled={saving || editsBlocked} loading={saving} onClick={() => void save(false)}><Save className="h-4 w-4" />{evaluationLocked ? "Submitted" : dossier.judgingWindow === "closed" ? "Draft locked" : "Save draft"}</Button><Button disabled={invalid || dossier.judgingWindow !== "open" || evaluationLocked} loading={saving} onClick={() => void save(true)}><Send className="h-4 w-4" />Submit evaluation</Button></div>{evaluationLocked ? <p className="text-xs text-ash">This evaluation is submitted and locked. Request an organizer-authorized correction to make changes.</p> : dossier.judgingWindow === "closed" ? <p className="text-xs text-ash">The judging deadline has passed. Draft edits and final submissions are locked unless an organizer authorizes an extension.</p> : dossier.judgingWindow === "before" ? <p className="text-xs text-ash">The judging window has not opened. You may save a private draft now; final submission becomes available when judging begins.</p> : null}</div></Card><ConfirmDialog open={conflictOpen} onClose={() => setConflictOpen(false)} onConfirm={() => void declareConflict()} title="Declare conflict of interest" confirmLabel="Declare conflict" destructive><Textarea label="Reason" value={conflictReason} onChange={(e) => setConflictReason(e.target.value)} required hint="At least five characters. This removes the project from your queue." /></ConfirmDialog></>}</PageTransition></WorkspaceShell>;
}
