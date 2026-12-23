"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  FileText,
  Gavel,
  LayoutDashboard,
  Lock,
  Scale,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import { PublicShell } from "@/components/layout/PublicShell";
import { ButtonLink, StatusBadge } from "@/components/ui/Primitives";
import {
  AnimatedMetric,
  ParallaxDocket,
  ScrollReveal,
  StaggerGroup,
  StaggerItem,
} from "@/components/ui/Motion";
import { LandingInsightsShowcase } from "@/components/features/LandingInsightsShowcase";
import { useVerdict } from "@/context/VerdictContext";
import { cn, formatShortDate } from "@/lib/formatters";

const HERO_STAGES = [
  {
    id: "submit",
    step: "01",
    label: "Submit",
    workspace: "Mission Scrolls",
    accent: "text-pine bg-pine-soft border-pine-border",
    headline: "Structured team dossier locked on time.",
    detail:
      "Teams form via invite code, save drafts across five guided steps, attach diagrams, and confirm disclosures before receiving an immutable receipt.",
    meta: "Deadline enforced · Reopenings logged",
  },
  {
    id: "blind",
    step: "02",
    label: "Blind Review",
    workspace: "Review Chamber",
    accent: "text-ink bg-bone border-stone-strong",
    headline: "Independent sessions with zero peer visibility.",
    detail:
      "Assigned reviewers inspect project evidence inside a focused split workspace. No other reviewer’s opinion is visible while evaluation is active.",
    meta: "Assignment-only guard · Conflict recusal",
  },
  {
    id: "reveal",
    step: "03",
    label: "Insights",
    workspace: "Evaluation Insights",
    accent: "text-verdigris bg-verdigris-soft border-verdigris-border",
    headline: "Multiple perspectives kept side by side.",
    detail:
      "After close, diverse viewpoints and written rationale appear together neutrally—never hidden behind silent averages or automated bias flags.",
    meta: "Human judgement · Zero forced consensus",
  },
  {
    id: "publish",
    step: "04",
    label: "Publish",
    workspace: "Hall of Champions",
    accent: "text-brass bg-brass-soft border-brass-border",
    headline: "Public release only after organizer sign-off.",
    detail:
      "Hosts verify readiness, record tie-break confirmations, withhold private notes, and unlock a permanent public results page.",
    meta: "Recorded timestamp · Audit preserved",
  },
] as const;

