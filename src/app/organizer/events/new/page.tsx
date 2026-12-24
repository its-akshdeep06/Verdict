"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Plus, Trash2 } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { useVerdict } from "@/context/VerdictContext";
import { useToast } from "@/components/ui/Toast";
import { eventsApi } from "@/services/verdictService";

type Format = "Online" | "Hybrid" | "In-Person";
type Track = { name: string; description: string };
type Schedule = Record<string, string>;

const STEPS = [
  ["Basic details", "Give your hackathon its identity."],
  ["Event schedule", "Set milestones participants and judges will follow."],
  ["Tracks", "Define the areas teams can build in."],
  ["Team & judging rules", "Set participation limits and evaluation defaults."],
  ["Review", "Check everything before creating your private draft."],
] as const;

const scheduleFields = [
  ["registrationOpensAt", "Registration opens", "When participants can start registering."],
  ["registrationClosesAt", "Registration closes", "Registration cutoff."],
  ["teamFormationClosesAt", "Team formation closes", "Last moment to create or join a team."],
  ["eventStartsAt", "Event starts", "Official beginning of the hackathon."],
  ["eventEndsAt", "Event ends", "Official end of the hackathon."],
  ["submissionOpensAt", "Submissions open", "When team leaders can submit their project."],
  ["submissionClosesAt", "Submission deadline", "Final project submission cutoff."],
  ["judgingStartsAt", "Judging starts", "Judges can submit final evaluations from this time."],
  ["judgingClosesAt", "Judging closes", "Final judging deadline."],
  ["resultsAnnouncementAt", "Results announcement", "Earliest time results may be published."],
] as const;

function localDateTime(days: number, hour: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  const p = (n: number) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":00";
}
function initialSchedule(): Schedule {
  return {
    registrationOpensAt: localDateTime(1, 9), registrationClosesAt: localDateTime(13, 18),
    teamFormationClosesAt: localDateTime(13, 20), eventStartsAt: localDateTime(14, 9),
    eventEndsAt: localDateTime(16, 18), submissionOpensAt: localDateTime(14, 9),
    submissionClosesAt: localDateTime(16, 17), judgingStartsAt: localDateTime(17, 9),
    judgingClosesAt: localDateTime(19, 18), resultsAnnouncementAt: localDateTime(20, 18),
  };
}
const input = "w-full rounded-xl border border-stone-strong bg-ivory px-3.5 py-3 text-sm text-ink outline-none focus:border-vermilion focus:ring-2 focus:ring-vermilion/10";
const label = "block text-xs font-semibold text-ink mb-1.5";

