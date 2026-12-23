"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ExternalLink, Lock, Trophy } from "lucide-react";
import { PublicShell } from "@/components/layout/PublicShell";
import { PageTransition } from "@/components/ui/Motion";
import { Button, ButtonLink, Card, StatusBadge } from "@/components/ui/Primitives";
import { EmptyState, PublicPageSkeleton } from "@/components/ui/DataDisplay";
import { eventsApi } from "@/services/verdictService";
import { formatAverage } from "@/lib/scoring";
import { cn, formatDateTime, safeExternalHref } from "@/lib/formatters";

type PublicResultsResponse = Extract<Awaited<ReturnType<typeof eventsApi.getPublishedResults>>, { ok: true }>["data"];

export default function PublicResultsPage() {
  const params = useParams<{ eventSlug: string }>();
  const slug = params?.eventSlug ?? "";
  const [trackFilter, setTrackFilter] = useState("all");
  const [loadedSlug, setLoadedSlug] = useState<string | null>(null);
  const [result, setResult] = useState<PublicResultsResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const loading = loadedSlug !== slug;

  useEffect(() => {
    let active = true;
    eventsApi.getPublishedResults(slug).then((res) => {
      if (!active) return;
      if (!res.ok) {
        setResult(null);
        setLoadError(res.error.message);
        setLoadedSlug(slug);
        return;
      }
      setResult(res.data);
      setLoadError(null);
      setLoadedSlug(slug);
    }).catch((error: unknown) => {
      if (!active) return;
      setResult(null);
      setLoadError(error instanceof Error ? error.message : "Unable to load published results.");
      setLoadedSlug(slug);
    });
    return () => {
      active = false;
    };
  }, [slug, retryCount]);

  if (loading) {
    return (
      <PublicShell>
        <PublicPageSkeleton type="results" />
      </PublicShell>
    );
  }

  if (!result) {
    return (
      <PublicShell>
        <div className="max-w-3xl mx-auto px-5 py-20">
          <EmptyState
            title="Results unavailable"
            description={loadError ?? "Unable to locate this event's public results."}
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

  const event = result.event;
  const snapshot = result.snapshot;
  const published = result.published && snapshot !== null;
  const leaderboard = published ? snapshot.payload.leaderboard : [];
  const criteria = published ? snapshot.payload.criteria : [];
  const visibleTracks = Array.from(new Set(leaderboard.map((row) => row.trackName).filter(Boolean)));
  const filteredResults = leaderboard.filter(
    (row) => trackFilter === "all" || row.trackName === trackFilter
  );
  const topThree = leaderboard.slice(0, 3);

  return (
    <PublicShell>
      <PageTransition>
        <section className="bg-paper-soft border-b border-stone">
          <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-12 sm:py-16">
            <Link
              href={`/events/${event.slug}`}
              className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ash hover:text-ink mb-6 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to {event.name}
            </Link>

            <div className="flex flex-wrap items-center gap-2.5 mb-3">
              <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-brass font-semibold inline-flex items-center gap-1.5">
                <Trophy className="h-3.5 w-3.5" />
                {published ? "Published Results" : "Results Status"}
              </span>
              <StatusBadge status={published ? "Published" : "Unpublished"} />
            </div>

            <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-ink tracking-[-0.03em]">
              {event.name} — Results
            </h1>

            {published && snapshot && (
              <p className="font-mono text-xs text-umber mt-3">
                Approved and published {formatDateTime(snapshot.published_at, snapshot.payload.ianaTimezone)}
                {" "}· Publication version {snapshot.version_number}
              </p>
            )}
          </div>
        </section>

        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-12">
          {!published ? (
            <Card className="p-10 sm:p-16 text-center max-w-2xl mx-auto space-y-4">
              <div className="h-12 w-12 mx-auto border border-stone bg-paper-soft flex items-center justify-center rounded-lg">
                <Lock className="h-5 w-5 text-umber" />
              </div>
              <h2 className="font-editorial text-3xl font-semibold text-ink">
                Results will appear here after organizer approval
              </h2>
              <p className="text-sm text-umber leading-relaxed max-w-md mx-auto">
                Scores, draft rankings, and private judge notes stay unpublished until
                the judging panel completes verification and the organizer formally
                releases the final leaderboard.
              </p>
              <div className="pt-3 flex justify-center">
                <ButtonLink href={`/events/${event.slug}`}>Event Details</ButtonLink>
              </div>
            </Card>
          ) : (
            <>
              {topThree.length > 0 && (
                <section className="space-y-5">
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-vermilion">
                    Distinctions &amp; Awards
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {topThree.map((entry) => (
                      <Card
                        key={entry.docketId}
                        className={cn(
                          "p-6 flex flex-col justify-between border-t-[3px]",
                          entry.rank === 1 ? "border-t-vermilion bg-ivory" : "border-t-brass bg-ivory"
                        )}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink">
                              Rank #{entry.rank}{entry.isTied ? " · Shared" : ""}
                            </span>
                            <span className="font-editorial text-2xl font-semibold text-ink font-tabular">
                              {entry.finalScore.toFixed(1)}
                              <span className="text-xs text-ash font-normal ml-1">/100</span>
                            </span>
                          </div>
                          <div>
                            <h2 className="font-editorial text-2xl font-semibold text-ink leading-tight">
                              {entry.title}
                            </h2>
                            <p className="text-xs text-umber mt-1">
                              {entry.teamName} · {entry.trackName}
                            </p>
                          </div>
                          {entry.awards.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {entry.awards.map((award) => (
                                <span
                                  key={award}
                                  className="font-mono text-[10px] uppercase tracking-[0.08em] bg-brass-soft text-brass border border-brass-border px-2 py-0.5 rounded-lg"
                                >
                                  {award}
                                </span>
                              ))}
                            </div>
                          )}
                          <p className="text-sm text-umber leading-relaxed">{entry.tagline}</p>
                        </div>
                        {(safeExternalHref(entry.githubUrl ?? undefined) || safeExternalHref(entry.liveDemoUrl ?? undefined)) && (
                          <div className="pt-4 mt-5 border-t border-stone flex flex-wrap gap-4 text-xs font-medium">
                            {safeExternalHref(entry.githubUrl ?? undefined) && (
                              <a href={safeExternalHref(entry.githubUrl ?? undefined)!} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-ink hover:text-vermilion">
                                Repository <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            {safeExternalHref(entry.liveDemoUrl ?? undefined) && (
                              <a href={safeExternalHref(entry.liveDemoUrl ?? undefined)!} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-ink hover:text-vermilion">
                                Live Demo <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        )}
                      </Card>
                    ))}
                  </div>
                </section>
              )}

              <section className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone">
                  <div>
                    <h2 className="font-editorial text-2xl font-semibold text-ink">
                      Approved Leaderboard
                    </h2>
                    <p className="text-xs text-ash mt-0.5">
                      Published snapshot only. Private judge notes and unpublished evaluations are never shown.
                    </p>
                  </div>
                  {visibleTracks.length > 1 && (
                    <select
                      aria-label="Filter results by track"
                      value={trackFilter}
                      onChange={(event) => setTrackFilter(event.target.value)}
                      className="bg-ivory border border-stone-strong rounded-lg px-3 py-2 text-xs font-medium text-ink cursor-pointer"
                    >
                      <option value="all">All Tracks</option>
                      {visibleTracks.map((track) => (
                        <option key={track} value={track}>{track}</option>
                      ))}
                    </select>
                  )}
                </div>

                {filteredResults.length === 0 ? (
                  <EmptyState title="No published projects" description="The published snapshot does not contain any projects for this view." />
                ) : (
                  <div className="overflow-x-auto border border-stone bg-ivory rounded-lg">
                    <table className="w-full text-left border-collapse min-w-[700px]">
                      <thead>
                        <tr className="border-b border-stone bg-paper-soft">
                          <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash">Rank</th>
                          <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash">Project &amp; Team</th>
                          <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash">Track</th>
                          {criteria.map((criterion) => (
                            <th key={criterion.id} className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash text-right">
                              {criterion.name} ({criterion.weight}%)
                            </th>
                          ))}
                          <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash text-right">Final Score</th>
                          <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash text-right">Links</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone/75">
                        {filteredResults.map((row) => (
                          <tr key={row.docketId} className="hover:bg-paper-soft/60">
                            <td className="px-4 py-4 font-mono text-sm font-semibold text-ink font-tabular">
                              #{row.rank}{row.isTied ? " · Shared" : ""}
                            </td>
                            <td className="px-4 py-4">
                              <p className="font-editorial text-lg font-semibold text-ink leading-tight">{row.title}</p>
                              <p className="text-xs text-umber mt-0.5">{row.teamName}</p>
                            </td>
                            <td className="px-4 py-4 text-xs text-umber">{row.trackName}</td>
                            {criteria.map((criterion) => (
                              <td key={criterion.id} className="px-4 py-4 text-right font-mono text-xs text-umber font-tabular">
                                {formatAverage(row.criterionAverages[criterion.id] ?? null)}
                              </td>
                            ))}
                            <td className="px-4 py-4 text-right">
                              <span className="font-editorial text-xl font-semibold text-ink font-tabular">{row.finalScore.toFixed(1)}</span>
                            </td>
                            <td className="px-4 py-4 text-right">
                              <div className="inline-flex items-center gap-3 text-xs">
                                {safeExternalHref(row.githubUrl ?? undefined) && (
                                  <a href={safeExternalHref(row.githubUrl ?? undefined)!} target="_blank" rel="noopener noreferrer nofollow" className="text-umber hover:text-vermilion inline-flex items-center gap-1">
                                    Code <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                                {safeExternalHref(row.liveDemoUrl ?? undefined) && (
                                  <a href={safeExternalHref(row.liveDemoUrl ?? undefined)!} target="_blank" rel="noopener noreferrer nofollow" className="text-umber hover:text-vermilion inline-flex items-center gap-1">
                                    Demo <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </PageTransition>
    </PublicShell>
  );
}
