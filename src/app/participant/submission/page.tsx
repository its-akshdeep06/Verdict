"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Lock, Save, ShieldAlert, Eye } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Button, ButtonLink, Card, Input, ProgressBar, Select, StatusBadge, Textarea } from "@/components/ui/Primitives";
import { EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { FileUploader } from "@/components/ui/FileControls";
import type { ManagedSubmissionFile } from "@/components/ui/FileControls";
import { useVerdict, type EventSummary } from "@/context/VerdictContext";
import { eventsApi, submissionsApi } from "@/services/verdictService";
import type { SubmissionApiFile, SubmissionView } from "@/lib/submissionMapping";
import { mapSubmissionRecord } from "@/lib/submissionMapping";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";
import { validateFullSubmission, validateSubmissionForStep } from "@/lib/validators";
import { cn } from "@/lib/formatters";

const STEPS = [
  { num: 1, title: "Basics", short: "Title & Track" },
  { num: 2, title: "Problem / Solution", short: "Core Case" },
  { num: 3, title: "Innovation", short: "Differentiator" },
  { num: 4, title: "Technical", short: "Stack & Links" },
  { num: 5, title: "Materials", short: "Files & Disclosures" },
];

type EventDetailsData = Extract<Awaited<ReturnType<typeof eventsApi.getBySlug>>, { ok: true }>["data"];

export default function SubmissionWizardPage() {
  const { hydrated, currentUser, selectedEvent } = useVerdict();
  const eventId = selectedEvent?.id;
  const eventSlug = selectedEvent?.slug;
  const [submissionData, setSubmissionData] = useState<{
    isLeader: boolean;
    teamId: string;
    teamName: string;
    submission: SubmissionView | null;
  } | null>(null);
  const [eventData, setEventData] = useState<EventDetailsData | null>(null);
  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const loading = Boolean(eventId && loadedEventId !== eventId);

  useEffect(() => {
    if (!eventId || !eventSlug || !currentUser) return;
    let active = true;
    Promise.all([submissionsApi.getMine(eventSlug), eventsApi.getBySlug(eventSlug)])
      .then(([submissionResult, eventResult]) => {
        if (!active) return;
        if (!submissionResult.ok) {
          setSubmissionData(null);
          setEventData(null);
          setLoadError(submissionResult.error.message);
          setLoadedEventId(eventId);
          return;
        }
        if (!eventResult.ok) {
          setSubmissionData(null);
          setEventData(null);
          setLoadError(eventResult.error.message);
          setLoadedEventId(eventId);
          return;
        }
        const record = mapSubmissionRecord(
          submissionResult.data.submission,
          submissionResult.data.files as SubmissionApiFile[],
          submissionResult.data.receipt
        );
        setSubmissionData({
          isLeader: submissionResult.data.isLeader,
          teamId: submissionResult.data.teamId ?? "",
          teamName: submissionResult.data.teamName ?? "Your team",
          submission: record,
        });
        setEventData(eventResult.data);
        setLoadError(null);
        setLoadedEventId(eventId);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setSubmissionData(null);
        setEventData(null);
        setLoadError(error instanceof Error ? error.message : "Unable to load submission data.");
        setLoadedEventId(eventId);
      });
    return () => { active = false; };
  }, [eventId, eventSlug, currentUser, reloadKey]);

  if (!hydrated) {
    return <WorkspaceShell requiredRole="participant" pageTitle="Project Submission" breadcrumb="Participant Workspace"><div className="py-16 text-center text-sm text-ash">Loading Participant Workspace…</div></WorkspaceShell>;
  }
  if (!selectedEvent || !currentUser) {
    return <WorkspaceShell requiredRole="participant" pageTitle="Project Submission" breadcrumb="Participant Workspace"><NoEventSelected /></WorkspaceShell>;
  }
  if (loading) {
    return <WorkspaceShell requiredRole="participant" pageTitle="Project Submission" breadcrumb={"Participant Workspace · " + selectedEvent.name}><div className="py-16 text-center text-sm text-ash">Loading your saved project…</div></WorkspaceShell>;
  }
  if (!submissionData || !eventData) {
    return <WorkspaceShell requiredRole="participant" pageTitle="Project Submission" breadcrumb={"Participant Workspace · " + selectedEvent.name}><EmptyState title="Submission data unavailable" description={loadError ?? "Unable to load your team's submission."} action={<Button variant="secondary" onClick={() => { setLoadedEventId(null); setReloadKey((value) => value + 1); }}>Retry</Button>} /></WorkspaceShell>;
  }
  if (!submissionData.teamId) {
    return <WorkspaceShell requiredRole="participant" pageTitle="Project Submission" breadcrumb="Participant Workspace"><EmptyState title="Join or create a team first" description="Submissions belong to a registered team. Create your team or join with an invite code to open the project submission form." action={<ButtonLink href="/participant/team">Go to My Team</ButtonLink>} /></WorkspaceShell>;
  }
  if (!submissionData.isLeader) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Project Submission" breadcrumb={"Participant Workspace · " + submissionData.teamName}>
        <Card className="max-w-2xl mx-auto p-8 sm:p-10 space-y-5">
          <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-ink bg-paper-soft border border-stone px-2.5 py-1"><Lock className="h-3 w-3" /> Team leader editing</div>
          <h2 className="font-editorial text-3xl font-semibold text-ink">{submissionData.submission?.title || "The team submission"}</h2>
          <p className="text-sm text-umber leading-relaxed">Only the team leader for {submissionData.teamName} can edit, save, upload materials, or submit the project. All team members can review the saved judge-facing preview and receipt.</p>
          <div className="flex flex-wrap gap-3"><ButtonLink href="/participant/submission/preview" variant="secondary">View Judge Preview</ButtonLink><ButtonLink href="/participant/submission/status">View Submission Status</ButtonLink></div>
        </Card>
      </WorkspaceShell>
    );
  }

  return (
    <SubmissionWizardForm
      key={selectedEvent.id + ":" + submissionData.teamId + ":" + (submissionData.submission?.id ?? "new")}
      selectedEvent={selectedEvent}
      eventData={eventData}
      teamName={submissionData.teamName}
      initialSubmission={submissionData.submission}
    />
  );
}

