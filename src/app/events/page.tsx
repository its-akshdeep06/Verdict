"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calendar, MapPin, Trophy, Layers } from "lucide-react";
import { PublicShell } from "@/components/layout/PublicShell";
import { PageTransition } from "@/components/ui/Motion";
import { ButtonLink, StatusBadge } from "@/components/ui/Primitives";
import { EmptyState, ErrorState, SearchInput, Skeleton } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { formatEventLocation, formatShortDate } from "@/lib/formatters";
import { cn } from "@/lib/formatters";

type EventFilter = "all" | "active" | "upcoming" | "published";

export default function ExploreEventsPage() {
  const { publicEvents: events, loadingEvents, backendError, currentUser, refreshEvents } = useVerdict();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<EventFilter>("all");
  const accessNotice = Boolean(currentUser && currentUser.memberships.length === 0);

  const filtered = useMemo(() => {
    return events.filter((evt) => {
      if (filter === "active") {
        if (!["Registration Open", "Submission Open", "Judging", "Review Insights", "Results Ready"].includes(evt.status)) {
          return false;
        }
      } else if (filter === "upcoming") {
        if (!["Draft", "Registration Open", "Submission Open"].includes(evt.status)) {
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
  }, [events, query, filter]);

  const filterOptions: { id: EventFilter; label: string }[] = [
    { id: "all", label: "All Events" },
    { id: "active", label: "Active" },
    { id: "upcoming", label: "Open / Upcoming" },
    { id: "published", label: "Published Results" },
  ];

  return (
    <PublicShell>
      <PageTransition>
        <div className="border-b border-stone bg-paper-soft">
          <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-14 sm:py-20">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-vermilion mb-3">
              Public Event Directory
            </p>
            <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-ink tracking-[-0.03em] leading-[1.04]">
              Explore Hackathons
            </h1>
            <p className="text-base text-umber mt-3 max-w-2xl leading-relaxed">
              Browse active, upcoming, and completed hackathons running on VERDICT.
              Public details and published leaderboards require no account.
            </p>
          </div>
        </div>

        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-8">
          {accessNotice && (
            <div role="status" className="rounded-xl border border-stone-strong bg-paper-soft px-5 py-4 text-sm text-umber">
              You are signed in, but this account does not have an active membership for that workspace. Join an open event or accept an event invitation to continue.
            </div>
          )}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-stone">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter events">
              {filterOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilter(opt.id)}
                  aria-pressed={filter === opt.id}
                  className={cn(
                    "px-4 py-2 text-xs font-medium rounded-full border transition-all duration-200 cursor-pointer hover:-translate-y-[1px]",
                    filter === opt.id
                      ? "bg-ink text-paper border-ink shadow-xs"
                      : "bg-ivory text-umber border-stone-strong hover:border-ink hover:text-ink"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search event name, track, or host…"
              ariaLabel="Search public events"
            />
          </div>

          {loadingEvents ? (
            <div role="status" aria-label="Loading public events" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 3 }, (_, index) => (
                <article key={index} className="bg-ivory border border-stone rounded-2xl p-6 space-y-5">
                  <div className="flex items-center justify-between gap-3"><Skeleton className="h-3 w-24" /><Skeleton className="h-5 w-28 rounded-full" /></div>
                  <div className="space-y-2"><Skeleton className="h-7 w-3/4" /><Skeleton className="h-3 w-1/2" /></div>
                  <Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-5/6" />
                  <div className="flex gap-2"><Skeleton className="h-5 w-20 rounded-full" /><Skeleton className="h-5 w-24 rounded-full" /></div>
                  <div className="pt-4 border-t border-stone space-y-3"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-9 w-full" /></div>
                </article>
              ))}
            </div>
          ) : backendError ? (
            <ErrorState title="Event listings are unavailable" description={backendError} onRetry={() => void refreshEvents()} />
          ) : filtered.length === 0 ? (
            <EmptyState
              title={events.length === 0 ? "No events are available yet" : "No matching events"}
              description={
                events.length === 0
                  ? "Your account can sign in now. When an organizer publishes an event or sends you an invitation, you can join it here."
                  : "Try clearing your search or switching the event filter."
              }
              action={
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                  className="text-xs font-semibold uppercase tracking-[0.1em] font-mono text-vermilion hover:underline cursor-pointer"
                >
                  Reset Filters
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((evt) => (
                <article
                  key={evt.id}
                  className="lift-card group bg-ivory border border-stone rounded-2xl flex flex-col justify-between p-6"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                        {evt.docketCode}
                      </span>
                      <StatusBadge status={evt.status} />
                    </div>

                    <div>
                      <Link
                        href={`/events/${evt.slug}`}
                        className="font-editorial text-2xl font-semibold text-ink hover:text-vermilion transition-colors tracking-[-0.02em] leading-snug block"
                      >
                        {evt.name}
                      </Link>
                      <p className="text-xs font-medium text-ash mt-1">
                        Hosted by {evt.organizerOrg}
                      </p>
                    </div>

                    <p className="text-sm text-umber leading-relaxed">{evt.tagline}</p>

                    <div className="flex flex-wrap gap-1.5">
                      {evt.tracks.map((trk) => (
                        <span
                          key={trk.id}
                          className="font-mono text-[10px] uppercase tracking-[0.06em] bg-bone text-umber px-2.5 py-0.5 rounded-full"
                        >
                          {trk.name}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-stone space-y-4">
                    <div className="grid grid-cols-2 gap-2 text-xs text-umber">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-ash shrink-0" />
                        {evt.eventStart ? formatShortDate(evt.eventStart) : "Dates to be announced"}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Layers className="h-3.5 w-3.5 text-ash shrink-0" />
                        {evt.tracks.length} {evt.tracks.length === 1 ? "track" : "tracks"}
                      </span>
                      <span className="flex items-center gap-1.5 col-span-2">
                        <MapPin className="h-3.5 w-3.5 text-ash shrink-0" />
                        {formatEventLocation(evt.location, evt.format)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <ButtonLink href={`/events/${evt.slug}`} size="sm" className="flex-1">
                        View Details
                        <ArrowRight className="h-3.5 w-3.5" />
                      </ButtonLink>
                      {evt.status === "Published" && (
                        <ButtonLink
                          href={`/events/${evt.slug}/results`}
                          variant="secondary"
                          size="sm"
                        >
                          <Trophy className="h-3.5 w-3.5 text-brass" />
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
