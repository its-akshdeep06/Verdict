"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { PublicShell } from "@/components/layout/PublicShell";
import { VerdictIntro } from "@/components/motion/VerdictIntro";
import { SplitReveal } from "@/components/motion/SplitReveal";
import { Magnet } from "@/components/motion/Magnet";
import { ButtonLink, StatusBadge } from "@/components/ui/Primitives";
import { Skeleton } from "@/components/ui/DataDisplay";
import { gsap, useGSAP } from "@/lib/gsap";
import { useVerdict } from "@/context/VerdictContext";
import { cn, formatShortDate } from "@/lib/formatters";
import { SHOWCASE_EVENTS } from "@/lib/showcaseEvents";

const WORKFLOW_STAGES = [
  {
    number: "01",
    id: "submissions",
    title: "Structured submissions",
    summary:
      "Teams form by invitation or join code, save drafts against server-enforced deadlines, and preview the exact dossier reviewers receive before final submission.",
    rules: [
      {
        label: "Ownership",
        value: "Only the team leader edits or submits; teammates review in read-only mode.",
      },
      {
        label: "Deadlines",
        value: "Server clock enforces lock time. Reopenings require an audited organizer reason.",
      },
      {
        label: "Judge preview",
        value: "Teams inspect the exact layout reviewers see before locking.",
      },
    ],
  },
  {
    number: "02",
    id: "blind-review",
    title: "Independent blind review",
    summary:
      "Judges see only the projects assigned to them and score against the event rubric without seeing other reviewers' marks or notes during the judging window.",
    rules: [
      {
        label: "Scope",
        value: "Assignment-only access enforced by Supabase row-level security policies.",
      },
      {
        label: "Conflicts",
        value: "Reviewers declare conflicts of interest upfront before scoring opens.",
      },
      {
        label: "Drafts",
        value: "Partial scores stay private until final submission and never affect rankings.",
      },
    ],
  },
  {
    number: "03",
    id: "viewpoints",
    title: "Every viewpoint preserved",
    summary:
      "When judges score differently, Verdict does not flag or penalize the outlier. After reveal, every score and written reason appears side by side so the panel can weigh what one reviewer spotted that others missed.",
    rules: [
      {
        label: "Neutral reading",
        value: "Describes spread neutrally without calling any judge biased or wrong.",
      },
      {
        label: "Immutable originals",
        value: "Authorized revisions keep the original submitted score alongside the reason.",
      },
      {
        label: "Weighted math",
        value: "Full precision is retained during ranking and rounded to one decimal for display.",
      },
    ],
  },
  {
    number: "04",
    id: "publication",
    title: "Verified publication",
    summary:
      "Organizers confirm review coverage, run audited tie-break rounds if totals match, and sign off before the public leaderboard opens.",
    rules: [
      {
        label: "Readiness gates",
        value: "Rubric weights must sum to 100 with required reviews complete or exempted.",
      },
      {
        label: "Tie-breaks",
        value: "Exact ties trigger an explicit, logged tie-break round rather than hidden rules.",
      },
      {
        label: "Public boundary",
        value: "Published snapshots exclude drafts, private judge notes, and internal memos.",
      },
    ],
  },
] as const;

const WORKSPACES = [
  {
    name: "Participant Workspace",
    description:
      "Create a team, invite teammates, save project drafts, and track submission status.",
    action: "Create account",
    href: "/register",
  },
  {
    name: "Judge Workspace",
    description:
      "Accept an event invitation, open assigned entries, declare conflicts, and submit scores.",
    action: "Sign in as judge",
    href: "/login",
  },
  {
    name: "Organizer Workspace",
    description:
      "Configure schedules, tracks, and rubrics, assign reviewers, review insights, and publish results.",
    action: "Sign in to host",
    href: "/login",
  },
] as const;