function SubmissionWizardForm({
  selectedEvent,
  eventData,
  teamName,
  initialSubmission,
}: {
  selectedEvent: EventSummary;
  eventData: EventDetailsData;
  teamName: string;
  initialSubmission: SubmissionView | null;
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [existing, setExisting] = useState<SubmissionView | null>(initialSubmission);
  const [files, setFiles] = useState<ManagedSubmissionFile[]>(initialSubmission?.managedFiles ?? []);
  const [step, setStep] = useState(1);
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [title, setTitle] = useState(initialSubmission?.title ?? "");
  const [tagline, setTagline] = useState(initialSubmission?.tagline ?? "");
  const [trackId, setTrackId] = useState(initialSubmission?.trackId ?? eventData.tracks[0]?.id ?? "");
  const [problem, setProblem] = useState(initialSubmission?.problem ?? "");
  const [targetUsers, setTargetUsers] = useState(initialSubmission?.targetUsers ?? "");
  const [solution, setSolution] = useState(initialSubmission?.solution ?? "");
  const [valueProposition, setValueProposition] = useState(initialSubmission?.valueProposition ?? "");
  const [differentiator, setDifferentiator] = useState(initialSubmission?.differentiator ?? "");
  const [featuresText, setFeaturesText] = useState((initialSubmission?.features ?? []).join("\n"));
  const [techStackText, setTechStackText] = useState((initialSubmission?.techStack ?? []).join(", "));
  const [githubUrl, setGithubUrl] = useState(initialSubmission?.githubUrl ?? "");
  const [liveDemoUrl, setLiveDemoUrl] = useState(initialSubmission?.liveDemoUrl ?? "");
  const [videoUrl, setVideoUrl] = useState(initialSubmission?.videoUrl ?? "");
  const [preExistingWorkDisclosure, setPreExistingWorkDisclosure] = useState(initialSubmission?.preExistingWorkDisclosure ?? "");
  const [aiToolsDisclosure, setAiToolsDisclosure] = useState(initialSubmission?.aiToolsDisclosure ?? "");

  const isLocked = existing?.status === "Submitted" || existing?.status === "Locked";
  const collectDraft = () => ({
    title,
    tagline,
    trackId: trackId || eventData.tracks[0]?.id || "",
    problem,
    targetUsers,
    solution,
    valueProposition,
    differentiator,
    features: featuresText.split("\n").map((item) => item.trim()).filter(Boolean),
    techStack: techStackText.split(",").map((item) => item.trim()).filter(Boolean),
    githubUrl,
    liveDemoUrl,
    videoUrl,
    preExistingWorkDisclosure,
    aiToolsDisclosure,
  });

  const refreshSubmission = async () => {
    const result = await submissionsApi.getMine(selectedEvent.slug);
    if (!result.ok) throw new Error(result.error.message);
    const mapped = mapSubmissionRecord(
      result.data.submission,
      result.data.files as SubmissionApiFile[],
      result.data.receipt
    );
    setExisting(mapped);
    setFiles(mapped?.managedFiles ?? []);
    return mapped;
  };

  const persistDraft = async (silent = false): Promise<SubmissionView | null> => {
    if (isLocked) return null;
    setSaving(true);
    const result = await submissionsApi.saveDraft(selectedEvent.slug, collectDraft());
    setSaving(false);
    if (!result.ok) {
      if (!silent) pushToast("Could not save draft", result.error.message, "error");
      return null;
    }
    const mapped = mapSubmissionRecord(result.data.submission, [], existing?.receipt ?? null);
    if (mapped) {
      mapped.managedFiles = files;
      setExisting(mapped);
    }
    setSavedNotice("Draft saved to VERDICT");
    if (!silent) pushToast("Draft saved", "Your team's changes are stored securely.", "success");
    return mapped;
  };

  const handleSaveDraft = async (silent = false): Promise<boolean> => {
    return Boolean(await persistDraft(silent));
  };

  const handleUploadFile = async (file: File, category: "presentation" | "screenshot" | "diagram" | "other") => {
    setUploading(true);
    try {
      let current = existing;
      if (!current?.id) current = await persistDraft(true);
      if (!current?.id) throw new Error("Save the submission draft before uploading files.");

      const requested = await submissionsApi.requestUploadUrl(current.id, {
        filename: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        category,
      });
      if (!requested.ok) throw new Error(requested.error.message);

      const supabase = createSupabaseBrowserClient();
      const uploaded = await supabase.storage
        .from("submission-files")
        .uploadToSignedUrl(requested.data.path, requested.data.token, file, {
          contentType: file.type,
          upsert: false,
        });

      if (uploaded.error) {
        await submissionsApi.deleteFile(current.id, requested.data.file.id);
        throw new Error(uploaded.error.message);
      }

      const confirmed = await submissionsApi.confirmUpload(current.id, requested.data.file.id);
      if (!confirmed.ok) {
        await submissionsApi.deleteFile(current.id, requested.data.file.id);
        throw new Error(confirmed.error.message);
      }
      await refreshSubmission();
      pushToast("File uploaded", "The supporting material is stored in private event storage.", "success");
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveFile = async (fileId: string) => {
    if (!existing?.id) return;
    const result = await submissionsApi.deleteFile(existing.id, fileId);
    if (!result.ok) {
      pushToast("Unable to remove file", result.error.message, "error");
      return;
    }
    await refreshSubmission();
    pushToast("File removed", "The supporting material was deleted from the draft.", "success");
  };

  const handleDownloadFile = async (fileId: string) => {
    if (!existing?.id) return;
    const result = await submissionsApi.getDownloadUrl(existing.id, fileId);
    if (!result.ok) {
      pushToast("Unable to download file", result.error.message, "error");
      return;
    }
    window.location.assign(result.data.downloadUrl);
  };

  const handleContinue = async () => {
    const draft = collectDraft();
    const errs = validateSubmissionForStep(draft, step);
    if (Object.keys(errs).length > 0) {
      setStepErrors(errs);
      pushToast("Check required fields", "Please fix highlighted fields to continue.", "error");
      return;
    }
    setStepErrors({});
    const saved = await persistDraft(true);
    if (!saved) {
      pushToast("Draft not saved", "Fix the save error before continuing.", "error");
      return;
    }
    if (step < 5) {
      setStep((current) => current + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const full = validateFullSubmission(draft);
    if (!full.isValid) {
      const firstStep = Number(Object.keys(full.errorsByStep)[0]);
      setStep(firstStep);
      setStepErrors(full.errorsByStep[firstStep]);
      pushToast("Incomplete submission", "Please complete Step " + firstStep + " before previewing.", "error");
      return;
    }
    router.push("/participant/submission/preview");
  };

  if (isLocked && existing) {
    return (
      <WorkspaceShell
        requiredRole="participant"
        pageTitle="Project Submission"
        breadcrumb={"Participant Workspace · " + teamName}
      >
        <Card className="p-8 sm:p-10 max-w-2xl mx-auto space-y-5">
          <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-pine bg-pine-soft border border-pine-border px-2.5 py-1">
            <Lock className="h-3 w-3" />
            Submission Locked
          </div>
          <h2 className="font-editorial text-3xl font-semibold text-ink">{existing.title} is locked for judging.</h2>
          <p className="text-sm text-umber leading-relaxed">
            Final submissions cannot be edited after locking unless an organizer explicitly reopens the entry with a recorded reason.
          </p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/participant/submission/status">View Receipt</ButtonLink>
            <ButtonLink href="/participant/submission/preview" variant="secondary">View Judge Preview</ButtonLink>
          </div>
        </Card>
      </WorkspaceShell>
    );
  }

  const submissionOpensAt = eventData.schedule?.submission_opens_at ?? null;
  const submissionClosesAt = eventData.schedule?.submission_closes_at ?? null;
  const hasSubmissionWindow = Boolean(submissionOpensAt && submissionClosesAt);
  const reopenedDeadline = existing?.status === "Reopened" ? existing.reopenedDeadline : null;
  const submissionWindowState = reopenedDeadline
    ? (eventData.schedule?.server_now && new Date(eventData.schedule.server_now).getTime() <= new Date(reopenedDeadline).getTime() ? "open" : "closed")
    : eventData.schedule?.submission_window_state ?? "before";

  if (submissionWindowState !== "open") {
    const formatScheduleDate = (value: string) =>
      new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: eventData.event.iana_timezone,
      }).format(new Date(value));

    return (
      <WorkspaceShell
        requiredRole="participant"
        pageTitle="Project Submission"
        breadcrumb={"Participant Workspace · " + teamName}
      >
        <Card className="max-w-2xl mx-auto p-8 sm:p-10 space-y-5">
          <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-umber bg-paper-soft border border-stone px-2.5 py-1">
            <Lock className="h-3 w-3" />
            Submission {submissionWindowState === "before" ? "Not Yet Open" : "Closed"}
          </div>
          <h2 className="font-editorial text-3xl font-semibold text-ink">
            {hasSubmissionWindow
              ? submissionWindowState === "before" ? "Your submission window opens soon." : "The submission window has closed."
              : "The submission window is not configured yet."}
          </h2>
          <p className="text-sm text-umber leading-relaxed">
            {hasSubmissionWindow && submissionWindowState === "before"
              ? `You can create and save your project draft from ${formatScheduleDate(submissionOpensAt!)} until ${formatScheduleDate(submissionClosesAt!)}.`
              : hasSubmissionWindow
                ? `The submission deadline was ${formatScheduleDate(submissionClosesAt!)}. Contact the event organizer if you need an authorized extension.`
                : "The event organizer has not published the submission window. Check the event schedule for updates."}
          </p>
          <ButtonLink href={`/events/${selectedEvent.slug}`} variant="secondary">View Event Schedule</ButtonLink>
        </Card>
      </WorkspaceShell>
    );
  }

  const completedSteps = STEPS.filter(
    (item) => Object.keys(validateSubmissionForStep(collectDraft(), item.num)).length === 0
  ).length;
  return (
    <WorkspaceShell
      requiredRole="participant"
      pageTitle="Project Submission"
      breadcrumb={"Participant Workspace · " + teamName}
    >
      <PageTransition className="space-y-6 max-w-4xl mx-auto">
        {existing?.status === "Reopened" && (
          <div className="border border-vermilion-border bg-vermilion-soft/70 px-5 py-4 rounded-lg flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-vermilion shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <p className="font-semibold text-ink">
                Submission Reopened by Organizer
              </p>
              <p className="text-umber">
                Reason: {existing.reopenedReason}. New permitted deadline:{" "}
                <strong className="font-mono">{existing.reopenedDeadline}</strong>.
              </p>
            </div>
          </div>
        )}

        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <StatusBadge status={existing?.status ?? "Draft"} />
              <span className="font-mono text-[11px] text-ash">
                {existing?.docketId ?? "New Draft"} · Team: {teamName}
              </span>
            </div>
            {savedNotice && (
              <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-pine">
                {savedNotice}
              </span>
            )}
          </div>
          <ProgressBar
            value={completedSteps}
            max={5}
            tone="pine"
            label={`Completion: ${completedSteps} of 5 sections ready`}
            showPercent
          />
        </Card>

        <nav aria-label="Submission steps" className="grid grid-cols-5 border border-stone bg-ivory rounded-lg divide-x divide-stone overflow-x-auto">
          {STEPS.map((s) => {
            const active = s.num === step;
            const complete =
              Object.keys(validateSubmissionForStep(collectDraft(), s.num)).length === 0;
            return (
              <button
                key={s.num}
                type="button"
                onClick={async () => {
                  const saved = await handleSaveDraft(false);
                  if (!saved) return;
                  setStepErrors({});
                  setStep(s.num);
                }}
                className={cn(
                  "px-3 py-3.5 text-left transition-colors cursor-pointer relative min-w-[110px]",
                  active ? "bg-paper" : "hover:bg-paper-soft"
                )}
              >
                {active && (
                  <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-vermilion" />
                )}
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-[10px] font-semibold text-ash">
                    0{s.num}
                  </span>
                  {complete && <Check className="h-3.5 w-3.5 text-pine" />}
                </div>
                <p className={cn("text-xs font-semibold leading-tight", active ? "text-ink" : "text-umber")}>
                  {s.title}
                </p>
                <p className="text-[10px] text-ash mt-0.5 hidden sm:block">{s.short}</p>
              </button>
            );
          })}
        </nav>

        <Card className="p-6 sm:p-8 space-y-6">
          <div className="border-b border-stone pb-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-vermilion font-semibold">
              Step {step} of 5
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-ink mt-1">
              {STEPS[step - 1].title}
            </h2>
          </div>

          {step === 1 && (
            <div className="space-y-5">
              <Input
                label="Project Title"
                placeholder="e.g. Floodgate Dispatch"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                error={stepErrors.title}
                required
              />
              <Input
                label="One-Line Tagline"
                placeholder="Summarize what your project does in one sharp sentence"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                error={stepErrors.tagline}
                required
              />
              <Select
                label="Competition Track"
                value={trackId}
                onChange={(e) => setTrackId(e.target.value)}
                error={stepErrors.trackId}
                required
              >
                {eventData.tracks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} — {t.description}
                  </option>
                ))}
              </Select>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <Textarea
                label="Problem Statement"
                placeholder="What concrete problem are you solving and what evidence shows it matters?"
                value={problem}
                onChange={(e) => setProblem(e.target.value)}
                error={stepErrors.problem}
                required
              />
              <Input
                label="Target Users"
                placeholder="Who directly experiences this problem?"
                value={targetUsers}
                onChange={(e) => setTargetUsers(e.target.value)}
                error={stepErrors.targetUsers}
                required
              />
              <Textarea
                label="Proposed Solution"
                placeholder="Explain how your project addresses the problem end-to-end."
                value={solution}
                onChange={(e) => setSolution(e.target.value)}
                error={stepErrors.solution}
                required
              />
              <Textarea
                label="Value & Why It Matters"
                placeholder="What measurable or practical outcome improves for the target user?"
                value={valueProposition}
                onChange={(e) => setValueProposition(e.target.value)}
                error={stepErrors.valueProposition}
                className="min-h-[84px]"
                required
              />
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <Textarea
                label="What Makes It Different"
                placeholder="Contrast your approach with existing tools or common alternatives."
                value={differentiator}
                onChange={(e) => setDifferentiator(e.target.value)}
                error={stepErrors.differentiator}
                required
              />
              <Textarea
                label="Key Features (one per line)"
                placeholder={"Real-time culvert priority queue\nOffline-first field crew manifest\nCSV export for city work orders"}
                value={featuresText}
                onChange={(e) => setFeaturesText(e.target.value)}
                error={stepErrors.features}
                hint="Enter each distinct feature on its own line."
                required
              />
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <Input
                label="Technology Stack"
                placeholder="Next.js, TypeScript, PostgreSQL, PostGIS"
                value={techStackText}
                onChange={(e) => setTechStackText(e.target.value)}
                error={stepErrors.techStack}
                hint="Separate technologies with commas."
                required
              />
              <Input
                label="GitHub / Repository URL"
                type="url"
                placeholder="https://github.com/your-team/your-project"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                error={stepErrors.githubUrl}
                hint="Formatting is validated locally; a valid URL format does not verify that the link is reachable or working."
                required
              />
              <Input
                label="Live Demo URL (Optional)"
                type="url"
                placeholder="https://demo.yourdomain.org"
                value={liveDemoUrl}
                onChange={(e) => setLiveDemoUrl(e.target.value)}
                error={stepErrors.liveDemoUrl}
              />
              <Input
                label="Demo Video URL (Optional)"
                type="url"
                placeholder="https://vimeo.com/..."
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                error={stepErrors.videoUrl}
              />
              <p className="text-xs text-vermilion bg-vermilion-soft/60 border border-vermilion-border px-3.5 py-2.5 rounded-lg">
                Security reminder: never paste passwords, API keys, private tokens, or admin
                credentials into any public submission field.
              </p>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-6">
              <div className="space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-umber">
                  Supporting Files (Presentation, Diagrams, Screenshots)
                </label>
                <FileUploader
                  files={files}
                  acceptedMimeTypes={eventData.rules?.accepted_mime_types ?? ["application/pdf", "image/png", "image/jpeg", "image/webp"]}
                  maxSizeMb={eventData.rules?.max_upload_size_mb ?? 15}
                  disabled={isLocked}
                  uploading={uploading}
                  onUploadFile={handleUploadFile}
                  onRemoveFile={handleRemoveFile}
                  onDownloadFile={handleDownloadFile}
                />
              </div>

              <Textarea
                label="Pre-Existing Work Disclosure"
                placeholder="List any prior codebases, open datasets, or templates used. Write 'None' if built entirely during the event."
                value={preExistingWorkDisclosure}
                onChange={(e) => setPreExistingWorkDisclosure(e.target.value)}
                error={stepErrors.preExistingWorkDisclosure}
                className="min-h-[84px]"
                required
              />

              <Textarea
                label="AI Tools Disclosure"
                placeholder="Disclose any AI tools used during design, coding, or documentation. Write 'None' if unused."
                value={aiToolsDisclosure}
                onChange={(e) => setAiToolsDisclosure(e.target.value)}
                error={stepErrors.aiToolsDisclosure}
                className="min-h-[84px]"
                required
              />
            </div>
          )}

          <div className="pt-6 border-t border-stone flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {step > 1 && (
                <Button
                  variant="ghost"
                  onClick={async () => {
                    const saved = await handleSaveDraft(false);
                    if (!saved) return;
                    setStepErrors({});
                    setStep((s) => s - 1);
                  }}
                >
                  <ArrowLeft className="h-4 w-4" />
                  Previous
                </Button>
              )}
              <Button variant="secondary" loading={saving} disabled={isLocked || saving || uploading} onClick={() => void handleSaveDraft(false)}>
                <Save className="h-3.5 w-3.5" />
                Save Draft
              </Button>
            </div>

            <div className="flex items-center gap-2">
              {step === 5 ? (
                <Button onClick={() => void handleContinue()} loading={saving} disabled={saving || uploading || isLocked}>
                  <Eye className="h-4 w-4" />
                  Validate &amp; Preview
                </Button>
              ) : (
                <Button onClick={() => void handleContinue()} loading={saving} disabled={saving || uploading || isLocked}>
                  Continue to Step {step + 1}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </Card>
      </PageTransition>
    </WorkspaceShell>
  );
}
