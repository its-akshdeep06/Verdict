"use client";

import { useEffect, useState } from "react";
import { Plus, Save, Trash2, Clock, ShieldCheck } from "lucide-react";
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
import { EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { organizerApi } from "@/services/verdictService";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/formatters";

type SetupTab = "general" | "schedule" | "tracks" | "teamRules" | "submission" | "judging" | "publication";
type SetupResponse = Extract<Awaited<ReturnType<typeof organizerApi.getSetup>>, { ok: true }>["data"];
type TrackDraft = { id: string; name: string; description: string; instructions: string | null; position: number };
type ScheduleField =
  | "registration_opens_at"
  | "registration_closes_at"
  | "team_formation_closes_at"
  | "event_starts_at"
  | "event_ends_at"
  | "submission_opens_at"
  | "submission_closes_at"
  | "judging_starts_at"
  | "judging_closes_at"
  | "results_announcement_at";

const TABS: { id: SetupTab; label: string }[] = [
  { id: "general", label: "General" },
  { id: "schedule", label: "Schedule" },
  { id: "tracks", label: "Tracks" },
  { id: "teamRules", label: "Team Rules" },
  { id: "submission", label: "Submission Settings" },
  { id: "judging", label: "Judging Settings" },
  { id: "publication", label: "Publication" },
];

const SCHEDULE_FIELDS: { key: ScheduleField; label: string; description: string }[] = [
  { key: "registration_opens_at", label: "Registration Opens", description: "When participants may register for the event." },
  { key: "registration_closes_at", label: "Registration Closes", description: "Final cutoff for event registration." },
  { key: "team_formation_closes_at", label: "Team Formation Closes", description: "Final cutoff for creating or joining a team." },
  { key: "event_starts_at", label: "Event Starts", description: "Official beginning of the event." },
  { key: "event_ends_at", label: "Event Ends", description: "Official end of the event." },
  { key: "submission_opens_at", label: "Submission Opens", description: "When team leaders may start submitting projects." },
  { key: "submission_closes_at", label: "Submission Closes", description: "Final submission deadline." },
  { key: "judging_starts_at", label: "Judging Starts", description: "When judges may submit final evaluations." },
  { key: "judging_closes_at", label: "Judging Closes", description: "Final judging deadline, including authorized assignment extensions." },
  { key: "results_announcement_at", label: "Results Announcement", description: "Earliest scheduled time that results may be published." },
];

const MIME_OPTIONS = [
  { value: "application/pdf", label: "PDF" },
  { value: "image/png", label: "PNG" },
  { value: "image/jpeg", label: "JPEG" },
  { value: "image/webp", label: "WEBP" },
];

const TIME_ZONES = [
  "UTC",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Dubai",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Australia/Sydney",
];

const LEGACY_TIME_ZONE_ALIASES: Record<string, string> = {
  IST: "Asia/Kolkata",
  CST: "America/Chicago",
  EST: "America/New_York",
  PST: "America/Los_Angeles",
};

function normalizeIanaTimeZone(timeZone: string): string {
  const normalized = LEGACY_TIME_ZONE_ALIASES[timeZone.toUpperCase()] ?? timeZone;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: normalized }).format(new Date());
    return normalized;
  } catch {
    return "UTC";
  }
}
function zonedLocalToIso(value: string, timeZone: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) throw new Error("Enter a valid local date and time for every milestone.");

  const target = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
  };
  const targetUtc = Date.UTC(target.year, target.month - 1, target.day, target.hour, target.minute);
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const getOffset = (instant: number) => {
    const parts = formatter.formatToParts(new Date(instant));
    const part = (type: string) => Number(parts.find((item) => item.type === type)?.value);
    const represented = Date.UTC(
      part("year"),
      part("month") - 1,
      part("day"),
      part("hour"),
      part("minute"),
      part("second")
    );
    return represented - instant;
  };

  let candidate = targetUtc;
  for (let i = 0; i < 5; i += 1) {
    const adjusted = targetUtc - getOffset(candidate);
    if (adjusted === candidate) break;
    candidate = adjusted;
  }

  const parts = formatter.formatToParts(new Date(candidate));
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value);
  if (
    part("year") !== target.year ||
    part("month") !== target.month ||
    part("day") !== target.day ||
    part("hour") !== target.hour ||
    part("minute") !== target.minute
  ) {
    throw new Error("That local time does not exist in " + timeZone + " because of a daylight-saving transition.");
  }
  return new Date(candidate).toISOString();
}

