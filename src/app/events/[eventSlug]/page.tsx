"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ChevronDown,
  MapPin,
  ShieldCheck,
  Trophy,
  Layers,
} from "lucide-react";
import { PublicShell } from "@/components/layout/PublicShell";
import { PageTransition } from "@/components/ui/Motion";
import {
  Button,
  ButtonLink,
  Card,
  Countdown,
  StatusBadge,
} from "@/components/ui/Primitives";
import { EmptyState, PublicPageSkeleton } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { eventsApi } from "@/services/verdictService";
import { formatDateTime, formatEventLocation } from "@/lib/formatters";
import { useToast } from "@/components/ui/Toast";

interface EventDetailsView {
  id: string;
  slug: string;
  docketCode: string;
  name: string;
  tagline: string;
  description: string;
  organizerOrg: string;
  location: string;
  format: "Online" | "Hybrid" | "In-Person";
  status: string;
  timezone: string;
  dates: { eventStart: string | null; submissionDeadline: string | null };
  tracks: Array<{ id: string; name: string; description: string; instructions: string | null }>;
  schedule: Array<{ id: string; phase: string; title: string; dateTime: string; description: string }>;
  prizes: Array<{ id: string; rank: string; title: string; amount: string; notes: string | null }>;
  faqs: Array<{ id: string; question: string; answer: string }>;
  rules: null | {
    eligibility: string;
    soloAllowed: boolean;
    minTeamSize: number;
    maxTeamSize: number;
    judgesRequiredPerProject: number;
    scoreScaleMax: number;
    latePolicy: string;
    acceptedFileTypes: string[];
    maxUploadSizeMb: number;
  };
}

