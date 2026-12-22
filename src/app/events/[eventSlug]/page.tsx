"use client";

import React, { useState } from "react";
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
  Users,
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
import { EmptyState } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { getEventBySlug } from "@/services/verdictService";
import { formatDateTime } from "@/lib/formatters";
import { useToast } from "@/components/ui/Toast";

export default function EventDetailsPage() {
  const params = useParams<{ eventSlug: string }>();
  const router = useRouter();
  const { pushToast } = useToast();
  const { state, currentUser, currentRole, selectEvent, joinEventAsParticipant } = useVerdict();
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  const event = getEventBySlug(state, params?.eventSlug ?? "");

  if (!event) {
    return (
      <PublicShell>
        <div className="max-w-3xl mx-auto px-5 py-20">
          <EmptyState
            title="Event not found"
            description="No hackathon matches this address. Explore all listed events to continue."
            action={<ButtonLink href="/events">Explore Events</ButtonLink>}
          />
        </div>
      </PublicShell>
    );
  }

  const registrationOpen =
    event.status === "Registration Open" || event.status === "Submission Open";

  const handleJoinAction = () => {
    selectEvent(event.id);
    if (!currentUser) {
      router.push("/register");
      return;
    }
    if (currentRole === "organizer") {
      router.push("/organizer/dashboard");
      return;
    }
    if (currentRole === "judge") {
      router.push("/judge/dashboard");
      return;
    }
    joinEventAsParticipant(event.id);
    pushToast(`Entered ${event.name}`, "Opening your Mission Scrolls dashboard.", "success");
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
            ? "Create a participant account, form your team, and prepare your submission inside Mission Scrolls."
            : event.status === "Published"
            ? "Judging is closed and the verified leaderboard is now public."
            : "Registration has closed for this cycle. You can still inspect event rules, schedule, and results status."}
        </p>
      </div>

      {event.status !== "Published" && event.status !== "Archived" && (
        <Countdown
          targetIso={event.dates.submissionDeadline}
          timezone={event.timezone}
          label="Submission Deadline"
        />
      )}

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
        {/* Event Hero */}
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
                {formatDateTime(event.dates.eventStart, event.timezone)}
              </span>
              <span className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-vermilion" />
                {event.location} ({event.format})
              </span>
              <span className="flex items-center gap-2">
                <Users className="h-4 w-4 text-vermilion" />
                {event.participantCount} registered participants
              </span>
            </div>

            {/* Section anchor links */}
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

        {/* Main Content + Desktop Sticky Panel */}
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Mobile top registration summary */}
          <div className="lg:hidden">{RegistrationPanel}</div>

          <div className="lg:col-span-8 space-y-14">
            {/* Overview */}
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
                  <p className="text-sm text-ink leading-relaxed">{event.rules.eligibility}</p>
                </Card>
                <Card className="p-5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-1.5">
                    Judging Guarantee
                  </p>
                  <p className="text-sm text-ink leading-relaxed flex items-start gap-2">
                    <ShieldCheck className="h-4 w-4 text-pine mt-0.5 shrink-0" />
                    Independent blind review by {event.rules.judgesRequiredPerProject} assigned
                    judges with transparent post-reveal comparisons.
                  </p>
                </Card>
              </div>
            </section>

            {/* Tracks */}
            <section id="tracks" className="scroll-mt-24 space-y-5">
              <div className="border-b border-stone pb-3">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-vermilion">
                  02 · Tracks
                </p>
                <h2 className="font-editorial text-3xl font-semibold text-ink tracking-[-0.02em] mt-1">
                  Competition Tracks
                </h2>
              </div>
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
            </section>

            {/* Schedule */}
            <section id="schedule" className="scroll-mt-24 space-y-5">
              <div className="border-b border-stone pb-3">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-vermilion">
                  03 · Schedule
                </p>
                <h2 className="font-editorial text-3xl font-semibold text-ink tracking-[-0.02em] mt-1">
                  Key Dates &amp; Cutoffs ({event.timezone})
                </h2>
              </div>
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
            </section>

            {/* Prizes */}
            <section id="prizes" className="scroll-mt-24 space-y-5">
              <div className="border-b border-stone pb-3">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-vermilion">
                  04 · Recognition
                </p>
                <h2 className="font-editorial text-3xl font-semibold text-ink tracking-[-0.02em] mt-1">
                  Prizes &amp; Distinctions
                </h2>
              </div>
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
            </section>

            {/* Rules & FAQ */}
            <section id="rules" className="scroll-mt-24 space-y-5">
              <div className="border-b border-stone pb-3">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-vermilion">
                  05 · Rules &amp; FAQ
                </p>
                <h2 className="font-editorial text-3xl font-semibold text-ink tracking-[-0.02em] mt-1">
                  Submission Policy &amp; Questions
                </h2>
              </div>

              <Card className="p-6 space-y-3 text-sm text-umber">
                <p>
                  <strong className="text-ink">Late submission policy:</strong>{" "}
                  {event.rules.latePolicy}
                </p>
                <p>
                  <strong className="text-ink">Accepted attachments:</strong>{" "}
                  {event.rules.acceptedFileTypes.join(", ")} (up to {event.rules.maxUploadSizeMb} MB each).
                </p>
                <p>
                  <strong className="text-ink">Tie-break order:</strong>{" "}
                  {event.rules.tieBreakOrder.join(" → ")}.
                </p>
              </Card>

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
            </section>

            {/* Mobile bottom CTA */}
            <div className="lg:hidden pt-4">{RegistrationPanel}</div>
          </div>

          {/* Desktop sticky sidebar */}
          <aside className="hidden lg:block lg:col-span-4">
            <div className="sticky top-[92px]">{RegistrationPanel}</div>
          </aside>
        </div>
      </PageTransition>
    </PublicShell>
  );
}