export default function CreateEventPage() {
  const router = useRouter();
  const { currentUser, refreshSession, loadEventByIdOrSlug } = useVerdict();
  const { pushToast } = useToast();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");
  const [organizerOrg, setOrganizerOrg] = useState(currentUser?.organization ?? "");
  const [contactEmail, setContactEmail] = useState(currentUser?.email ?? "");
  const [location, setLocation] = useState("");
  const [format, setFormat] = useState<Format>("Hybrid");
  const [timezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata");
  const [eligibility, setEligibility] = useState("Open to all eligible participants.");
  const [schedule, setSchedule] = useState<Schedule>(() => initialSchedule());
  const [tracks, setTracks] = useState<Track[]>([{ name: "Open Innovation", description: "Build a solution to a problem that matters." }]);
  const [soloAllowed, setSoloAllowed] = useState(true);
  const [minTeamSize, setMinTeamSize] = useState(1);
  const [maxTeamSize, setMaxTeamSize] = useState(4);
  const [judgesRequired, setJudgesRequired] = useState(3);
  const [scoreScaleMax, setScoreScaleMax] = useState(10);

  const scheduleValid = useMemo(() => {
    const d = Object.fromEntries(Object.entries(schedule).map(([k, v]) => [k, new Date(v).getTime()])) as Record<string, number>;
    return Object.values(d).every(Number.isFinite)
      && d.registrationOpensAt < d.registrationClosesAt
      && d.registrationClosesAt <= d.eventStartsAt
      && d.eventStartsAt < d.eventEndsAt
      && d.eventStartsAt <= d.submissionOpensAt
      && d.submissionOpensAt < d.submissionClosesAt
      && d.submissionClosesAt <= d.judgingStartsAt
      && d.judgingStartsAt < d.judgingClosesAt
      && d.judgingClosesAt <= d.resultsAnnouncementAt;
  }, [schedule]);

  const validate = () => {
    if (step === 0) {
      if (name.trim().length < 3 || tagline.trim().length < 5) return "Add an event title and tagline.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) return "Enter a valid event contact email.";
    }
    if (step === 1 && !scheduleValid) return "Milestones must be valid and in chronological order.";
    if (step === 2 && (tracks.length < 1 || tracks.some(t => t.name.trim().length < 2))) return "Every track needs a name of at least 2 characters.";
    if (step === 2 && new Set(tracks.map(t => t.name.trim().toLowerCase())).size !== tracks.length) return "Track names must be unique.";
    if (step === 3 && minTeamSize > maxTeamSize) return "Minimum team size cannot exceed maximum team size."; if (step === 3 && !soloAllowed && minTeamSize < 2) return "Set minimum team size to at least 2 when solo participation is disabled.";
    if (step === 3 && soloAllowed && minTeamSize !== 1) return "Set minimum team size to 1 while solo participation is enabled.";
    return "";
  };
  const next = () => { const issue = validate(); if (issue) return setError(issue); setError(""); setStep(v => Math.min(v + 1, 4)); };

  const createEvent = async () => {
    const issue = validate();
    if (issue) return setError(issue);
    setSaving(true); setError("");
    const isoSchedule = Object.fromEntries(Object.entries(schedule).map(([k, v]) => [k, new Date(v).toISOString()]));
    const result = await eventsApi.create({
      name: name.trim(), tagline: tagline.trim(), description: description.trim(),
      organizerOrg: organizerOrg.trim(), contactEmail: contactEmail.trim(),
      location: location.trim(), format, timezone, eligibility: eligibility.trim(),
      schedule: isoSchedule,
      tracks: tracks.map((t, i) => ({ name: t.name.trim(), description: t.description.trim(), position: i + 1 })),
      rules: { soloAllowed, minTeamSize, maxTeamSize, judgesRequiredPerProject: judgesRequired, scoreScaleMax },
    });
    if (!result.ok) { setError(result.error.message); setSaving(false); return; }
    await refreshSession();
    const loaded = await loadEventByIdOrSlug(result.data.event.slug);
    if (loaded) {
      pushToast("Event created", "Private draft and starter judging rubric are ready.", "success");
      router.push("/organizer/event");
    } else {
      pushToast("Event created", "Your private draft is ready. Open it from your event switcher.", "success");
      router.push("/events");
    }
    setSaving(false);
  };

  return (
    <WorkspaceShell requiredRole="organizer" pageTitle="Create Event" breadcrumb="Organizer Workspace · New event">
      <PageTransition className="max-w-5xl space-y-7">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div><p className="font-mono text-[10px] uppercase tracking-[0.18em] text-vermilion mb-2">Event creation</p>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-ink">Build your next hackathon.</h1>
            <p className="text-sm text-umber mt-2">A guided setup for your event, schedule, tracks, teams, and judging defaults.</p></div>
          <span className="text-xs font-mono text-ash">STEP {step + 1} / 5</span>
        </div>
        <div className="grid grid-cols-5 gap-2">{STEPS.map((s, i) => <button key={s[0]} type="button" onClick={() => { if (i <= step) { setStep(i); setError(""); } }} aria-label={"Go to " + s[0]} className={"h-1.5 rounded-full " + (i <= step ? "bg-vermilion" : "bg-stone-strong")} />)}</div>

        <section className="rounded-2xl border border-stone bg-ivory p-5 sm:p-8 space-y-6">
          <header className="border-b border-stone pb-5"><p className="font-mono text-[10px] uppercase tracking-wider text-ash">0{step + 1} — {STEPS[step][0]}</p><h2 className="font-editorial text-2xl font-semibold text-ink mt-1">{STEPS[step][0]}</h2><p className="text-sm text-umber mt-1">{STEPS[step][1]}</p></header>

          {step === 0 && <div className="grid sm:grid-cols-2 gap-5">
            <div className="sm:col-span-2"><label htmlFor="event-name" className={label}>Event title *</label><input id="event-name" className={input} value={name} maxLength={120} onChange={e => setName(e.target.value)} placeholder="e.g. Build for Tomorrow 2027" /></div>
            <div className="sm:col-span-2"><label htmlFor="event-tagline" className={label}>Short tagline *</label><input id="event-tagline" className={input} value={tagline} maxLength={180} onChange={e => setTagline(e.target.value)} placeholder="One line that captures the challenge" /></div>
            <div className="sm:col-span-2"><label htmlFor="event-description" className={label}>Description</label><textarea id="event-description" className={input} rows={4} value={description} onChange={e => setDescription(e.target.value)} placeholder="What is this hackathon about?" /></div>
            <div><label htmlFor="event-organizer" className={label}>Organizer / institution</label><input id="event-organizer" className={input} value={organizerOrg} onChange={e => setOrganizerOrg(e.target.value)} placeholder="Organization name" /></div>
            <div><label htmlFor="event-contact-email" className={label}>Contact email *</label><input id="event-contact-email" type="email" className={input} value={contactEmail} onChange={e => setContactEmail(e.target.value)} /></div>
            <div><label htmlFor="event-location" className={label}>Venue / location</label><input id="event-location" className={input} value={location} onChange={e => setLocation(e.target.value)} placeholder="Online or venue address" /></div>
            <div><label htmlFor="event-format" className={label}>Event format</label><select id="event-format" className={input} value={format} onChange={e => setFormat(e.target.value as Format)}><option>Online</option><option>Hybrid</option><option>In-Person</option></select></div>
            <div className="sm:col-span-2"><label htmlFor="event-timezone" className={label}>Timezone (IANA)</label><input id="event-timezone" className={input} value={timezone} readOnly /><p className="text-xs text-ash mt-1">Browser timezone is pre-filled. All milestone times use this timezone.</p></div>
          </div>}

          {step === 1 && <div className="grid sm:grid-cols-2 gap-5">
            {scheduleFields.map(([key, title, help]) => <div key={key}><label htmlFor={"schedule-" + key} className={label}>{title} *</label><input id={"schedule-" + key} type="datetime-local" className={input} value={schedule[key]} onChange={e => setSchedule(s => ({ ...s, [key]: e.target.value }))} /><p className="text-xs text-ash mt-1">{help}</p></div>)}
            <p className="sm:col-span-2 text-xs text-ash">Milestones are converted to UTC for storage and displayed in the selected timezone.</p>
          </div>}

          {step === 2 && <div className="space-y-4"><p className="text-sm text-umber">Participants choose a track when joining or creating a team.</p>
            {tracks.map((t, i) => <div key={i} className="grid sm:grid-cols-[1fr_1.4fr_auto] gap-3 items-end rounded-xl border border-stone p-4">
              <div><label htmlFor={"track-name-" + i} className={label}>Track {i + 1}</label><input id={"track-name-" + i} className={input} value={t.name} onChange={e => setTracks(a => a.map((v, n) => n === i ? { ...v, name: e.target.value } : v))} placeholder="Track name" /></div>
              <div><label htmlFor={"track-description-" + i} className={label}>Description</label><input id={"track-description-" + i} className={input} value={t.description} onChange={e => setTracks(a => a.map((v, n) => n === i ? { ...v, description: e.target.value } : v))} placeholder="What belongs in this track?" /></div>
              <button type="button" disabled={tracks.length === 1} onClick={() => setTracks(a => a.filter((_, n) => n !== i))} className="p-3 text-ash hover:text-vermilion disabled:opacity-30" aria-label="Remove track"><Trash2 size={16} /></button>
            </div>)}
            <button type="button" disabled={tracks.length >= 20} onClick={() => setTracks(a => [...a, { name: "", description: "" }])} className="inline-flex items-center gap-2 text-sm font-semibold text-vermilion disabled:opacity-40"><Plus size={16} /> Add track</button>
          </div>}

          {step === 3 && <div className="grid sm:grid-cols-2 gap-5">
            <div className="sm:col-span-2"><label htmlFor="event-eligibility" className={label}>Eligibility</label><textarea id="event-eligibility" className={input} rows={2} value={eligibility} onChange={e => setEligibility(e.target.value)} /></div>
            <label className="sm:col-span-2 flex items-center gap-3 text-sm text-ink"><input type="checkbox" checked={soloAllowed} onChange={e => { setSoloAllowed(e.target.checked); if (e.target.checked) setMinTeamSize(1); else if (minTeamSize === 1) setMinTeamSize(2); }} className="accent-vermilion" /> Allow solo participation</label>
            <div><label htmlFor="min-team-size" className={label}>Minimum team size</label><input id="min-team-size" type="number" min={1} max={20} className={input} value={minTeamSize} onChange={e => setMinTeamSize(Number(e.target.value))} /></div>
            <div><label htmlFor="max-team-size" className={label}>Maximum team size</label><input id="max-team-size" type="number" min={1} max={20} className={input} value={maxTeamSize} onChange={e => setMaxTeamSize(Number(e.target.value))} /></div>
            <div><label htmlFor="judges-required" className={label}>Judges per project</label><input id="judges-required" type="number" min={1} max={10} className={input} value={judgesRequired} onChange={e => setJudgesRequired(Number(e.target.value))} /></div>
            <div><label htmlFor="score-scale-max" className={label}>Maximum score per criterion</label><input id="score-scale-max" type="number" min={5} max={100} className={input} value={scoreScaleMax} onChange={e => setScoreScaleMax(Number(e.target.value))} /></div>
            <div className="sm:col-span-2 rounded-xl border border-stone bg-paper-soft p-4 text-sm text-umber">A starter rubric will be created: Innovation, Technical Execution, Impact, and Presentation. Customize it later in Rubric Builder.</div>
          </div>}

          {step === 4 && <div className="space-y-5">
            <div className="rounded-xl border border-stone bg-paper-soft p-5">
              <div className="flex flex-wrap justify-between gap-4"><div className="min-w-0 flex-1"><h3 className="font-editorial text-xl font-semibold text-ink break-words">{name || "Untitled hackathon"}</h3><p className="text-sm text-umber mt-1">{tagline}</p></div><span className="rounded-full bg-stone px-3 py-1 text-[10px] font-mono uppercase text-umber h-fit">Private draft</span></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5 text-sm">
                <div><p className="text-[10px] uppercase text-ash">Organizer</p><p>{organizerOrg || "Not specified"}</p></div><div><p className="text-[10px] uppercase text-ash">Format</p><p>{format}</p></div>
                <div><p className="text-[10px] uppercase text-ash">Location</p><p>{location || "Not specified"}</p></div><div><p className="text-[10px] uppercase text-ash">Timezone</p><p>{timezone}</p></div>
                <div><p className="text-[10px] uppercase text-ash">Tracks</p><p>{tracks.length}</p></div><div><p className="text-[10px] uppercase text-ash">Team size</p><p>{minTeamSize}–{maxTeamSize}</p></div>
                <div><p className="text-[10px] uppercase text-ash">Judges / project</p><p>{judgesRequired}</p></div><div><p className="text-[10px] uppercase text-ash">Scoring scale</p><p>1–{scoreScaleMax}</p></div>
              </div>
              <div className="mt-5 border-t border-stone pt-4"><p className="text-[10px] uppercase text-ash mb-2">Tracks</p><div className="flex flex-wrap gap-2">{tracks.map((t, i) => <span key={i} className="rounded-full border border-stone-strong px-3 py-1 text-xs">{t.name}</span>)}</div></div>
            </div>
            <div className="rounded-xl border border-stone p-4 text-sm text-umber space-y-2"><p className="font-semibold text-ink flex items-center gap-2"><Check size={15} className="text-vermilion" /> After creation</p><p>• Event stays private and in Draft status.</p><p>• Registration is not opened automatically.</p><p>• You become its organizer and a starter rubric is created.</p><p>• Continue configuration, invite judges and co-organizers, then open registration deliberately.</p></div>
          </div>}

          {error && <p role="alert" className="rounded-lg border border-vermilion/30 bg-vermilion/5 px-4 py-3 text-sm text-vermilion">{error}</p>}
          <footer className="flex items-center justify-between border-t border-stone pt-5">
            <button type="button" disabled={step === 0 || saving} onClick={() => { setError(""); setStep(v => Math.max(v - 1, 0)); }} className="inline-flex items-center gap-2 text-sm font-semibold text-umber disabled:opacity-30"><ArrowLeft size={16} /> Back</button>
            {step < 4 ? <button type="button" onClick={next} className="inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-paper hover:bg-vermilion">Continue <ArrowRight size={16} /></button> : <button type="button" disabled={saving} onClick={createEvent} className="inline-flex items-center gap-2 rounded-xl bg-vermilion px-5 py-3 text-sm font-semibold text-white hover:bg-ink disabled:opacity-50">{saving ? "Creating event…" : "Create private draft"} <Check size={16} /></button>}
          </footer>
        </section>
      </PageTransition>
    </WorkspaceShell>
  );
}