export default function LandingPage() {
  const { events, loadingEvents } = useVerdict();
  const [heroStageId, setHeroStageId] = useState<(typeof HERO_STAGES)[number]["id"]>("submit");
  const featuredEvents = events.filter((e) => e.featured);
  const publishedEvent = events.find((e) => e.status === "Published");
  const activeHeroStage =
    HERO_STAGES.find((s) => s.id === heroStageId) ?? HERO_STAGES[0];

  const steps = [
    {
      num: "01",
      title: "Configure the Charter",
      detail:
        "Organizers lock dates, tracks, team-size rules, disclosures, and a weighted rubric totaling exactly 100% before judging begins.",
    },
    {
      num: "02",
      title: "Submit via Mission Scrolls",
      detail:
        "Teams collaborate in a calm five-step submission wizard, save drafts freely, preview exactly what judges see, and collect a locked receipt.",
    },
    {
      num: "03",
      title: "Review Independently",
      detail:
        "Judges work strictly through assigned dossiers inside the Review Chamber. Peer activity remains concealed until reveal is approved.",
    },
    {
      num: "04",
      title: "Verify, Approve & Release",
      detail:
        "Evaluation Insights preserves every rationale neutrally. Organizers verify ties, record decisions, and publish the Hall of Champions.",
    },
  ];

  const workspaces = [
    {
      role: "Participant",
      name: "Mission Scrolls",
      accent: "border-t-pine",
      tagColor: "text-pine",
      icon: FileText,
      headline: "Your Work Deserves to Be Seen.",
      copy:
        "Form a team with an invite code, follow clear submission checklists, track live event cutoffs, and verify your exact locked receipt.",
      points: [
        "Five-step saved submission wizard",
        "Exact judge-facing preview",
        "Clear deadline & reopening history",
      ],
      cta: "Explore open events",
      href: "/events",
    },
    {
      role: "Judge",
      name: "Review Chamber",
      accent: "border-t-ink",
      tagColor: "text-ink",
      icon: Gavel,
      headline: "Every Score Has a Reason.",
      copy:
        "Work through a quiet split-screen review desk. Inspect project evidence on the left, record evaluations on the right, and declare conflicts upfront.",
      points: [
        "Blind independent review",
        "Draft & locked submission states",
        "Post-reveal Evaluation Insights",
      ],
      cta: "Judge sign in",
      href: "/login",
    },
    {
      role: "Organizer",
      name: "Command Hall",
      accent: "border-t-vermilion",
      tagColor: "text-vermilion",
      icon: LayoutDashboard,
      headline: "Transparency Before the Verdict.",
      copy:
        "Run the entire lifecycle without spreadsheet drift. Manage panels, track progress, verify readiness, and approve public publication.",
      points: [
        "Conflict-aware manual assignments",
        "Recorded audit log & tie decisions",
        "Controlled leaderboard publishing",
      ],
      cta: "Host an event",
      href: "/login",
    },
  ];

  const marqueeItems = [
    "Mission Scrolls",
    "Review Chamber",
    "Command Hall",
    "Hall of Champions",
    "Blind Independent Review",
    "Evaluation Insights",
    "Recorded Audit Trails",
    "No AI Winners",
  ];

  return (
    <PublicShell useCurtain>
      {/* 1. MONUMENTAL EDITORIAL HERO */}
      <section className="relative bg-paper bg-architectural-grid border-b border-stone overflow-x-clip">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 pt-12 sm:pt-18 lg:pt-22 pb-16 sm:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-7 space-y-7">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="inline-flex items-center gap-2.5 border border-stone-strong bg-ivory px-3.5 py-1.5 rounded-full shadow-2xs"
              >
                <span className="h-2 w-2 rounded-full bg-vermilion animate-seal-pulse shrink-0" />
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink font-semibold">
                  Transparent &amp; Secure Judgement
                </span>
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
                className="font-editorial font-semibold text-ink tracking-[-0.035em] leading-[0.98] text-[clamp(3rem,6.5vw,5.6rem)]"
              >
                Every Project Deserves a{" "}
                <em className="italic font-medium text-vermilion">Fair Verdict.</em>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
                className="text-base sm:text-lg text-umber leading-[1.6] max-w-xl"
              >
                The centralized hackathon platform connecting structured team
                submissions, independent blind review, neutral Evaluation Insights,
                and organizer-approved leaderboards—inside one auditable record.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-wrap items-center gap-3 pt-1"
              >
                <ButtonLink href="/events" size="lg">
                  Explore Events
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </ButtonLink>
                <ButtonLink href="/login" variant="secondary" size="lg">
                  Host / Sign In
                </ButtonLink>
                {publishedEvent && (
                  <Link
                    href={`/events/${publishedEvent.slug}/results`}
                    className="editorial-link text-sm font-medium text-umber hover:text-ink px-2 py-2 transition-colors"
                  >
                    <Trophy className="h-3.5 w-3.5 text-brass" />
                    Published Results
                  </Link>
                )}
              </motion.div>
            </div>

            {/* Right Interactive Chamber Lifecycle Console (No raw judge scoring) */}
            <ParallaxDocket distance={18} className="lg:col-span-5">
              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.62, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="bg-ivory border border-ink rounded-2xl overflow-hidden shadow-[10px_10px_0px_0px_#ECE6D9,10px_10px_0px_1px_#141210] transition-transform duration-300 hover:-translate-y-1"
              >
                {/* Chamber bar */}
                <div className="px-5 py-3.5 bg-chamber text-paper flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-brass-bright animate-seal-pulse" />
                    Chamber Flow · Live Blueprint
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-stone">
                    <Lock className="h-3 w-3 text-brass-bright" />
                    Verified
                  </span>
                </div>

                {/* Interactive stage selector pills */}
                <div
                  role="tablist"
                  aria-label="Hackathon lifecycle stages"
                  className="grid grid-cols-4 gap-1 p-2 bg-paper-soft border-b border-stone"
                >
                  {HERO_STAGES.map((stage) => {
                    const active = stage.id === heroStageId;
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setHeroStageId(stage.id)}
                        className={cn(
                          "relative px-2 py-2 rounded-lg text-center transition-all duration-200 cursor-pointer",
                          active ? "text-paper" : "text-umber hover:text-ink hover:bg-bone/70"
                        )}
                      >
                        {active && (
                          <motion.span
                            layoutId="hero-stage-pill"
                            className="absolute inset-0 bg-ink rounded-lg"
                            transition={{ type: "spring", stiffness: 360, damping: 30 }}
                          />
                        )}
                        <span className="relative z-10 block font-mono text-[9px] opacity-70">
                          {stage.step}
                        </span>
                        <span className="relative z-10 block text-[11px] font-semibold leading-tight mt-0.5 truncate">
                          {stage.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Animated stage body */}
                <div className="p-6 min-h-[228px] flex flex-col justify-between">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeHeroStage.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 border rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em]",
                            activeHeroStage.accent
                          )}
                        >
                          {activeHeroStage.workspace}
                        </span>
                        <span className="font-mono text-[10px] text-ash">
                          Stage {activeHeroStage.step} / 04
                        </span>
                      </div>

                      <div className="space-y-2">
                        <h2 className="font-editorial text-2xl font-semibold text-ink tracking-[-0.02em] leading-snug">
                          {activeHeroStage.headline}
                        </h2>
                        <p className="text-sm text-umber leading-relaxed">
                          {activeHeroStage.detail}
                        </p>
                      </div>
                    </motion.div>
                  </AnimatePresence>

                  <div className="mt-6 pt-3.5 border-t border-stone flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-ink font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5 text-pine shrink-0" />
                      {activeHeroStage.meta}
                    </span>
                    <Link
                      href="#transparency"
                      className="font-mono uppercase tracking-[0.08em] text-vermilion hover:text-ink transition-colors shrink-0 font-semibold"
                    >
                      Explore →
                    </Link>
                  </div>
                </div>
              </motion.div>
            </ParallaxDocket>
          </div>
        </div>

        {/* Architectural Animated Metric Strip */}
        <div className="border-t border-stone bg-ivory/85">
          <div className="max-w-[1360px] mx-auto px-5 sm:px-8 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-stone">
            {[
              { value: 3, pad: 2, suffix: "", label: "Authenticated Workspaces", sub: "Participant · Judge · Organizer" },
              { value: 100, pad: 0, suffix: "%", label: "Auditable Event Chain", sub: "Setup through published ranks" },
              { value: 0, pad: 0, suffix: "", label: "Automated Bias Flags", sub: "Disagreement is never an error" },
              { value: 1, pad: 0, suffix: "", label: "Single Source of Truth", sub: "One chamber, zero spreadsheet drift" },
            ].map((item) => (
              <div
                key={item.label}
                className="group py-5 px-4 sm:px-6 first:pl-0 transition-colors hover:bg-paper-soft"
              >
                <p className="font-editorial text-2xl sm:text-3xl font-semibold text-ink font-tabular leading-none group-hover:text-vermilion transition-colors">
                  <AnimatedMetric value={item.value} pad={item.pad} suffix={item.suffix} />
                </p>
                <p className="text-xs font-semibold text-ink mt-2">{item.label}</p>
                <p className="text-[11px] text-ash mt-0.5">{item.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Subtle Hover-Pausable Editorial Marquee */}
      <div
        aria-hidden="true"
        className="marquee-wrap bg-chamber text-stone/85 border-b border-chamber-rule py-3 overflow-hidden select-none"
      >
        <div className="animate-marquee items-center gap-8 font-mono text-[11px] uppercase tracking-[0.2em]">
          {[...marqueeItems, ...marqueeItems].map((word, idx) => (
            <span key={`${word}-${idx}`} className="inline-flex items-center gap-8 whitespace-nowrap">
              <span className="hover:text-paper transition-colors">{word}</span>
              <span className="h-1.5 w-1.5 rounded-full bg-vermilion" />
            </span>
          ))}
        </div>
      </div>

      {/* 2. HIGH-CONTRAST CHAMBER THESIS BAND */}
      <section className="bg-chamber text-paper bg-chamber-grid chamber-grain border-b border-chamber-rule">
        <div className="relative z-10 max-w-[1360px] mx-auto px-5 sm:px-8 py-20 sm:py-26">
          <ScrollReveal>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-14 border-b border-chamber-rule">
              <div className="lg:col-span-4">
                <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-brass-bright">
                  Why VERDICT Exists
                </p>
              </div>
              <div className="lg:col-span-8">
                <h2 className="font-editorial text-3xl sm:text-5xl font-medium tracking-[-0.025em] leading-[1.08] text-paper">
                  Hackathons fail when trust breaks between submission and stage.
                </h2>
              </div>
            </div>
          </ScrollReveal>

          <StaggerGroup className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-chamber-rule pt-2">
            {[
              {
                roman: "I",
                heading: "No more scattered forms",
                body: "Deadlines, tracks, team invites, repositories, and disclosures belong inside one structured dossier—never five spreadsheets and a chat thread.",
              },
              {
                roman: "II",
                heading: "No premature peer influence",
                body: "Reviewers evaluate independently inside the Review Chamber. Another perspective cannot shape yours before the judging round closes.",
              },
              {
                roman: "III",
                heading: "No silent erasure",
                body: "Real panels see different strengths and risks. VERDICT preserves every written rationale neutrally instead of hiding dissent or auto-flagging people.",
              },
            ].map((item) => (
              <StaggerItem
                key={item.roman}
                className="group py-8 md:py-10 md:px-8 md:first:pl-0 md:last:pr-0 space-y-3 transition-colors hover:bg-chamber-elevated/45"
              >
                <span className="font-editorial text-xl text-vermilion italic inline-block transition-transform duration-200 group-hover:translate-x-1">
                  {item.roman}.
                </span>
                <h3 className="font-editorial text-2xl font-medium text-paper group-hover:text-brass-bright transition-colors">
                  {item.heading}
                </h3>
                <p className="text-sm text-stone/85 leading-relaxed">{item.body}</p>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </section>

      {/* 3. FEATURED EVENTS */}
      <section className="bg-paper border-b border-stone">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-20 sm:py-26">
          <ScrollReveal>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-stone">
              <div className="space-y-2">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-vermilion">
                  Active Dockets
                </p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-ink tracking-[-0.025em]">
                  Featured Hackathons
                </h2>
              </div>
              <ButtonLink href="/events" variant="secondary" size="sm">
                View All Events
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </ButtonLink>
            </div>
          </ScrollReveal>

          <div className="divide-y divide-stone border-b border-stone">
            {loadingEvents ? (
              <p className="py-10 text-center text-sm text-ash">Loading featured events…</p>
            ) : featuredEvents.length === 0 ? (
              <p className="py-10 text-center text-sm text-ash">No featured events are currently listed.</p>
            ) : featuredEvents.map((evt, idx) => (
              <ScrollReveal key={evt.id} delay={idx * 0.07}>
                <article className="py-9 px-4 -mx-4 rounded-2xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-center group transition-all duration-250 hover:bg-ivory hover:shadow-[0_14px_34px_-22px_rgba(20,18,16,0.25)]">
                  <div className="lg:col-span-2 space-y-2">
                    <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ash">
                      {evt.docketCode}
                    </p>
                    <StatusBadge status={evt.status} />
                  </div>
                  <div className="lg:col-span-6 space-y-2">
                    <Link
                      href={`/events/${evt.slug}`}
                      className="font-editorial text-2xl sm:text-3xl font-semibold text-ink group-hover:text-vermilion transition-colors tracking-[-0.02em] block"
                    >
                      {evt.name}
                    </Link>
                    <p className="text-sm text-umber leading-relaxed max-w-xl">
                      {evt.tagline}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {evt.tracks.map((t) => (
                        <span
                          key={t.id}
                          className="font-mono text-[10px] uppercase tracking-[0.08em] text-umber bg-bone group-hover:bg-paper-soft border border-transparent group-hover:border-stone px-2.5 py-0.5 rounded-full transition-colors"
                        >
                          {t.name}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="lg:col-span-2 text-xs text-umber space-y-1">
                    <p className="font-medium text-ink">{evt.location}</p>
                    <p>{evt.eventStart ? formatShortDate(evt.eventStart) : "Dates to be announced"}</p>
                    <p className="font-mono text-[11px] text-ash">
                      {evt.tracks.length} tracks
                    </p>
                  </div>
                  <div className="lg:col-span-2 flex flex-wrap lg:flex-col lg:items-end gap-2">
                    <ButtonLink href={`/events/${evt.slug}`} size="sm">
                      Event Details
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </ButtonLink>
                    {evt.status === "Published" && (
                      <Link
                        href={`/events/${evt.slug}/results`}
                        className="editorial-link font-mono text-[10px] uppercase tracking-[0.1em] text-pine"
                      >
                        View Results →
                      </Link>
                    )}
                  </div>
                </article>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 4. INSIDE THE CHAMBER — INTERACTIVE ARCHITECTURE EXPLORER */}
      <section
        id="transparency"
        className="bg-paper-soft border-b border-stone scroll-mt-20"
      >
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-20 sm:py-28 space-y-12">
          <ScrollReveal>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
              <div className="lg:col-span-7 space-y-3">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-vermilion">
                  Chamber Architecture
                </p>
                <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-ink tracking-[-0.03em] leading-[1.05]">
                  Built for{" "}
                  <em className="italic font-medium">Clarity &amp; Trust.</em>
                </h2>
              </div>
              <div className="lg:col-span-5">
                <p className="text-sm sm:text-base text-umber leading-relaxed">
                  Explore how submissions stay organized, reviews stay isolated,
                  diverse perspectives remain respected, and public releases stay
                  strictly gated behind organizer approval.
                </p>
              </div>
            </div>
          </ScrollReveal>

          <ScrollReveal delay={0.08}>
            <LandingInsightsShowcase />
          </ScrollReveal>
        </div>
      </section>

      {/* 5. HOW IT WORKS */}
      <section id="how-it-works" className="bg-paper border-b border-stone scroll-mt-20">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-20 sm:py-26 space-y-12">
          <ScrollReveal>
            <div className="max-w-2xl space-y-2.5">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-vermilion">
                Lifecycle Sequence
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-ink tracking-[-0.025em]">
                From registration to verified leaderboard in four acts.
              </h2>
            </div>
          </ScrollReveal>

          <StaggerGroup className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {steps.map((step) => (
              <StaggerItem key={step.num}>
                <div className="lift-card group h-full bg-ivory border border-stone rounded-2xl p-7 flex flex-col justify-between min-h-[245px]">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-vermilion bg-vermilion-soft border border-vermilion-border px-2.5 py-1 rounded-full tracking-[0.08em]">
                      {step.num}
                    </span>
                    <span className="h-[1.5px] w-8 bg-stone-strong group-hover:w-14 group-hover:bg-vermilion transition-all duration-300 rounded-full" />
                  </div>
                  <div className="space-y-2.5 pt-10">
                    <h3 className="font-editorial text-xl font-semibold text-ink group-hover:text-vermilion transition-colors">
                      {step.title}
                    </h3>
                    <p className="text-sm text-umber leading-relaxed">{step.detail}</p>
                  </div>
                </div>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </section>

      {/* 6. THREE WORKSPACES */}
      <section className="bg-paper-soft border-b border-stone">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-20 sm:py-26 space-y-12">
          <ScrollReveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-vermilion">
                  Three Authenticated Roles
                </p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-ink tracking-[-0.025em]">
                  Built around the people who actually run the event.
                </h2>
              </div>
              <p className="text-xs font-mono uppercase tracking-[0.1em] text-ash flex items-center gap-2 bg-ivory border border-stone px-3 py-1.5 rounded-full">
                <ShieldCheck className="h-4 w-4 text-pine" />
                No mentor or visitor accounts in v1
              </p>
            </div>
          </ScrollReveal>

          <StaggerGroup className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {workspaces.map((ws) => {
              const Icon = ws.icon;
              return (
                <StaggerItem key={ws.name}>
                  <div
                    className={`lift-card group h-full flex flex-col justify-between bg-ivory border border-stone border-t-[3px] ${ws.accent} p-7 rounded-2xl`}
                  >
                    <div className="space-y-5">
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-mono text-[10px] uppercase tracking-[0.16em] font-semibold ${ws.tagColor}`}
                        >
                          {ws.role} · {ws.name}
                        </span>
                        <span className="h-9 w-9 rounded-xl bg-paper-soft border border-stone flex items-center justify-center transition-all duration-200 group-hover:bg-ink group-hover:border-ink group-hover:text-paper text-ash">
                          <Icon className="h-4 w-4" />
                        </span>
                      </div>
                      <h3 className="font-editorial text-2xl font-semibold text-ink tracking-[-0.02em] leading-snug">
                        {ws.headline}
                      </h3>
                      <p className="text-sm text-umber leading-relaxed">{ws.copy}</p>
                      <ul className="space-y-2 pt-3 border-t border-stone/70 text-xs text-ink">
                        {ws.points.map((pt) => (
                          <li key={pt} className="flex items-center gap-2.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-stone-strong group-hover:bg-vermilion transition-colors shrink-0" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <Link
                      href={ws.href}
                      className="editorial-link mt-8 self-start text-xs font-semibold uppercase tracking-[0.1em] font-mono text-ink hover:text-vermilion transition-colors"
                    >
                      {ws.cta}
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                    </Link>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        </div>
      </section>

      {/* 7. FINAL CALL TO ACTION — Bottom edge lifts to reveal curtain footer */}
      <section className="bg-paper">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-24 sm:py-32 text-center">
          <ScrollReveal className="max-w-3xl mx-auto space-y-7">
            <div className="inline-flex items-center justify-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-vermilion bg-vermilion-soft border border-vermilion-border px-3.5 py-1.5 rounded-full">
              <Scale className="h-3.5 w-3.5" />
              Transparency Before the Verdict
            </div>
            <h2 className="font-editorial text-4xl sm:text-6xl font-semibold text-ink tracking-[-0.03em] leading-[1.02]">
              Ready to run judging people can actually{" "}
              <em className="italic font-medium text-vermilion">trust?</em>
            </h2>
            <p className="text-base text-umber max-w-xl mx-auto leading-relaxed">
              Explore active hackathons, inspect a live Hall of Champions, or step into
              Participant, Judge, and Organizer workspaces using the built-in sample data.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <ButtonLink href="/events" size="lg">
                Explore Events
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </ButtonLink>
              <ButtonLink href="/register" variant="secondary" size="lg">
                Register as Participant
              </ButtonLink>
            </div>
          </ScrollReveal>
        </div>
      </section>
    </PublicShell>
  );
}