export default function EventDetailsPage() {
  const params = useParams<{ eventSlug: string }>();
  const slug = params?.eventSlug ?? "";
  const router = useRouter();
  const { pushToast } = useToast();
  const { currentUser, selectEventByIdOrSlug, refreshSession } = useVerdict();
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [event, setEvent] = useState<EventDetailsView | null>(null);
  const [loadedSlug, setLoadedSlug] = useState<string | null>(null);
  const loading = loadedSlug !== slug;
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    eventsApi.getBySlug(slug).then((res) => {
      if (!active) return;
      if (!res.ok) {
        setEvent(null);
        setLoadError(res.error.message);
        setLoadedSlug(slug);
        return;
      }

      const { event: source, schedule, rules } = res.data;
      setEvent({
        id: source.id,
        slug: source.slug,
        docketCode: source.docket_code,
        name: source.name,
        tagline: source.tagline,
        description: source.description,
        organizerOrg: source.organizer_org,
        location: source.location,
        format: source.format,
        status: source.status,
        timezone: source.iana_timezone,
        dates: {
          eventStart: schedule?.event_starts_at ?? null,
          submissionDeadline: schedule?.submission_closes_at ?? null,
        },
        tracks: res.data.tracks.map((track) => ({
          id: track.id,
          name: track.name,
          description: track.description,
          instructions: track.instructions,
        })),
        schedule: res.data.scheduleItems.map((item) => ({
          id: item.id,
          phase: item.phase,
          title: item.title,
          dateTime: item.display_time,
          description: item.description,
        })),
        prizes: res.data.prizes.map((prize) => ({
          id: prize.id,
          rank: prize.rank_label,
          title: prize.title,
          amount: prize.amount,
          notes: prize.notes,
        })),
        faqs: res.data.faqs.map((faq) => ({
          id: faq.id,
          question: faq.question,
          answer: faq.answer,
        })),
        rules: rules
          ? {
              eligibility: rules.eligibility,
              soloAllowed: rules.solo_allowed,
              minTeamSize: rules.min_team_size,
              maxTeamSize: rules.max_team_size,
              judgesRequiredPerProject: rules.judges_required_per_project,
              scoreScaleMax: rules.score_scale_max,
              latePolicy: rules.late_policy,
              acceptedFileTypes: rules.accepted_mime_types,
              maxUploadSizeMb: rules.max_upload_size_mb,
            }
          : null,
      });
      setLoadError(null);
      setLoadedSlug(slug);
    }).catch((error: unknown) => {
      if (!active) return;
      setEvent(null);
      setLoadError(error instanceof Error ? error.message : "Unable to load event details.");
      setLoadedSlug(slug);
    });
    return () => {
      active = false;
    };
  }, [slug, retryCount]);

  if (loading) {
    return (
      <PublicShell>
        <PublicPageSkeleton type="event" />
      </PublicShell>
    );
  }

  if (!event) {
    return (
      <PublicShell>
        <div className="max-w-3xl mx-auto px-5 py-20">
          <EmptyState
            title="Event details unavailable"
            description={loadError ?? "No hackathon matches this address. Explore all listed events to continue."}
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <Button variant="secondary" onClick={() => { setLoadedSlug(null); setLoadError(null); setRetryCount((value) => value + 1); }}>Try Again</Button>
                <ButtonLink href="/events">Explore Events</ButtonLink>
              </div>
            }
          />
        </div>
      </PublicShell>
    );
  }

  const registrationOpen =
    event.status === "Registration Open" || event.status === "Submission Open";

  const handleJoinAction = async () => {
    selectEventByIdOrSlug(event.id);
    const membership = currentUser?.memberships.find((item) => item.eventId === event.id);
    if (!currentUser) {
      router.push("/register");
      return;
    }
    if (membership?.role === "organizer") {
      router.push("/organizer/dashboard");
      return;
    }
    if (membership?.role === "judge") {
      router.push("/judge/dashboard");
      return;
    }

    const result = await eventsApi.join(event.slug);
    if (!result.ok) {
      pushToast("Unable to enter event", result.error.message, "error");
      return;
    }
    await refreshSession();
    pushToast("Event joined", "Opening " + event.name + " in Participant Workspace.", "success");
    router.push("/participant/dashboard");
  };

  const RegistrationPanel = (
    <Card className="p-6 space-y-5 border-t-[3px] border-t-vermilion">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
          {event.docketCode}
        </span>
        <StatusBadge status={event.status} />
      </div>

      <div className="space-y-1.5">
        <p className="font-editorial text-xl font-semibold text-ink">
          {registrationOpen ? "Join This Hackathon" : `Stage: ${event.status}`}
        </p>
        <p className="text-xs text-umber leading-relaxed">
          {registrationOpen
            ? "Create a participant account, form your team, and prepare your submission inside Participant Workspace."
            : event.status === "Published"
            ? "Judging is closed and the verified leaderboard is now public."
            : "Registration has closed for this cycle. You can still inspect event rules, schedule, and results status."}
        </p>
      </div>

      {event.status !== "Published" && event.status !== "Archived" && event.dates.submissionDeadline && (
        <Countdown
          targetIso={event.dates.submissionDeadline}
          timezone={event.timezone}
          label="Submission Deadline"
        />
      )}

      {event.rules ? (
      <dl className="space-y-2.5 pt-3 border-t border-stone text-xs">
        <div className="flex justify-between gap-2">
          <dt className="text-ash">Team size</dt>
          <dd className="font-mono text-ink">
            {event.rules.minTeamSize}–{event.rules.maxTeamSize} members
            {event.rules.soloAllowed ? " (Solo OK)" : ""}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-ash">Judges / project</dt>
          <dd className="font-mono text-ink">{event.rules.judgesRequiredPerProject} independent</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-ash">Scale</dt>
          <dd className="font-mono text-ink">1–{event.rules.scoreScaleMax} weighted</dd>
        </div>
      </dl>
      ) : (
        <p className="pt-3 border-t border-stone text-xs text-ash">Team and judging rules are being finalized.</p>
      )}

      <div className="space-y-2 pt-2">
        {registrationOpen ? (
          <Button onClick={handleJoinAction} className="w-full" size="lg">
            {currentUser ? "Enter Event Workspace" : "Register / Join Event"}
            <ArrowRight className="h-4 w-4" />
          </Button>
        ) : currentUser ? (
          <Button onClick={handleJoinAction} className="w-full" size="md">
            Open Workspace
            <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <ButtonLink href="/login" className="w-full" size="md">
            Participant / Judge Sign In
          </ButtonLink>
        )}

        <ButtonLink
          href={`/events/${event.slug}/results`}
          variant="secondary"
          className="w-full"
          size="md"
        >
          <Trophy className="h-3.5 w-3.5 text-brass" />
          {event.status === "Published" ? "View Published Results" : "Check Results Status"}
        </ButtonLink>
      </div>
    </Card>
  );

  return (
    <PublicShell>
      <PageTransition>
        <section className="bg-paper-soft border-b border-stone">
          <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-12 sm:py-16">
            <Link
              href="/events"
              className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ash hover:text-ink mb-6 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Events
            </Link>

            <div className="flex flex-wrap items-center gap-2.5 mb-4">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-vermilion font-semibold">
                {event.docketCode}
              </span>
              <span className="text-stone-strong">·</span>
              <StatusBadge status={event.status} />
            </div>

            <h1 className="font-editorial text-4xl sm:text-6xl font-semibold text-ink tracking-[-0.03em] leading-[1.03] max-w-4xl">
              {event.name}
            </h1>
            <p className="text-base sm:text-lg text-umber mt-4 max-w-2xl leading-relaxed">
              {event.tagline}
            </p>

            <div className="flex flex-wrap items-center gap-6 mt-7 text-xs text-umber">
              <span className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-vermilion" />
                {event.dates.eventStart ? formatDateTime(event.dates.eventStart, event.timezone) : "Dates to be announced"}
              </span>
              <span className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-vermilion" />
                {formatEventLocation(event.location, event.format)}
              </span>
              <span className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-vermilion" />
                {event.tracks.length} competition {event.tracks.length === 1 ? "track" : "tracks"}
              </span>
            </div>

            <nav
              aria-label="Event sections"
              className="flex flex-wrap gap-5 mt-8 pt-5 border-t border-stone text-xs font-mono uppercase tracking-[0.1em] text-umber"
            >
              {[
                { href: "#overview", label: "Overview" },
                { href: "#tracks", label: "Tracks" },
                { href: "#schedule", label: "Schedule" },
                { href: "#prizes", label: "Prizes" },
                { href: "#rules", label: "Rules & FAQ" },
              ].map((anchor) => (
                <a
                  key={anchor.href}
                  href={anchor.href}
                  className="hover:text-vermilion transition-colors"
                >
                  {anchor.label}
                </a>
              ))}
            </nav>
          </div>
        </section>

        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:hidden">{RegistrationPanel}</div>

          <div className="lg:col-span-8 space-y-14">
            <section id="overview" className="scroll-mt-24 space-y-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-vermilion">
                01 · Overview
              </p>
              <h2 className="font-editorial text-3xl font-semibold text-ink tracking-[-0.02em]">
                About {event.name}
              </h2>
              <p className="text-base text-umber leading-[1.7]">{event.description}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3">
                <Card className="p-5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-1.5">
                    Eligibility
                  </p>
                  <p className="text-sm text-ink leading-relaxed">{event.rules?.eligibility?.trim() || "Eligibility details will be published by the organizer."}</p>
                </Card>
                <Card className="p-5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-1.5">
                    Judging Guarantee
                  </p>
                  <p className="text-sm text-ink leading-relaxed flex items-start gap-2">
                    <ShieldCheck className="h-4 w-4 text-pine mt-0.5 shrink-0" />
                    {event.rules ? "Independent blind review by " + event.rules.judgesRequiredPerProject + " assigned judges with transparent post-reveal comparisons." : "Judging configuration will be published by the organizer."}
                  </p>
                </Card>
              </div>
            </section>

            <section id="tracks" className="scroll-mt-24 space-y-5">
              <div className="border-b border-stone pb-3">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-vermilion">
                  02 · Tracks
                </p>
                <h2 className="font-editorial text-3xl font-semibold text-ink tracking-[-0.02em] mt-1">
                  Competition Tracks
                </h2>
              </div>
              {event.tracks.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {event.tracks.map((track, idx) => (
                    <Card key={track.id} className="p-6 space-y-2.5">
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                        Track {String(idx + 1).padStart(2, "0")}
                      </span>
                      <h3 className="font-editorial text-xl font-semibold text-ink">
                        {track.name}
                      </h3>
                      <p className="text-sm text-umber leading-relaxed">{track.description}</p>
                      {track.instructions && (
                        <p className="text-xs text-ink/80 pt-2 border-t border-stone/70 leading-relaxed">
                          <strong className="font-semibold">Note:</strong> {track.instructions}
                        </p>
                      )}
                    </Card>
                  ))}
                </div>
              ) : (
                <EmptyState compact title="Tracks to be announced" description="The organizer has not published competition tracks yet." />
              )}
            </section>

            <section id="schedule" className="scroll-mt-24 space-y-5">
              <div className="border-b border-stone pb-3">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-vermilion">
                  03 · Schedule
                </p>
                <h2 className="font-editorial text-3xl font-semibold text-ink tracking-[-0.02em] mt-1">
                  Key Dates &amp; Cutoffs ({event.timezone})
                </h2>
              </div>
              {event.schedule.length > 0 ? (
                <div className="divide-y divide-stone border border-stone bg-ivory rounded-lg">
                  {event.schedule.map((item) => (
                    <div
                      key={item.id}
                      className="p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-start"
                    >
                      <div className="sm:col-span-4">
                        <span className="font-editorial italic text-vermilion mr-2">
                          {item.phase}.
                        </span>
                        <span className="font-mono text-[11px] text-ink">
                          {item.dateTime}
                        </span>
                      </div>
                      <div className="sm:col-span-8 space-y-1">
                        <h3 className="text-sm font-semibold text-ink">{item.title}</h3>
                        <p className="text-sm text-umber leading-relaxed">{item.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState compact title="Schedule to be announced" description="Key dates and deadlines will appear here once the organizer publishes them." />
              )}
            </section>

            <section id="prizes" className="scroll-mt-24 space-y-5">
              <div className="border-b border-stone pb-3">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-vermilion">
                  04 · Recognition
                </p>
                <h2 className="font-editorial text-3xl font-semibold text-ink tracking-[-0.02em] mt-1">
                  Prizes &amp; Distinctions
                </h2>
              </div>
              {event.prizes.length > 0 ? (
                <div className="divide-y divide-stone border border-stone bg-ivory rounded-lg">
                  {event.prizes.map((pz) => (
                    <div
                      key={pz.id}
                      className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="flex items-baseline gap-3">
                        <span className="font-editorial italic text-lg text-brass w-6">
                          {pz.rank}.
                        </span>
                        <div>
                          <p className="font-editorial text-xl font-semibold text-ink">
                            {pz.title}
                          </p>
                          {pz.notes && <p className="text-xs text-ash mt-0.5">{pz.notes}</p>}
                        </div>
                      </div>
                      <span className="font-mono text-base font-semibold text-ink font-tabular">
                        {pz.amount}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState compact title="Prizes to be announced" description="Prize details will appear here once the organizer publishes them." />
              )}
            </section>

            <section id="rules" className="scroll-mt-24 space-y-5">
              <div className="border-b border-stone pb-3">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-vermilion">
                  05 · Rules &amp; FAQ
                </p>
                <h2 className="font-editorial text-3xl font-semibold text-ink tracking-[-0.02em] mt-1">
                  Submission Policy &amp; Questions
                </h2>
              </div>

              {event.rules ? (
              <Card className="p-6 space-y-3 text-sm text-umber">
                <p>
                  <strong className="text-ink">Late submission policy:</strong>{" "}
                  {event.rules.latePolicy}
                </p>
                <p>
                  <strong className="text-ink">Accepted attachments:</strong>{" "}
                  {event.rules.acceptedFileTypes.join(", ")} (up to {event.rules.maxUploadSizeMb} MB each).
                </p>
                <p><strong className="text-ink">Tie-break process:</strong> If a tie affects final ranking, an organizer may initiate a separate, audited tie-break round.</p>
              </Card>
              ) : (
                <p className="text-sm text-ash">Submission rules will be published by the organizer.</p>
              )}

              {event.faqs.length > 0 ? (
              <div className="divide-y divide-stone border border-stone bg-ivory rounded-lg">
                {event.faqs.map((faq) => {
                  const open = openFaqId === faq.id;
                  return (
                    <div key={faq.id}>
                      <button
                        type="button"
                        onClick={() => setOpenFaqId(open ? null : faq.id)}
                        aria-expanded={open}
                        className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-paper-soft transition-colors"
                      >
                        <span className="text-sm font-semibold text-ink">{faq.question}</span>
                        <ChevronDown
                          className={`h-4 w-4 text-ash shrink-0 transition-transform ${
                            open ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      {open && (
                        <div className="px-5 pb-5 text-sm text-umber leading-relaxed">
                          {faq.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              ) : (
                <p className="text-sm text-ash">No additional questions have been published.</p>
              )}
            </section>

          </div>

          <aside className="hidden lg:block lg:col-span-4">
            <div className="sticky top-[92px]">{RegistrationPanel}</div>
          </aside>
        </div>
      </PageTransition>
    </PublicShell>
  );
}
