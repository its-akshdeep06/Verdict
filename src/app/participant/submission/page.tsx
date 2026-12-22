"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Lock,
  Save,
  ShieldAlert,
  Eye,
} from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import {
  Button,
  ButtonLink,
  Card,
  Input,
  ProgressBar,
  Select,
  StatusBadge,
  Textarea,
} from "@/components/ui/Primitives";
import { EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { FileUploader } from "@/components/ui/FileControls";
import { useVerdict } from "@/context/VerdictContext";
import { getMyTeam, getTeamSubmission } from "@/services/verdictService";
import { useToast } from "@/components/ui/Toast";
import {
  validateFullSubmission,
  validateSubmissionForStep,
} from "@/lib/validators";
import type { SubmissionFile } from "@/types/verdict";
import { cn } from "@/lib/formatters";

const STEPS = [
  { num: 1, title: "Basics", short: "Title & Track" },
  { num: 2, title: "Problem / Solution", short: "Core Case" },
  { num: 3, title: "Innovation", short: "Differentiator" },
  { num: 4, title: "Technical", short: "Stack & Links" },
  { num: 5, title: "Materials", short: "Files & Disclosures" },
];

export default function SubmissionWizardPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const { state, currentUser, selectedEvent, saveSubmissionDraft } = useVerdict();

  const team = selectedEvent && currentUser
    ? getMyTeam(state, selectedEvent.id, currentUser.id)
    : undefined;
  const existing = selectedEvent && team
    ? getTeamSubmission(state, selectedEvent.id, team.id)
    : undefined;

  const [step, setStep] = useState(1);
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [title, setTitle] = useState(existing?.title ?? "");
  const [tagline, setTagline] = useState(existing?.tagline ?? "");
  const [trackId, setTrackId] = useState(
    existing?.trackId ?? selectedEvent?.tracks[0]?.id ?? ""
  );
  const [problem, setProblem] = useState(existing?.problem ?? "");
  const [targetUsers, setTargetUsers] = useState(existing?.targetUsers ?? "");
  const [solution, setSolution] = useState(existing?.solution ?? "");
  const [valueProposition, setValueProposition] = useState(existing?.valueProposition ?? "");
  const [differentiator, setDifferentiator] = useState(existing?.differentiator ?? "");
  const [featuresText, setFeaturesText] = useState((existing?.features ?? []).join("\n"));
  const [techStackText, setTechStackText] = useState((existing?.techStack ?? []).join(", "));
  const [githubUrl, setGithubUrl] = useState(existing?.githubUrl ?? "");
  const [liveDemoUrl, setLiveDemoUrl] = useState(existing?.liveDemoUrl ?? "");
  const [videoUrl, setVideoUrl] = useState(existing?.videoUrl ?? "");
  const [files, setFiles] = useState<SubmissionFile[]>(existing?.files ?? []);
  const [preExistingWorkDisclosure, setPreExistingWorkDisclosure] = useState(
    existing?.preExistingWorkDisclosure ?? ""
  );
  const [aiToolsDisclosure, setAiToolsDisclosure] = useState(
    existing?.aiToolsDisclosure ?? ""
  );

  // Sync if user switches event/account
  useEffect(() => {
    setTitle(existing?.title ?? "");
    setTagline(existing?.tagline ?? "");
    setTrackId(existing?.trackId ?? selectedEvent?.tracks[0]?.id ?? "");
    setProblem(existing?.problem ?? "");
    setTargetUsers(existing?.targetUsers ?? "");
    setSolution(existing?.solution ?? "");
    setValueProposition(existing?.valueProposition ?? "");
    setDifferentiator(existing?.differentiator ?? "");
    setFeaturesText((existing?.features ?? []).join("\n"));
    setTechStackText((existing?.techStack ?? []).join(", "));
    setGithubUrl(existing?.githubUrl ?? "");
    setLiveDemoUrl(existing?.liveDemoUrl ?? "");
    setVideoUrl(existing?.videoUrl ?? "");
    setFiles(existing?.files ?? []);
    setPreExistingWorkDisclosure(existing?.preExistingWorkDisclosure ?? "");
    setAiToolsDisclosure(existing?.aiToolsDisclosure ?? "");
  }, [existing?.id, selectedEvent?.id]);

  if (!selectedEvent || !currentUser) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Project Submission" breadcrumb="Mission Scrolls">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  if (!team) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="Project Submission" breadcrumb="Mission Scrolls">
        <EmptyState
          title="Join or create a team first"
          description="Submissions belong to a registered team. Create your team or join using an invite code to open the Mission Scroll wizard."
          action={<ButtonLink href="/participant/team">Go to My Team</ButtonLink>}
        />
      </WorkspaceShell>
    );
  }

  const isLocked = existing?.status === "Submitted" || existing?.status === "Locked";

  const collectDraft = () => ({
    title,
    tagline,
    trackId: trackId || selectedEvent.tracks[0]?.id || "",
    problem,
    targetUsers,
    solution,
    valueProposition,
    differentiator,
    features: featuresText
      .split("\n")
      .map((f) => f.trim())
      .filter(Boolean),
    techStack: techStackText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
    githubUrl,
    liveDemoUrl,
    videoUrl,
    files,
    preExistingWorkDisclosure,
    aiToolsDisclosure,
  });

  if (isLocked && existing) {
    return (
      <WorkspaceShell
        requiredRole="participant"
        pageTitle="Project Submission"
        breadcrumb={`Mission Scrolls · ${team.name}`}
      >
        <Card className="p-8 sm:p-10 max-w-2xl mx-auto space-y-5">
          <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-pine bg-pine-soft border border-pine-border px-2.5 py-1">
            <Lock className="h-3 w-3" />
            Submission Locked
          </div>
          <h2 className="font-editorial text-3xl font-semibold text-ink">
            {existing.title} is locked for judging.
          </h2>
          <p className="text-sm text-umber leading-relaxed">
            Final submissions cannot be edited after locking unless an organizer
            explicitly reopens the entry with a recorded reason.
          </p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/participant/submission/status">View Receipt</ButtonLink>
            <ButtonLink href="/participant/submission/preview" variant="secondary">
              View Judge Preview
            </ButtonLink>
          </div>
        </Card>
      </WorkspaceShell>
    );
  }

  const handleSaveDraft = (silent = false) => {
    const res = saveSubmissionDraft(team.id, selectedEvent.id, collectDraft());
    if (res.ok) {
      setSavedNotice(`Saved at ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`);
      if (!silent) {
        pushToast("Draft saved", "Entered values preserved locally.", "success");
      }
    } else {
      pushToast("Could not save draft", res.error, "error");
    }
  };

  const handleContinue = () => {
    const draft = collectDraft();
    const errs = validateSubmissionForStep(draft, step);
    if (Object.keys(errs).length > 0) {
      setStepErrors(errs);
      pushToast("Check required fields", "Please fix highlighted fields to continue.", "error");
      return;
    }
    setStepErrors({});
    handleSaveDraft(true);
    if (step < 5) {
      setStep((s) => s + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      const full = validateFullSubmission(draft);
      if (!full.isValid) {
        const firstStep = Number(Object.keys(full.errorsByStep)[0]);
        setStep(firstStep);
        setStepErrors(full.errorsByStep[firstStep]);
        pushToast(
          "Incomplete submission",
          `Please complete Step ${firstStep} before previewing.`,
          "error"
        );
        return;
      }
      router.push("/participant/submission/preview");
    }
  };

  const completedSteps = STEPS.filter(
    (s) => Object.keys(validateSubmissionForStep(collectDraft(), s.num)).length === 0
  ).length;

  return (
    <WorkspaceShell
      requiredRole="participant"
      pageTitle="Project Submission"
      breadcrumb={`Mission Scrolls · ${team.name}`}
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

        {/* Header Meta & Progress */}
        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <StatusBadge status={existing?.status ?? "Draft"} />
              <span className="font-mono text-[11px] text-ash">
                {existing?.docketId ?? "New Draft"} · Team: {team.name}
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

        {/* Persistent 5-Step Stepper */}
        <nav aria-label="Submission steps" className="grid grid-cols-5 border border-stone bg-ivory rounded-lg divide-x divide-stone overflow-x-auto">
          {STEPS.map((s) => {
            const active = s.num === step;
            const complete =
              Object.keys(validateSubmissionForStep(collectDraft(), s.num)).length === 0;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => {
                  handleSaveDraft(true);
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

        {/* Active Step Form Panel */}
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
                {selectedEvent.tracks.map((t) => (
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
                  acceptedTypes={selectedEvent.rules.acceptedFileTypes}
                  maxSizeMb={selectedEvent.rules.maxUploadSizeMb}
                  onAddFile={(file) => setFiles((prev) => [...prev, file])}
                  onRemoveFile={(id) => setFiles((prev) => prev.filter((f) => f.id !== id))}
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

          {/* Persistent Footer Action Bar */}
          <div className="pt-6 border-t border-stone flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {step > 1 && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    handleSaveDraft(true);
                    setStepErrors({});
                    setStep((s) => s - 1);
                  }}
                >
                  <ArrowLeft className="h-4 w-4" />
                  Previous
                </Button>
              )}
              <Button variant="secondary" onClick={() => handleSaveDraft(false)}>
                <Save className="h-3.5 w-3.5" />
                Save Draft
              </Button>
            </div>

            <div className="flex items-center gap-2">
              {step === 5 ? (
                <Button onClick={handleContinue}>
                  <Eye className="h-4 w-4" />
                  Validate &amp; Preview
                </Button>
              ) : (
                <Button onClick={handleContinue}>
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
