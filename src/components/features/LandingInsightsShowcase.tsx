"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  FileCheck2,
  GitCompareArrows,
  Lock,
  ScrollText,
  ShieldCheck,
  Trophy,
  EyeOff,
} from "lucide-react";
import { cn } from "@/lib/formatters";

type ChapterId = "submissions" | "isolation" | "perspectives" | "publication";

interface Chapter {
  id: ChapterId;
  code: string;
  label: string;
  workspace: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  summary: string;
  highlights: string[];
}

const CHAPTERS: Chapter[] = [
  {
    id: "submissions",
    code: "01",
    label: "Structured Dossiers",
    workspace: "Mission Scrolls",
    icon: FileCheck2,
    title: "Every team submits in the exact same calm structure.",
    summary:
      "A five-step saved wizard keeps titles, problem framing, architecture diagrams, links, and required AI/prior-work disclosures organized before cutoff.",
    highlights: [
      "Auto-preserved drafts between steps",
      "Judge-facing preview before final lock",
      "Immutable receipt ID upon submission",
    ],
  },
  {
    id: "isolation",
    code: "02",
    label: "Blind Isolation",
    workspace: "Review Chamber",
    icon: EyeOff,
    title: "Independent opinions stay sealed until reveal.",
    summary:
      "While judging is open, each reviewer sees only their own assigned dossiers. Peer evaluations and comments are never fetched or surfaced prematurely.",
    highlights: [
      "Strict assignment-only access guard",
      "Upfront conflict-of-interest recusal",
      "Zero peer anchoring before close",
    ],
  },
  {
    id: "perspectives",
    code: "03",
    label: "Neutral Insights",
    workspace: "Evaluation Insights",
    icon: GitCompareArrows,
    title: "Different perspectives remain visible—never flagged as errors.",
    summary:
      "Once the judging round closes, authorized users view every reviewer's written context alongside the panel view. Disagreement is respected, never auto-corrected or pushed to consensus.",
    highlights: [
      "No automated bias or outlier flags",
      "Written rationale preserved verbatim",
      "Human judgment stays sovereign",
    ],
  },
  {
    id: "publication",
    code: "04",
    label: "Verified Release",
    workspace: "Command Hall → Hall of Champions",
    icon: Trophy,
    title: "Nothing goes public until the organizer approves.",
    summary:
      "A dedicated readiness checklist verifies rubric completion, tie-break records, and public visibility settings before releasing the final leaderboard.",
    highlights: [
      "Explicit recorded audit timestamps",
      "Private notes and drafts withheld",
      "History kept for any post-release note",
    ],
  },
];