function isoToZonedLocal(value: string, timeZone: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return get("year") + "-" + get("month") + "-" + get("day") + "T" + get("hour") + ":" + get("minute");
}

export default function OrganizerEventSetupPage() {
  const { hydrated, currentUser, selectedEvent } = useVerdict();
  const [setup, setSetup] = useState<SetupResponse | null>(null);
  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const selectedEventId = selectedEvent?.id;
  const selectedEventSlug = selectedEvent?.slug;
  const loading = Boolean(selectedEventId && loadedEventId !== selectedEventId);

  useEffect(() => {
    if (!selectedEventId || !selectedEventSlug || !currentUser) return;
    let active = true;
    organizerApi.getSetup(selectedEventSlug).then((result) => {
      if (!active) return;
      if (!result.ok) {
        setSetup(null);
        setLoadError(result.error.message);
        setLoadedEventId(selectedEventId);
        return;
      }
      setSetup(result.data);
      setLoadError(null);
      setLoadedEventId(selectedEventId);
    }).catch((error: unknown) => {
      if (!active) return;
      setSetup(null);
      setLoadError(error instanceof Error ? error.message : "Unable to load event configuration.");
      setLoadedEventId(selectedEventId);
    });
    return () => {
      active = false;
    };
  }, [selectedEventId, selectedEventSlug, currentUser, reloadKey]);

  if (!hydrated) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Event Setup" breadcrumb="Organizer Workspace">
        <div className="py-16 text-center text-sm text-ash">Loading event configuration…</div>
      </WorkspaceShell>
    );
  }

  if (!selectedEvent || !currentUser) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Event Setup" breadcrumb="Organizer Workspace">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  if (loading) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Event Setup" breadcrumb={"Organizer Workspace · " + selectedEvent.name}>
        <div className="py-16 text-center text-sm text-ash">Loading event configuration from VERDICT…</div>
      </WorkspaceShell>
    );
  }

  if (!setup) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Event Setup" breadcrumb={"Organizer Workspace · " + selectedEvent.name}>
        <EmptyState title="Event configuration unavailable" description={loadError ?? "Unable to load this event's configuration."} action={<Button variant="secondary" onClick={() => { setLoadedEventId(null); setReloadKey((value) => value + 1); }}>Retry</Button>} />
      </WorkspaceShell>
    );
  }

  return (
    <OrganizerEventSetupForm
      key={setup.event.id + ":" + reloadKey}
      setup={setup}
      onSaved={() => setReloadKey((value) => value + 1)}
    />
  );
}