export default function LandingPage() {
  const { publicEvents: events, loadingEvents } = useVerdict();
  const pageRef = useRef<HTMLDivElement>(null);
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [heroReady, setHeroReady] = useState(false);
  const displayEvents = events.length > 0 ? events : SHOWCASE_EVENTS;
  const publishedEvent = displayEvents.find((e) => e.status === "Published");

  useGSAP(
    () => {
      if (typeof window === "undefined") return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
      }

      const copy = pageRef.current?.querySelectorAll("[data-hero-copy]");
      const ctas = pageRef.current?.querySelectorAll("[data-hero-cta]");
      const frame = pageRef.current?.querySelectorAll("[data-hero-frame]");
      const heroRows = pageRef.current?.querySelectorAll("[data-hero-row]");

      if (!heroReady) {
        if (copy?.length) gsap.set(copy, { opacity: 0, y: 20 });
        if (ctas?.length) gsap.set(ctas, { opacity: 0, y: 16 });
        if (frame?.length) gsap.set(frame, { opacity: 0, y: 26 });
        if (heroRows?.length) gsap.set(heroRows, { opacity: 0, y: 12 });
        return;
      }

      const tl = gsap.timeline();
      if (copy?.length) {
        tl.to(
          copy,
          {
            opacity: 1,
            y: 0,
            duration: 0.44,
            ease: "power3.out",
            clearProps: "transform,opacity",
          },
          0.17
        );
      }
      if (ctas?.length) {
        tl.to(
          ctas,
          {
            opacity: 1,
            y: 0,
            duration: 0.38,
            stagger: 0.05,
            ease: "power3.out",
            clearProps: "transform,opacity",
          },
          0.24
        );
      }
      if (frame?.length) {
        tl.to(
          frame,
          {
            opacity: 1,
            y: 0,
            duration: 0.5,
            ease: "power3.out",
            clearProps: "transform,opacity",
          },
          0.32
        );
      }
      if (heroRows?.length) {
        tl.to(
          heroRows,
          {
            opacity: 1,
            y: 0,
            duration: 0.34,
            stagger: 0.038,
            ease: "power3.out",
            clearProps: "transform,opacity",
          },
          0.4
        );
      }
    },
    { scope: pageRef, dependencies: [heroReady] }
  );

  useGSAP(
    () => {
      if (typeof window === "undefined") return;
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;

      const stagePanels =
        pageRef.current?.querySelectorAll<HTMLElement>("[data-stage-panel]") ??
        [];

      stagePanels.forEach((panel, idx) => {
        gsap.to(panel, {
          scrollTrigger: {
            trigger: panel,
            start: "top 58%",
            end: "bottom 42%",
            onEnter: () => setActiveStageIdx(idx),
            onEnterBack: () => setActiveStageIdx(idx),
          },
        });

        if (!reduced) {
          gsap.from(panel, {
            y: 28,
            opacity: 0.01,
            duration: 0.65,
            ease: "power3.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: panel,
              start: "top 86%",
              once: true,
            },
          });
        }
      });

      if (!reduced) {
        const rows = pageRef.current?.querySelectorAll("[data-reveal-row]");
        rows?.forEach((row) => {
          gsap.from(row, {
            y: 18,
            opacity: 0.01,
            duration: 0.55,
            ease: "power3.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: row,
              start: "top 88%",
              once: true,
            },
          });
        });
      }
    },
    { scope: pageRef }
  );

  const jumpToStage = (idx: number) => {
    const target = pageRef.current?.querySelectorAll<HTMLElement>(
      "[data-stage-panel]"
    )[idx];
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  return (
    <PublicShell>
      <VerdictIntro onRevealStart={() => setHeroReady(true)} />

      <div ref={pageRef}>
        {/* Hero + Live Event Directory Frame */}
        <section className="max-w-[1360px] mx-auto px-5 sm:px-8 pt-14 sm:pt-20 lg:pt-24 pb-24 sm:pb-32 lg:pb-36">
          <div className="max-w-5xl space-y-6 sm:space-y-7">
            <SplitReveal
              text="Every perspective, before the verdict"
              as="h1"
              trigger="mount"
              ready={heroReady}
              delay={0.05}
              stagger={0.032}
              duration={0.56}
              className="font-display font-semibold text-ink tracking-[-0.04em] leading-[0.94] text-[clamp(2.8rem,6.4vw,5.8rem)]"
            />

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pt-1">
              <p
                data-hero-copy
                className="text-[17px] sm:text-[19px] text-umber leading-[1.52] max-w-[46ch]"
              >
                Collect team submissions, run blind reviews, and surface every
                judge&apos;s reasoning before publishing results.
              </p>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <div data-hero-cta>
                  <Magnet strength={0.18}>
                    <ButtonLink href="/events" size="lg">
                      Explore hackathons
                      <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                    </ButtonLink>
                  </Magnet>
                </div>
                <div data-hero-cta>
                  <Magnet strength={0.18}>
                    <ButtonLink href="/login" variant="secondary" size="lg">
                      Host an event
                    </ButtonLink>
                  </Magnet>
                </div>
                {publishedEvent && (
                  <div data-hero-cta>
                    <Link
                      href={`/events/${publishedEvent.slug}/results`}
                      className="inline-flex items-center text-sm font-medium text-umber hover:text-accent px-2 py-2 transition-colors"
                    >
                      Results
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div data-hero-frame className="mt-16 sm:mt-20">
            <div className="bg-ivory rounded-[20px] apple-shadow apple-shadow-hover overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-7 py-4 border-b border-stone bg-paper-soft">
                <h2 className="font-display text-[17px] sm:text-[18px] font-semibold tracking-[-0.02em] text-ink">
                  Live hackathons
                </h2>
                <Link
                  href="/events"
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-umber hover:text-accent transition-colors"
                >
                  <span>View directory</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {loadingEvents && events.length === 0 ? (
                <div
                  role="status"
                  aria-label="Loading hackathons"
                  className="divide-y divide-stone/80"
                >
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="px-5 sm:px-7 py-5 flex items-center justify-between gap-4"
                    >
                      <div className="space-y-2 w-1/2">
                        <Skeleton className="h-5 w-2/3" />
                        <Skeleton className="h-3.5 w-1/2" />
                      </div>
                      <Skeleton className="h-6 w-24 rounded-[6px]" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="divide-y divide-stone/80">
                  {displayEvents.slice(0, 6).map((evt) => (
                    <div
                      key={evt.id}
                      data-hero-row
                      className="px-5 sm:px-7 py-4.5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center hover:bg-paper-soft/70 transition-colors"
                    >
                      <div className="md:col-span-5 space-y-0.5 min-w-0">
                        <Link
                          href={`/events/${evt.slug}`}
                          className="font-display text-[19px] font-semibold text-ink hover:text-accent transition-colors tracking-[-0.02em] block truncate"
                        >
                          {evt.name}
                        </Link>
                        <p className="text-[13px] text-umber truncate">
                          {evt.organizerOrg}
                        </p>
                      </div>

                      <div className="md:col-span-3 text-[13px] text-umber">
                        <p className="text-ink font-medium">{evt.location}</p>
                        <p className="text-ash">
                          {evt.eventStart
                            ? formatShortDate(evt.eventStart)
                            : "Dates TBC"}
                        </p>
                      </div>

                      <div className="md:col-span-2">
                        <StatusBadge status={evt.status} />
                      </div>

                      <div className="md:col-span-2 flex md:justify-end items-center gap-3">
                        {evt.status === "Published" && (
                          <Link
                            href={`/events/${evt.slug}/results`}
                            className="text-[13px] font-medium text-accent hover:underline"
                          >
                            Results
                          </Link>
                        )}
                        <ButtonLink
                          href={`/events/${evt.slug}`}
                          size="sm"
                          variant="secondary"
                        >
                          Details
                        </ButtonLink>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Sticky 2-Column GSAP ScrollTrigger Showcase */}
        <section
          id="how-it-works"
          className="border-t border-stone bg-paper-soft scroll-mt-16"
        >
          <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-24 sm:py-32 lg:py-36">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-start">
              <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-8">
                <div className="space-y-3.5">
                  <SplitReveal
                    text="How Verdict works"
                    as="h2"
                    className="font-display text-3xl sm:text-5xl font-semibold text-ink tracking-[-0.03em] leading-[1.02]"
                  />
                  <p className="text-[16px] text-umber leading-relaxed max-w-[40ch]">
                    Every stage enforces server-side permissions while keeping
                    the final call strictly with human reviewers.
                  </p>
                </div>

                <nav
                  aria-label="Judging stages"
                  className="divide-y divide-stone border-y border-stone"
                >
                  {WORKFLOW_STAGES.map((stage, idx) => {
                    const active = idx === activeStageIdx;
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        onClick={() => jumpToStage(idx)}
                        className="w-full py-4 flex items-center justify-between gap-4 text-left cursor-pointer group"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span
                            aria-hidden="true"
                            className={cn(
                              "block h-[2px] w-6 origin-left shrink-0 transition-[transform,background-color] duration-200",
                              active
                                ? "bg-accent scale-x-100"
                                : "bg-stone-strong scale-x-50 group-hover:bg-umber"
                            )}
                          />
                          <span
                            className={cn(
                              "font-display text-[20px] sm:text-[22px] font-semibold tracking-[-0.025em] transition-colors truncate",
                              active
                                ? "text-ink"
                                : "text-ash group-hover:text-ink-soft"
                            )}
                          >
                            {stage.title}
                          </span>
                        </div>
                        <span className="font-mono text-[12px] text-ash tabular-nums shrink-0">
                          {stage.number}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="lg:col-span-7 space-y-12 sm:space-y-16">
                {WORKFLOW_STAGES.map((stage) => (
                  <div key={stage.id} data-stage-panel>
                    <article className="bg-ivory rounded-[20px] p-7 sm:p-10 apple-shadow apple-shadow-hover space-y-6">
                      <div className="flex items-baseline justify-between gap-3">
                        <h3 className="font-display text-2xl sm:text-[28px] font-semibold text-ink tracking-[-0.025em] leading-[1.1]">
                          {stage.title}
                        </h3>
                        <span className="font-mono text-[12px] text-ash tabular-nums shrink-0">
                          {stage.number}
                        </span>
                      </div>

                      <p className="text-[15px] text-umber leading-relaxed max-w-[56ch]">
                        {stage.summary}
                      </p>

                      <dl className="divide-y divide-stone border-t border-stone pt-1">
                        {stage.rules.map((rule) => (
                          <div
                            key={rule.label}
                            className="py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-4 items-baseline"
                          >
                            <dt className="sm:col-span-3 text-[13px] font-medium text-ink">
                              {rule.label}
                            </dt>
                            <dd className="sm:col-span-9 text-[13.5px] text-umber leading-relaxed">
                              {rule.value}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </article>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Workspaces — clean 3-column typographic strip */}
        <section className="border-t border-stone bg-paper">
          <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-24 sm:py-32 lg:py-36">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-10 lg:gap-14">
              {WORKSPACES.map((ws) => (
                <div
                  key={ws.name}
                  data-reveal-row
                  className="pt-6 border-t border-stone-strong flex flex-col justify-between gap-6"
                >
                  <div className="space-y-2.5">
                    <h2 className="font-display text-2xl font-semibold text-ink tracking-[-0.025em]">
                      {ws.name}
                    </h2>
                    <p className="text-[15px] text-umber leading-relaxed">
                      {ws.description}
                    </p>
                  </div>
                  <Link
                    href={ws.href}
                    className="inline-flex items-center gap-1.5 text-[14px] font-medium text-ink hover:text-accent transition-colors w-fit"
                  >
                    <span>{ws.action}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </PublicShell>
  );
}