function ChamberVisual({ id }: { id: ChapterId }) {
  if (id === "submissions") {
    const items = [
      { step: "01", label: "Basics & Track", state: "Complete" },
      { step: "02", label: "Problem & Solution", state: "Complete" },
      { step: "03", label: "Differentiator", state: "Complete" },
      { step: "04", label: "Repository & Demo", state: "Complete" },
      { step: "05", label: "Files & Disclosures", state: "Ready to Preview" },
    ];
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-stone pb-3">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-pine animate-seal-pulse" />
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink font-semibold">
              Dossier Preview · CL26-006
            </span>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-pine bg-pine-soft border border-pine-border px-2.5 py-0.5 rounded-full">
            Draft Saved
          </span>
        </div>

        <div className="space-y-2">
          {items.map((row, idx) => (
            <motion.div
              key={row.step}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.05, duration: 0.3 }}
              className="flex items-center justify-between gap-3 bg-paper-soft hover:bg-ivory border border-stone hover:border-ink/40 rounded-xl px-4 py-2.5 transition-all duration-200"
            >
              <div className="flex items-center gap-3">
                <span className="font-mono text-[10px] text-ash">{row.step}</span>
                <span className="text-sm font-medium text-ink">{row.label}</span>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-pine">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {row.state}
              </span>
            </motion.div>
          ))}
        </div>

        <div className="bg-chamber text-paper rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs">
          <span className="text-stone/90">Locked timestamp recorded on final confirm</span>
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-brass-bright shrink-0">
            Receipt Issued
          </span>
        </div>
      </div>
    );
  }

  if (id === "isolation") {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-stone pb-3">
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink font-semibold flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-vermilion" />
            Blind Session Envelope
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-vermilion bg-vermilion-soft border border-vermilion-border px-2.5 py-0.5 rounded-full">
            Sealed
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { name: "Reviewer Seat I", status: "Active Session", open: true },
            { name: "Reviewer Seat II", status: "Concealed", open: false },
            { name: "Reviewer Seat III", status: "Concealed", open: false },
          ].map((seat, idx) => (
            <motion.div
              key={seat.name}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.08, duration: 0.35 }}
              className={cn(
                "rounded-xl border p-4 space-y-3 transition-all duration-200",
                seat.open
                  ? "bg-ivory border-ink shadow-xs"
                  : "bg-paper-soft border-dashed border-stone-strong"
              )}
            >
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    seat.open ? "bg-pine animate-seal-pulse" : "bg-ash/50"
                  )}
                />
                {seat.open ? (
                  <ShieldCheck className="h-4 w-4 text-pine" />
                ) : (
                  <Lock className="h-3.5 w-3.5 text-ash" />
                )}
              </div>
              <div>
                <p className="text-xs font-semibold text-ink">{seat.name}</p>
                <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-ash mt-0.5">
                  {seat.status}
                </p>
              </div>
              <div className="space-y-1.5 pt-1">
                <div
                  className={cn(
                    "h-2 rounded-full w-full",
                    seat.open ? "bg-pine/25" : "bg-bone"
                  )}
                />
                <div
                  className={cn(
                    "h-2 rounded-full w-3/4",
                    seat.open ? "bg-pine/15" : "bg-bone"
                  )}
                />
              </div>
            </motion.div>
          ))}
        </div>

        <p className="text-xs text-umber bg-paper-soft border border-stone rounded-xl px-4 py-3 leading-relaxed">
          Unassigned dossiers return an immediate access-guard screen—even when entered by direct URL.
        </p>
      </div>
    );
  }

  if (id === "perspectives") {
    const cards = [
      {
        label: "Perspective A",
        accent: "bg-ink",
        focus: "Novelty & Design",
        note: "Highlights original use of public infrastructure with minimal resident privacy footprint.",
      },
      {
        label: "Perspective B",
        accent: "bg-brass",
        focus: "Field Readiness",
        note: "Emphasizes offline resilience and clarity for municipal dispatch teams under storm load.",
      },
      {
        label: "Perspective C",
        accent: "bg-verdigris",
        focus: "Prior-Art Lens",
        note: "Raises practical comparisons with existing commercial utilities to ground follow-up discussion.",
      },
    ];
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-stone pb-3">
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink font-semibold">
            Post-Reveal Perspectives
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-verdigris bg-verdigris-soft border border-verdigris-border px-2.5 py-0.5 rounded-full">
            Disagreement Allowed
          </span>
        </div>

        <div className="space-y-2.5">
          {cards.map((card, idx) => (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.08, duration: 0.35 }}
              className="flex items-start gap-3.5 bg-paper-soft hover:bg-ivory border border-stone hover:border-ink/40 rounded-xl p-4 transition-all duration-200"
            >
              <span className={cn("h-3 w-3 rounded-full mt-1 shrink-0", card.accent)} />
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-ink">{card.label}</span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ash bg-bone px-2 py-0.5 rounded-full">
                    {card.focus}
                  </span>
                </div>
                <p className="text-xs text-umber leading-relaxed">{card.note}</p>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 text-[11px] bg-brass-soft/60 border border-brass-border rounded-xl px-4 py-2.5 text-ink">
          <span className="font-medium">No automated flags. No AI winners.</span>
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-brass shrink-0">
            Human Panel
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-stone pb-3">
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink font-semibold flex items-center gap-2">
          <ScrollText className="h-3.5 w-3.5 text-brass" />
          Publication Readiness Gate
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-pine bg-pine-soft border border-pine-border px-2.5 py-0.5 rounded-full">
          Organizer Verified
        </span>
      </div>

      <div className="divide-y divide-stone border border-stone bg-paper-soft rounded-xl overflow-hidden">
        {[
          { label: "Rubric weights verified at 100%", time: "Recorded" },
          { label: "Required review coverage confirmed", time: "Verified" },
          { label: "Tie-break rule order logged", time: "Audited" },
          { label: "Private reviewer notes excluded", time: "Protected" },
        ].map((item, idx) => (
          <motion.div
            key={item.label}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.06, duration: 0.3 }}
            className="flex items-center justify-between gap-3 px-4 py-3 text-xs hover:bg-ivory transition-colors"
          >
            <span className="flex items-center gap-2.5 text-ink font-medium">
              <CheckCircle2 className="h-4 w-4 text-pine shrink-0" />
              {item.label}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ash">
              {item.time}
            </span>
          </motion.div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3 bg-chamber text-paper rounded-xl px-4 py-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-brass-bright">
            Hall of Champions
          </p>
          <p className="text-xs text-stone/90 mt-0.5">
            /events/[eventSlug]/results · Unlocked after sign-off
          </p>
        </div>
        <Trophy className="h-5 w-5 text-brass-bright shrink-0" />
      </div>
    </div>
  );
}

export function LandingInsightsShowcase() {
  const [activeId, setActiveId] = useState<ChapterId>("submissions");
  const current = CHAPTERS.find((c) => c.id === activeId) ?? CHAPTERS[0];
  const CurrentIcon = current.icon;

  return (
    <div className="border border-ink bg-ivory rounded-2xl overflow-hidden shadow-[0_28px_68px_-34px_rgba(20,18,16,0.32)]">
      {/* Chapter Switcher Tabs */}
      <div
        role="tablist"
        aria-label="Chamber architecture chapters"
        className="grid grid-cols-2 lg:grid-cols-4 border-b border-stone bg-paper-soft"
      >
        {CHAPTERS.map((item) => {
          const active = item.id === activeId;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveId(item.id)}
              className={cn(
                "relative px-5 py-4 text-left transition-all duration-200 cursor-pointer flex items-center gap-3",
                active
                  ? "bg-ivory text-ink"
                  : "text-umber hover:text-ink hover:bg-bone/50"
              )}
            >
              <span
                className={cn(
                  "h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 transition-all duration-200",
                  active
                    ? "bg-ink text-paper border-ink"
                    : "bg-ivory text-ash border-stone-strong"
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-ash block">
                  {item.code}
                </span>
                <span className="text-xs sm:text-[13px] font-semibold truncate block">
                  {item.label}
                </span>
              </span>
              {active && (
                <motion.span
                  layoutId="chamber-tab-indicator"
                  className="absolute left-0 right-0 bottom-0 h-[2.5px] bg-vermilion"
                  transition={{ type: "spring", stiffness: 360, damping: 32 }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Animated Split Preview Body */}
      <div className="p-6 sm:p-9 lg:p-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center"
          >
            {/* Narrative Left */}
            <div className="lg:col-span-5 space-y-5">
              <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-vermilion bg-vermilion-soft border border-vermilion-border px-3 py-1 rounded-full">
                <CurrentIcon className="h-3.5 w-3.5" />
                {current.workspace}
              </div>

              <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-ink tracking-[-0.025em] leading-[1.14]">
                {current.title}
              </h3>

              <p className="text-sm text-umber leading-relaxed">{current.summary}</p>

              <ul className="space-y-2.5 pt-2 border-t border-stone">
                {current.highlights.map((pt) => (
                  <li key={pt} className="flex items-center gap-2.5 text-xs font-medium text-ink">
                    <span className="h-1.5 w-1.5 rounded-full bg-vermilion shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Interactive UI Mock Right */}
            <div className="lg:col-span-7 bg-ivory border border-stone rounded-2xl p-5 sm:p-6 shadow-xs">
              <ChamberVisual id={current.id} />
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