function OrganizerEventSetupForm({
  setup,
  onSaved,
}: {
  setup: SetupResponse;
  onSaved: () => void;
}) {
  const { pushToast } = useToast();
  const event = setup.event;
  const rules = setup.rules;
  const schedule = setup.schedule;

  const [tab, setTab] = useState<SetupTab>("general");
  const [dirty, setDirty] = useState(false);
  const [pendingTab, setPendingTab] = useState<SetupTab | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [name, setName] = useState(event.name);
  const [tagline, setTagline] = useState(event.tagline);
  const [description, setDescription] = useState(event.description);
  const [contactEmail, setContactEmail] = useState(event.contact_email ?? "");
  const [location, setLocation] = useState(event.location);
  const [timezone, setTimezone] = useState(normalizeIanaTimeZone(event.iana_timezone));

  const initialSchedule = Object.fromEntries(
    SCHEDULE_FIELDS.map((field) => [field.key, isoToZonedLocal(schedule[field.key], event.iana_timezone)])
  ) as Record<ScheduleField, string>;
  const [scheduleValues, setScheduleValues] = useState<Record<ScheduleField, string>>(initialSchedule);

  const [tracks, setTracks] = useState<TrackDraft[]>(
    setup.tracks.map((track) => ({
      id: track.id,
      name: track.name,
      description: track.description,
      instructions: track.instructions,
      position: track.position,
    }))
  );
  const [newTrackName, setNewTrackName] = useState("");
  const [newTrackDesc, setNewTrackDesc] = useState("");
  const [newTrackInstructions, setNewTrackInstructions] = useState("");

  const [eligibility, setEligibility] = useState(rules.eligibility);
  const [soloAllowed, setSoloAllowed] = useState(rules.solo_allowed);
  const [minTeamSize, setMinTeamSize] = useState(rules.min_team_size);
  const [maxTeamSize, setMaxTeamSize] = useState(rules.max_team_size);

  const [maxUploadSizeMb, setMaxUploadSizeMb] = useState(rules.max_upload_size_mb);
  const [acceptedMimeTypes, setAcceptedMimeTypes] = useState(rules.accepted_mime_types);
  const [latePolicy, setLatePolicy] = useState(rules.late_policy);

  const [judgesRequired, setJudgesRequired] = useState(rules.judges_required_per_project);
  const [scoreScaleMax, setScoreScaleMax] = useState(rules.score_scale_max);

  const [publicShowAverages, setPublicShowAverages] = useState(rules.public_show_criterion_averages);
  const [publicShowFeedback, setPublicShowFeedback] = useState(rules.public_show_approved_feedback);
  const [publicShowLinks, setPublicShowLinks] = useState(rules.public_show_links);

  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const markDirty = () => {
    setDirty(true);
    setSaveError(null);
  };

  const switchTab = (next: SetupTab) => {
    if (next === tab) return;
    if (dirty) {
      setPendingTab(next);
      return;
    }
    setTab(next);
  };

  const saveGeneral = async () => {
    if (contactEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      throw new Error("Enter a valid event contact email address.");
    }
    const result = await organizerApi.updateSetup(event.slug, {
      name,
      tagline,
      description,
      contactEmail: contactEmail.trim(),
      location,
    });
    if (!result.ok) throw new Error(result.error.message);
  };

  const saveSchedule = async () => {
    const values = Object.fromEntries(
      SCHEDULE_FIELDS.map((field) => [field.key, zonedLocalToIso(scheduleValues[field.key], timezone)])
    ) as Record<ScheduleField, string>;

    const result = await organizerApi.updateSchedule(event.slug, {
      ianaTimezone: timezone,
      registrationOpensAt: values.registration_opens_at,
      registrationClosesAt: values.registration_closes_at,
      teamFormationClosesAt: values.team_formation_closes_at,
      eventStartsAt: values.event_starts_at,
      eventEndsAt: values.event_ends_at,
      submissionOpensAt: values.submission_opens_at,
      submissionClosesAt: values.submission_closes_at,
      judgingStartsAt: values.judging_starts_at,
      judgingClosesAt: values.judging_closes_at,
      resultsAnnouncementAt: values.results_announcement_at,
    });
    if (!result.ok) throw new Error(result.error.message);
  };

  const saveTracks = async () => {
    if (tracks.length < 1) throw new Error("At least one event track must remain.");
    if (new Set(tracks.map((track) => track.name.trim().toLowerCase())).size !== tracks.length) {
      throw new Error("Track names must be unique.");
    }
    const result = await organizerApi.updateTracks(
      event.slug,
      tracks.map((track, index) => ({ ...track, position: index + 1 }))
    );
    if (!result.ok) throw new Error(result.error.message);
  };

  const saveTeamRules = async () => {
    if (minTeamSize > maxTeamSize) throw new Error("Minimum team size cannot exceed the maximum team size.");
    if (soloAllowed && minTeamSize !== 1) throw new Error("Set minimum team size to 1 while solo participation is enabled.");
    const result = await organizerApi.updateSetup(event.slug, {
      rules: { eligibility, soloAllowed, minTeamSize, maxTeamSize },
    });
    if (!result.ok) throw new Error(result.error.message);
  };

  const saveSubmissionSettings = async () => {
    if (acceptedMimeTypes.length < 1) throw new Error("Select at least one accepted file format.");
    const result = await organizerApi.updateSetup(event.slug, {
      rules: { maxUploadSizeMb, acceptedMimeTypes, latePolicy },
    });
    if (!result.ok) throw new Error(result.error.message);
  };

  const saveJudgingSettings = async () => {
    const result = await organizerApi.updateSetup(event.slug, {
      rules: { judgesRequiredPerProject: judgesRequired, scoreScaleMax },
    });
    if (!result.ok) throw new Error(result.error.message);
  };

  const savePublicationSettings = async () => {
    const result = await organizerApi.updateSetup(event.slug, {
      rules: {
        publicShowCriterionAverages: publicShowAverages,
        publicShowApprovedFeedback: publicShowFeedback,
        publicShowLinks,
      },
    });
    if (!result.ok) throw new Error(result.error.message);
  };

  const handleSave = async () => {
    if (!dirty || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      switch (tab) {
        case "general": await saveGeneral(); break;
        case "schedule": await saveSchedule(); break;
        case "tracks": await saveTracks(); break;
        case "teamRules": await saveTeamRules(); break;
        case "submission": await saveSubmissionSettings(); break;
        case "judging": await saveJudgingSettings(); break;
        case "publication": await savePublicationSettings(); break;
      }
      setDirty(false);
      pushToast("Settings saved", "VERDICT accepted the event configuration update.", "success");
      onSaved();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to save event configuration.";
      setSaveError(message);
      pushToast("Settings not saved", message, "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleMime = (mime: string, checked: boolean) => {
    setAcceptedMimeTypes((current) =>
      checked ? [...current, mime] : current.filter((value) => value !== mime)
    );
    markDirty();
  };

  const addTrack = () => {
    const cleanName = newTrackName.trim();
    if (cleanName.length < 2) return;
    if (tracks.some((track) => track.name.trim().toLowerCase() === cleanName.toLowerCase())) {
      setSaveError("A track with that name already exists.");
      return;
    }
    setTracks((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        name: cleanName,
        description: newTrackDesc.trim(),
        instructions: newTrackInstructions.trim() || null,
        position: current.length + 1,
      },
    ]);
    setNewTrackName("");
    setNewTrackDesc("");
    setNewTrackInstructions("");
    markDirty();
  };

  return (
    <WorkspaceShell
      requiredRole="organizer"
      pageTitle="Event Setup"
      breadcrumb={"Organizer Workspace · " + event.name}
    >
      <PageTransition className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-umber">
            Event details, schedule, tracks, submission rules, judging configuration, and publication visibility are stored by VERDICT.
          </p>
          <StatusBadge status={dirty ? "Unsaved changes" : "All changes saved"} />
        </div>

        <div role="tablist" aria-label="Event configuration sections" className="flex overflow-x-auto border-b border-stone gap-1">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`event-tab-${item.id}`}
              aria-controls={`event-panel-${item.id}`}
              aria-selected={tab === item.id}
              tabIndex={tab === item.id ? 0 : -1}
              aria-label={item.label}
              onClick={() => switchTab(item.id)}
              className={cn(
                "px-4 py-3 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer",
                tab === item.id ? "border-vermilion text-ink" : "border-transparent text-ash hover:text-ink"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <Card id={`event-panel-${tab}`} role="tabpanel" aria-labelledby={`event-tab-${tab}`} tabIndex={0} className="p-6 sm:p-8 max-w-4xl space-y-6">
          {tab === "general" && (
            <div className="space-y-5">
              <Input label="Event Title" value={name} onChange={(event) => { setName(event.target.value); markDirty(); }} />
              <Input label="Short Tagline" value={tagline} onChange={(event) => { setTagline(event.target.value); markDirty(); }} />
              <Textarea label="Full Description" value={description} onChange={(event) => { setDescription(event.target.value); markDirty(); }} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Location" value={location} onChange={(event) => { setLocation(event.target.value); markDirty(); }} />
                <Input label="Contact Email" type="email" value={contactEmail} onChange={(event) => { setContactEmail(event.target.value); markDirty(); }} />
              </div>
            </div>
          )}

          {tab === "schedule" && (
            <div className="space-y-5">
              <div className="space-y-2">
                <Select label="Authoritative IANA Time Zone" value={timezone} onChange={(event) => { setTimezone(event.target.value); markDirty(); }}>
                  {Array.from(new Set([timezone, ...TIME_ZONES])).map((zone) => <option key={zone} value={zone}>{zone}</option>)}
                </Select>
                <p className="text-xs text-ash">Every local time below is interpreted in this event time zone and converted to an absolute timestamp before saving.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {SCHEDULE_FIELDS.map((field) => (
                  <div key={field.key} className="space-y-1">
                    <Input
                      label={field.label}
                      type="datetime-local"
                      value={scheduleValues[field.key]}
                      onChange={(event) => {
                        setScheduleValues((current) => ({ ...current, [field.key]: event.target.value }));
                        markDirty();
                      }}
                    />
                    <p className="text-[11px] text-ash">{field.description}</p>
                  </div>
                ))}
              </div>
              <div className="border border-stone bg-paper-soft p-4 rounded-lg flex items-start gap-2.5 text-xs text-umber">
                <Clock className="h-4 w-4 text-vermilion shrink-0 mt-0.5" />
                Schedule changes are recorded per field with actor, timestamp, previous value, and new value. Affected event members are notified by the server.
              </div>
            </div>
          )}

          {tab === "tracks" && (
            <div className="space-y-5">
              <div className="divide-y divide-stone border border-stone bg-paper-soft rounded-lg">
                {tracks.map((track, index) => (
                  <div key={track.id} className="p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                    <div className="sm:col-span-1 font-mono text-[10px] text-ash pt-2">{String(index + 1).padStart(2, "0")}</div>
                    <div className="sm:col-span-10 space-y-1">
                      <p className="text-sm font-semibold text-ink">{track.name}</p>
                      <p className="text-xs text-umber">{track.description}</p>
                      {track.instructions && <p className="text-xs text-ash">{track.instructions}</p>}
                    </div>
                    <div className="sm:col-span-1 flex sm:justify-end">
                      <button
                        type="button"
                        onClick={() => { setTracks((current) => current.filter((item) => item.id !== track.id)); markDirty(); }}
                        aria-label={"Remove " + track.name}
                        className="text-ash hover:text-vermilion p-1 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="space-y-3 border-t border-stone pt-4">
                <h3 className="font-editorial text-lg font-semibold text-ink">Add a Track</h3>
                <Input label="Track Name" placeholder="e.g. Civic Mobility" value={newTrackName} onChange={(event) => setNewTrackName(event.target.value)} />
                <Textarea label="Description" placeholder="What problem space does this track cover?" value={newTrackDesc} onChange={(event) => setNewTrackDesc(event.target.value)} />
                <Textarea label="Participant Instructions (optional)" placeholder="Eligibility or additional track guidance…" value={newTrackInstructions} onChange={(event) => setNewTrackInstructions(event.target.value)} />
                <Button variant="secondary" onClick={addTrack} disabled={newTrackName.trim().length < 2}>
                  <Plus className="h-3.5 w-3.5" /> Add Track
                </Button>
              </div>
              <p className="text-xs text-ash">Tracks referenced by an existing team or submission cannot be removed. Move teams/submissions to another track first or retain the track.</p>
            </div>
          )}

          {tab === "teamRules" && (
            <div className="space-y-5">
              <Textarea label="Eligibility" value={eligibility} onChange={(event) => { setEligibility(event.target.value); markDirty(); }} />
              <label className="flex items-center gap-2.5 text-sm font-medium text-ink cursor-pointer">
                <input type="checkbox" checked={soloAllowed} onChange={(event) => { setSoloAllowed(event.target.checked); if (event.target.checked) setMinTeamSize(1); markDirty(); }} className="accent-ink" />
                Allow solo participants (1-member teams)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Minimum Team Size" type="number" min={1} max={20} value={minTeamSize} onChange={(event) => { setMinTeamSize(Number(event.target.value)); markDirty(); }} />
                <Input label="Maximum Team Size" type="number" min={1} max={20} value={maxTeamSize} onChange={(event) => { setMaxTeamSize(Number(event.target.value)); markDirty(); }} />
              </div>
            </div>
          )}

          {tab === "submission" && (
            <div className="space-y-5">
              <div className="space-y-3">
                <p className="text-sm font-semibold text-ink">Accepted Supporting File Types</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {MIME_OPTIONS.map((option) => (
                    <label key={option.value} className="flex items-center gap-2 border border-stone bg-paper-soft px-3 py-2.5 rounded-lg text-sm text-ink cursor-pointer">
                      <input type="checkbox" checked={acceptedMimeTypes.includes(option.value)} onChange={(event) => toggleMime(option.value, event.target.checked)} className="accent-ink" />
                      {option.label}
                    </label>
                  ))}
                </div>
                <p className="text-xs text-ash">Only PDF, PNG, JPEG, and WEBP are supported. Server-side upload validation enforces the same allowlist.</p>
              </div>
              <Input label="Maximum Upload Size (MB)" type="number" min={1} max={25} value={maxUploadSizeMb} onChange={(event) => { setMaxUploadSizeMb(Number(event.target.value)); markDirty(); }} />
              <Textarea label="Late Submission Policy" value={latePolicy} onChange={(event) => { setLatePolicy(event.target.value); markDirty(); }} />
            </div>
          )}

          {tab === "judging" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Judges Required per Project" type="number" min={1} max={10} value={judgesRequired} onChange={(event) => { setJudgesRequired(Number(event.target.value)); markDirty(); }} />
                <Input label="Maximum Score Scale" type="number" min={5} max={100} value={scoreScaleMax} onChange={(event) => { setScoreScaleMax(Number(event.target.value)); markDirty(); }} />
              </div>
              <div className="border border-pine-border bg-pine-soft/50 p-4 rounded-lg flex items-start gap-2.5 text-xs text-umber">
                <ShieldCheck className="h-4 w-4 text-pine shrink-0 mt-0.5" />
                The blind review remains sealed during judging. Official reveal is a separate, audited action and is not configurable from this settings form.
              </div>
              <ButtonLink href="/organizer/rubric" variant="secondary" size="sm">Open Full Rubric Builder <span aria-hidden="true">→</span></ButtonLink>
            </div>
          )}

          {tab === "publication" && (
            <div className="space-y-3">
              {[
                { checked: publicShowAverages, set: setPublicShowAverages, title: "Display criterion averages on public leaderboard", desc: "Shows mean scores per criterion without exposing individual judge notes." },
                { checked: publicShowFeedback, set: setPublicShowFeedback, title: "Allow approved summary feedback", desc: "Optional curated comments cleared by organizers for public viewing." },
                { checked: publicShowLinks, set: setPublicShowLinks, title: "Show submitted GitHub & live demo links", desc: "Displays submitted project links in the approved public snapshot." },
              ].map((option) => (
                <label key={option.title} className="flex items-start gap-2.5 border border-stone bg-paper-soft p-4 rounded-lg cursor-pointer">
                  <input type="checkbox" checked={option.checked} onChange={(event) => { option.set(event.target.checked); markDirty(); }} className="mt-1 accent-ink" />
                  <span>
                    <strong className="block text-sm font-semibold text-ink">{option.title}</strong>
                    <span className="text-xs text-umber">{option.desc}</span>
                  </span>
                </label>
              ))}
            </div>
          )}

          {saveError && (
            <div className="border border-vermilion-border bg-vermilion-soft px-4 py-3 rounded-lg text-xs text-vermilion">
              {saveError}
            </div>
          )}

          <div className="pt-5 border-t border-stone flex items-center justify-between gap-3">
            <span className="text-xs text-ash">{dirty ? "You have unsaved edits on this tab." : "Last saved configuration loaded from VERDICT."}</span>
            <Button onClick={() => void handleSave()} disabled={!dirty || saving} loading={saving}>
              <Save className="h-3.5 w-3.5" />
              Save {TABS.find((item) => item.id === tab)?.label}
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
