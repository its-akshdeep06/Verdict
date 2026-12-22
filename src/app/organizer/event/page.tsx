"use client";

import React, { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import {
  Button,
  ButtonLink,
  Card,
  Input,
  Select,
  StatusBadge,
  Textarea,
} from "@/components/ui/Primitives";
import { ConfirmDialog } from "@/components/ui/Overlays";
import { NoEventSelected } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { useToast } from "@/components/ui/Toast";
import type { Track } from "@/types/verdict";
import { cn } from "@/lib/formatters";

type SetupTab =
  | "general"
  | "schedule"
  | "tracks"
  | "teamRules"
  | "submission"
  | "judging"
  | "publication";

const TABS: { id: SetupTab; label: string }[] = [
  { id: "general", label: "General" },
  { id: "schedule", label: "Schedule" },
  { id: "tracks", label: "Tracks" },
  { id: "teamRules", label: "Team Rules" },
  { id: "submission", label: "Submission Settings" },
  { id: "judging", label: "Judging Settings" },
  { id: "publication", label: "Publication" },
];

export default function OrganizerEventSetupPage() {
  const { pushToast } = useToast();
  const { selectedEvent, updateEvent } = useVerdict();

  const [tab, setTab] = useState<SetupTab>("general");
  const [dirty, setDirty] = useState(false);
  const [pendingTab, setPendingTab] = useState<SetupTab | null>(null);

  // Local editable slices
  const [name, setName] = useState(selectedEvent?.name ?? "");
  const [tagline, setTagline] = useState(selectedEvent?.tagline ?? "");
  const [description, setDescription] = useState(selectedEvent?.description ?? "");
  const [contactEmail, setContactEmail] = useState(selectedEvent?.contactEmail ?? "");
  const [location, setLocation] = useState(selectedEvent?.location ?? "");

  const [timezone, setTimezone] = useState(selectedEvent?.timezone ?? "UTC");
  const [registrationCloses, setRegistrationCloses] = useState(
    selectedEvent?.dates.registrationCloses.slice(0, 16) ?? ""
  );
  const [submissionDeadline, setSubmissionDeadline] = useState(
    selectedEvent?.dates.submissionDeadline.slice(0, 16) ?? ""
  );
  const [judgingDeadline, setJudgingDeadline] = useState(
    selectedEvent?.dates.judgingDeadline.slice(0, 16) ?? ""
  );

  const [tracks, setTracks] = useState<Track[]>(selectedEvent?.tracks ?? []);
  const [newTrackName, setNewTrackName] = useState("");
  const [newTrackDesc, setNewTrackDesc] = useState("");

  const [soloAllowed, setSoloAllowed] = useState(selectedEvent?.rules.soloAllowed ?? true);
  const [minTeamSize, setMinTeamSize] = useState(selectedEvent?.rules.minTeamSize ?? 1);
  const [maxTeamSize, setMaxTeamSize] = useState(selectedEvent?.rules.maxTeamSize ?? 4);

  const [maxUploadSizeMb, setMaxUploadSizeMb] = useState(
    selectedEvent?.rules.maxUploadSizeMb ?? 15
  );
  const [acceptedTypes, setAcceptedTypes] = useState(
    (selectedEvent?.rules.acceptedFileTypes ?? []).join(", ")
  );
  const [latePolicy, setLatePolicy] = useState(selectedEvent?.rules.latePolicy ?? "");

  const [judgesRequired, setJudgesRequired] = useState(
    selectedEvent?.rules.judgesRequiredPerProject ?? 3
  );
  const [scoreScaleMax, setScoreScaleMax] = useState(
    selectedEvent?.rules.scoreScaleMax ?? 10
  );
  const [revealEnabled, setRevealEnabled] = useState(
    selectedEvent?.rules.revealEnabled ?? false
  );

  const [publicShowAverages, setPublicShowAverages] = useState(
    selectedEvent?.rules.publicShowCriterionAverages ?? true
  );
  const [publicShowFeedback, setPublicShowFeedback] = useState(
    selectedEvent?.rules.publicShowApprovedFeedback ?? true
  );
  const [publicShowLinks, setPublicShowLinks] = useState(
    selectedEvent?.rules.publicShowLinks ?? true
  );

  useEffect(() => {
    if (!selectedEvent) return;
    setName(selectedEvent.name);
    setTagline(selectedEvent.tagline);
    setDescription(selectedEvent.description);
    setContactEmail(selectedEvent.contactEmail);
    setLocation(selectedEvent.location);
    setTimezone(selectedEvent.timezone);
    setRegistrationCloses(selectedEvent.dates.registrationCloses.slice(0, 16));
    setSubmissionDeadline(selectedEvent.dates.submissionDeadline.slice(0, 16));
    setJudgingDeadline(selectedEvent.dates.judgingDeadline.slice(0, 16));
    setTracks(selectedEvent.tracks);
    setSoloAllowed(selectedEvent.rules.soloAllowed);
    setMinTeamSize(selectedEvent.rules.minTeamSize);
    setMaxTeamSize(selectedEvent.rules.maxTeamSize);
    setMaxUploadSizeMb(selectedEvent.rules.maxUploadSizeMb);
    setAcceptedTypes(selectedEvent.rules.acceptedFileTypes.join(", "));
    setLatePolicy(selectedEvent.rules.latePolicy);
    setJudgesRequired(selectedEvent.rules.judgesRequiredPerProject);
    setScoreScaleMax(selectedEvent.rules.scoreScaleMax);
    setRevealEnabled(selectedEvent.rules.revealEnabled);
    setPublicShowAverages(selectedEvent.rules.publicShowCriterionAverages);
    setPublicShowFeedback(selectedEvent.rules.publicShowApprovedFeedback);
    setPublicShowLinks(selectedEvent.rules.publicShowLinks);
    setDirty(false);
  }, [selectedEvent?.id]);

  // Browser navigation warning when unsaved changes exist
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  if (!selectedEvent) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Event Setup" breadcrumb="Command Hall">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  const switchTab = (next: SetupTab) => {
    if (next === tab) return;
    if (dirty) {
      setPendingTab(next);
      return;
    }
    setTab(next);
  };

  const handleSave = () => {
    if (tab === "general") {
      updateEvent(
        selectedEvent.id,
        { name, tagline, description, contactEmail, location },
        "Updated general event details."
      );
    } else if (tab === "schedule") {
      updateEvent(
        selectedEvent.id,
        {
          timezone,
          dates: {
            ...selectedEvent.dates,
            registrationCloses: registrationCloses ? `${registrationCloses}:00Z` : selectedEvent.dates.registrationCloses,
            submissionDeadline: submissionDeadline ? `${submissionDeadline}:00Z` : selectedEvent.dates.submissionDeadline,
            judgingDeadline: judgingDeadline ? `${judgingDeadline}:00Z` : selectedEvent.dates.judgingDeadline,
          },
        },
        `Updated event cutoffs & timezone (${timezone}).`
      );
    } else if (tab === "tracks") {
      updateEvent(selectedEvent.id, { tracks }, `Updated competition tracks (${tracks.length}).`);
    } else if (tab === "teamRules") {
      updateEvent(
        selectedEvent.id,
        { rules: { ...selectedEvent.rules, soloAllowed, minTeamSize, maxTeamSize } },
        `Updated team limits (${minTeamSize}–${maxTeamSize}).`
      );
    } else if (tab === "submission") {
      updateEvent(
        selectedEvent.id,
        {
          rules: {
            ...selectedEvent.rules,
            maxUploadSizeMb,
            acceptedFileTypes: acceptedTypes
              .split(",")
              .map((s) => s.trim().toUpperCase())
              .filter(Boolean),
            latePolicy,
          },
        },
        "Updated submission settings and late policy."
      );
    } else if (tab === "judging") {
      updateEvent(
        selectedEvent.id,
        {
          rules: {
            ...selectedEvent.rules,
            judgesRequiredPerProject: judgesRequired,
            scoreScaleMax,
            revealEnabled,
          },
        },
        `Updated judging settings (reveal ${revealEnabled ? "enabled" : "sealed"}).`
      );
    } else if (tab === "publication") {
      updateEvent(
        selectedEvent.id,
        {
          rules: {
            ...selectedEvent.rules,
            publicShowCriterionAverages: publicShowAverages,
            publicShowApprovedFeedback: publicShowFeedback,
            publicShowLinks,
          },
        },
        "Updated public leaderboard visibility options."
      );
    }
    setDirty(false);
    pushToast("Settings saved", "Updates propagated across event pages.", "success");
  };

  return (
    <WorkspaceShell
      requiredRole="organizer"
      pageTitle="Event Setup"
      breadcrumb={`Command Hall · ${selectedEvent.name}`}
    >
      <PageTransition className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-umber">
            Changes saved here immediately drive Public Event Details, Participant
            countdowns, Judge scoring rules, and Leaderboard visibility.
          </p>
          <StatusBadge status={dirty ? "Unsaved changes" : "All changes saved"} />
        </div>

        {/* 7 Tabs */}
        <div
          role="tablist"
          aria-label="Event configuration sections"
          className="flex overflow-x-auto border-b border-stone gap-1"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => switchTab(t.id)}
              className={cn(
                "px-4 py-3 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer",
                tab === t.id
                  ? "border-vermilion text-ink"
                  : "border-transparent text-ash hover:text-ink"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <Card className="p-6 sm:p-8 max-w-4xl space-y-6">
          {tab === "general" && (
            <div className="space-y-5">
              <Input
                label="Event Title"
                value={name}
                onChange={(e) => { setName(e.target.value); setDirty(true); }}
              />
              <Input
                label="Short Tagline"
                value={tagline}
                onChange={(e) => { setTagline(e.target.value); setDirty(true); }}
              />
              <Textarea
                label="Full Description"
                value={description}
                onChange={(e) => { setDescription(e.target.value); setDirty(true); }}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Location"
                  value={location}
                  onChange={(e) => { setLocation(e.target.value); setDirty(true); }}
                />
                <Input
                  label="Contact Email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => { setContactEmail(e.target.value); setDirty(true); }}
                />
              </div>
            </div>
          )}

          {tab === "schedule" && (
            <div className="space-y-5">
              <Select
                label="Authoritative Time Zone"
                value={timezone}
                onChange={(e) => { setTimezone(e.target.value); setDirty(true); }}
              >
                <option value="UTC">UTC</option>
                <option value="CST">CST (Central Standard)</option>
                <option value="EST">EST (Eastern Standard)</option>
                <option value="PST">PST (Pacific Standard)</option>
                <option value="IST">IST (India Standard)</option>
              </Select>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="Registration Cutoff"
                  type="datetime-local"
                  value={registrationCloses}
                  onChange={(e) => { setRegistrationCloses(e.target.value); setDirty(true); }}
                />
                <Input
                  label="Submission Deadline"
                  type="datetime-local"
                  value={submissionDeadline}
                  onChange={(e) => { setSubmissionDeadline(e.target.value); setDirty(true); }}
                />
                <Input
                  label="Judging Deadline"
                  type="datetime-local"
                  value={judgingDeadline}
                  onChange={(e) => { setJudgingDeadline(e.target.value); setDirty(true); }}
                />
              </div>
            </div>
          )}

          {tab === "tracks" && (
            <div className="space-y-5">
              <div className="divide-y divide-stone border border-stone bg-paper-soft rounded-lg">
                {tracks.map((trk) => (
                  <div key={trk.id} className="p-4 flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-ink">{trk.name}</p>
                      <p className="text-xs text-umber mt-0.5">{trk.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setTracks((prev) => prev.filter((t) => t.id !== trk.id));
                        setDirty(true);
                      }}
                      aria-label={`Remove ${trk.name}`}
                      className="text-ash hover:text-vermilion p-1 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2">
                <div className="sm:col-span-4">
                  <Input
                    label="New Track Name"
                    placeholder="e.g. Civic Mobility"
                    value={newTrackName}
                    onChange={(e) => setNewTrackName(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-6">
                  <Input
                    label="Description"
                    placeholder="Short track scope…"
                    value={newTrackDesc}
                    onChange={(e) => setNewTrackDesc(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2 flex items-end">
                  <Button
                    variant="secondary"
                    className="w-full"
                    onClick={() => {
                      if (!newTrackName.trim()) return;
                      setTracks((prev) => [
                        ...prev,
                        {
                          id: `trk-${Date.now()}`,
                          name: newTrackName.trim(),
                          description: newTrackDesc.trim(),
                        },
                      ]);
                      setNewTrackName("");
                      setNewTrackDesc("");
                      setDirty(true);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </Button>
                </div>
              </div>
            </div>
          )}

          {tab === "teamRules" && (
            <div className="space-y-5">
              <label className="flex items-center gap-2.5 text-sm font-medium text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={soloAllowed}
                  onChange={(e) => { setSoloAllowed(e.target.checked); setDirty(true); }}
                  className="accent-ink"
                />
                Allow solo participants (1-member teams)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Minimum Team Size"
                  type="number"
                  min={1}
                  max={10}
                  value={minTeamSize}
                  onChange={(e) => { setMinTeamSize(Number(e.target.value)); setDirty(true); }}
                />
                <Input
                  label="Maximum Team Size"
                  type="number"
                  min={1}
                  max={10}
                  value={maxTeamSize}
                  onChange={(e) => { setMaxTeamSize(Number(e.target.value)); setDirty(true); }}
                />
              </div>
            </div>
          )}

          {tab === "submission" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Accepted File Extensions"
                  value={acceptedTypes}
                  onChange={(e) => { setAcceptedTypes(e.target.value); setDirty(true); }}
                  hint="Comma-separated uppercase extensions."
                />
                <Input
                  label="Max Upload Size (MB)"
                  type="number"
                  min={1}
                  max={100}
                  value={maxUploadSizeMb}
                  onChange={(e) => { setMaxUploadSizeMb(Number(e.target.value)); setDirty(true); }}
                />
              </div>
              <Textarea
                label="Late Submission Policy"
                value={latePolicy}
                onChange={(e) => { setLatePolicy(e.target.value); setDirty(true); }}
              />
            </div>
          )}

          {tab === "judging" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Judges Required per Project"
                  type="number"
                  min={1}
                  max={10}
                  value={judgesRequired}
                  onChange={(e) => { setJudgesRequired(Number(e.target.value)); setDirty(true); }}
                />
                <Input
                  label="Maximum Score Scale"
                  type="number"
                  min={5}
                  max={100}
                  value={scoreScaleMax}
                  onChange={(e) => { setScoreScaleMax(Number(e.target.value)); setDirty(true); }}
                />
              </div>
              <label className="flex items-start gap-2.5 text-sm text-ink cursor-pointer border border-stone bg-paper-soft p-4 rounded-lg">
                <input
                  type="checkbox"
                  checked={revealEnabled}
                  onChange={(e) => { setRevealEnabled(e.target.checked); setDirty(true); }}
                  className="mt-1 accent-ink"
                />
                <span>
                  <strong className="block font-semibold">Enable Post-Judging Reveal (Evaluation Insights)</strong>
                  <span className="text-xs text-umber">
                    Keep disabled while independent judging is in progress so judges never see peer scores prematurely.
                  </span>
                </span>
              </label>
              <ButtonLink href="/organizer/rubric" variant="secondary" size="sm">
                Open Full Rubric Builder →
              </ButtonLink>
            </div>
          )}

          {tab === "publication" && (
            <div className="space-y-3">
              {[
                {
                  checked: publicShowAverages,
                  set: setPublicShowAverages,
                  title: "Display criterion averages on public leaderboard",
                  desc: "Shows mean scores per criterion without exposing individual judge notes.",
                },
                {
                  checked: publicShowFeedback,
                  set: setPublicShowFeedback,
                  title: "Allow approved summary feedback",
                  desc: "Optional curated comments cleared by organizers for public viewing.",
                },
                {
                  checked: publicShowLinks,
                  set: setPublicShowLinks,
                  title: "Show submitted GitHub & live demo links",
                  desc: "Opens safely in a new tab with rel=noopener noreferrer.",
                },
              ].map((opt) => (
                <label
                  key={opt.title}
                  className="flex items-start gap-2.5 border border-stone bg-paper-soft p-4 rounded-lg cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={opt.checked}
                    onChange={(e) => { opt.set(e.target.checked); setDirty(true); }}
                    className="mt-1 accent-ink"
                  />
                  <span>
                    <strong className="block text-sm font-semibold text-ink">{opt.title}</strong>
                    <span className="text-xs text-umber">{opt.desc}</span>
                  </span>
                </label>
              ))}
            </div>
          )}

          <div className="pt-5 border-t border-stone flex items-center justify-between gap-3">
            <span className="text-xs text-ash">
              {dirty ? "You have unsaved edits on this tab." : "Saved to local mock store."}
            </span>
            <Button onClick={handleSave} disabled={!dirty}>
              <Save className="h-3.5 w-3.5" />
              Save {TABS.find((t) => t.id === tab)?.label}
            </Button>
          </div>
        </Card>

        <ConfirmDialog
          open={pendingTab !== null}
          onClose={() => setPendingTab(null)}
          onConfirm={() => {
            if (pendingTab) setTab(pendingTab);
            setDirty(false);
            setPendingTab(null);
          }}
          title="Discard unsaved changes?"
          description="You edited fields in the current setup tab without saving. Switching tabs will discard those unsaved changes."
          confirmLabel="Discard & Switch"
          tone="danger"
        />
      </PageTransition>
    </WorkspaceShell>
  );
}
