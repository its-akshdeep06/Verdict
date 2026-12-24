"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calendar, Layers, MapPin } from "lucide-react";
import { PublicShell } from "@/components/layout/PublicShell";
import { PageTransition } from "@/components/ui/Motion";
import { ButtonLink, StatusBadge } from "@/components/ui/Primitives";
import {
  EmptyState,
  SearchInput,
  Skeleton,
} from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { cn, formatEventLocation, formatShortDate } from "@/lib/formatters";
import { SHOWCASE_EVENTS } from "@/lib/showcaseEvents";

type EventFilter = "all" | "active" | "upcoming" | "published";

export default function ExploreEventsPage() {
  const {
    publicEvents: events,
    loadingEvents,
    currentUser,
  } = useVerdict();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<EventFilter>("all");
  const accessNotice = Boolean(
    currentUser && currentUser.memberships.length === 0
  );
  const sourceEvents = events.length > 0 ? events : SHOWCASE_EVENTS;

  const filtered = useMemo(() => {
    return sourceEvents.filter((evt) => {
      if (filter === "active") {
        if (
          ![
            "Registration Open",
            "Submission Open",
            "Judging",
            "Review Insights",
            "Results Ready",
          ].includes(evt.status)
        ) {
          return false;
        }
      } else if (filter === "upcoming") {
        if (
          !["Draft", "Registration Open", "Submission Open"].includes(evt.status)
        ) {
          return false;
        }
      } else if (filter === "published") {
        if (evt.status !== "Published") return false;
      }

      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        evt.name.toLowerCase().includes(q) ||
        evt.tagline.toLowerCase().includes(q) ||
        evt.organizerOrg.toLowerCase().includes(q) ||
        evt.tracks.some((t) => t.name.toLowerCase().includes(q))
      );
    });
  }, [sourceEvents, query, filter]);

  const filterOptions: { id: EventFilter; label: string }[] = [
    { id: "all", label: "All events" },
    { id: "active", label: "Active" },
    { id: "upcoming", label: "Upcoming" },
    { id: "published", label: "Published" },
  ];

  return (
    <PublicShell>
      <PageTransition>
        <section className="bg-paper">
          <div className="max-w-[1360px] mx-auto px-5 sm:px-8 pt-12 sm:pt-16 pb-4 sm:pb-6">
            <h1 className="font-display text-4xl sm:text-6xl font-semibold text-ink tracking-[-0.035em] leading-[0.98]">
              Hackathons
            </h1>
            <p className="text-[16px] text-umber mt-3 max-w-2xl leading-relaxed">
              Browse active, upcoming, and published hackathons with open public
              leaderboards.
            </p>
          </div>
        </section>

        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-8">
          {accessNotice && (
            <div
              role="status"
              className="rounded-[12px] bg-ivory border border-stone-strong px-5 py-4 text-sm text-umber apple-shadow-sm"
            >
              You are signed in, but this account does not have an active
              membership for that workspace. Join an open event or accept an
              event invitation to continue.
            </div>
          )}

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div
              className="inline-flex flex-wrap gap-1 p-1 bg-bone rounded-[11px] w-fit"
              role="group"
              aria-label="Filter events"
            >
              {filterOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilter(opt.id)}
                  aria-pressed={filter === opt.id}
                  className={cn(
                    "px-3.5 py-1.5 text-[13px] font-medium rounded-[8px] transition-colors duration-150 cursor-pointer whitespace-nowrap",
                    filter === opt.id
                      ? "bg-ivory text-ink apple-shadow-sm"
                      : "text-umber hover:text-ink"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search event, track, or host"
              ariaLabel="Search public events"
            />
          </div>

          {loadingEvents && events.length === 0 ? (
            <div
              role="status"
              aria-label="Loading public events"
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            >
              {Array.from({ length: 3 }, (_, index) => (
                <article
                  key={index}
                  className="bg-ivory rounded-[16px] p-6 apple-shadow space-y-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className="h-5 w-24 rounded-[6px]" />
                  </div>
                  <div className="space-y-2">
                    <Skeleton className="h-7 w-3/4" />
                    <Skeleton className="h-3.5 w-1/2" />
                  </div>
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                  <div className="pt-4 border-t border-stone">
                    <Skeleton className="h-9 w-full" />
                  </div>
                </article>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No matching events"
              description="Try clearing your search or switching the event filter."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                  className="text-sm font-medium text-accent hover:underline cursor-pointer"
                >
                  Reset filters
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 lg:gap-8">
              {filtered.map((evt) => (
                <article
                  key={evt.id}
                  className="group bg-ivory rounded-[18px] p-6 apple-shadow apple-shadow-hover flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-ash tabular-nums">
                        {evt.docketCode}
                      </span>
                      <StatusBadge status={evt.status} />
                    </div>

                    <div>
                      <Link
                        href={`/events/${evt.slug}`}
                        className="font-display text-xl font-semibold text-ink hover:text-accent transition-colors tracking-[-0.02em] leading-snug block"
                      >
                        {evt.name}
                      </Link>
                      <p className="text-xs text-ash mt-1">
                        Hosted by {evt.organizerOrg}
                      </p>
                    </div>

                    <p className="text-sm text-umber leading-relaxed">
                      {evt.tagline}
                    </p>

                    {evt.tracks.length > 0 && (
                      <p className="text-xs text-ash">
                        {evt.tracks.map((trk) => trk.name).join(" · ")}
                      </p>
                    )}
                  </div>

                  <div className="mt-6 pt-4 border-t border-stone space-y-4">
                    <div className="grid grid-cols-2 gap-2 text-xs text-umber">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-ash shrink-0" />
                        {evt.eventStart
                          ? formatShortDate(evt.eventStart)
                          : "Dates TBC"}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Layers className="h-3.5 w-3.5 text-ash shrink-0" />
                        {evt.tracks.length}{" "}
                        {evt.tracks.length === 1 ? "track" : "tracks"}
                      </span>
                      <span className="flex items-center gap-1.5 col-span-2">
                        <MapPin className="h-3.5 w-3.5 text-ash shrink-0" />
                        {formatEventLocation(evt.location, evt.format)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <ButtonLink
                        href={`/events/${evt.slug}`}
                        size="sm"
                        className="flex-1"
                      >
                        View details
                        <ArrowRight className="h-3.5 w-3.5" />
                      </ButtonLink>
                      {evt.status === "Published" && (
                        <ButtonLink
                          href={`/events/${evt.slug}/results`}
                          variant="secondary"
                          size="sm"
                        >
                          Results
                        </ButtonLink>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </PageTransition>
    </PublicShell>
  );
}
