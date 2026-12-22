"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ExternalLink, Lock, Trophy } from "lucide-react";
import { PublicShell } from "@/components/layout/PublicShell";
import { PageTransition } from "@/components/ui/Motion";
import { ButtonLink, Card, StatusBadge } from "@/components/ui/Primitives";
import { EmptyState } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { getEventBySlug, getEventRubric } from "@/services/verdictService";
import { rankEventResults, formatAverage } from "@/lib/scoring";
import { cn, formatDateTime, safeExternalHref } from "@/lib/formatters";

export default function PublicResultsPage() {
  const params = useParams<{ eventSlug: string }>();
  const { state } = useVerdict();
  const [trackFilter, setTrackFilter] = useState("all");

  const event = getEventBySlug(state, params?.eventSlug ?? "");

  const ranked = useMemo(() => {
    if (!event || event.status !== "Published") return [];
    const rubric = getEventRubric(state, event.id);
    const submissions = state.submissions.filter((s) => s.eventId === event.id);
    const evaluations = state.evaluations.filter((e) => e.eventId === event.id);
    const awards = state.awards.filter((a) => a.eventId === event.id);
    return rankEventResults(
      submissions,
      rubric,
      evaluations,
      awards,
      event.rules.judgesRequiredPerProject,
      event.rules.tieBreakOrder,
      event.publishedAt
    );
  }, [event, state]);

  if (!event) {
    return (
      <PublicShell>
        <div className="max-w-3xl mx-auto px-5 py-20">
          <EmptyState
            title="Event not found"
            description="Unable to locate published results for this event address."
            action={<ButtonLink href="/events">Explore Events</ButtonLink>}
          />
        </div>
      </PublicShell>
    );
  }

  const rubric = getEventRubric(state, event.id);
  const filteredResults = ranked.filter((row) => {
    if (trackFilter === "all") return true;
    const sub = state.submissions.find((s) => s.id === row.submissionId);
    return sub?.trackId === trackFilter;
  });

  const topThree = ranked.slice(0, 3);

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
                Hall of Champions
              </span>
              <StatusBadge
                status={event.status === "Published" ? "Published" : "Unpublished"}
              />
            </div>

            <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-ink tracking-[-0.03em]">
              {event.name} — Results
            </h1>

            {event.status === "Published" && event.publishedAt && (
              <p className="font-mono text-xs text-umber mt-3">
                Approved and published {formatDateTime(event.publishedAt, event.timezone)}
                {event.publishedBy ? ` · Verified by ${event.publishedBy}` : ""}
              </p>
            )}
          </div>
        </section>

        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-12">
          {event.status !== "Published" ? (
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
              <div className="pt-3 flex flex-wrap justify-center gap-3">
                <ButtonLink href={`/events/${event.slug}`}>
                  Event Details
                </ButtonLink>
                <ButtonLink href="/events/meridian-systems-2026/results" variant="secondary">
                  View Sample Published Results
                </ButtonLink>
              </div>
            </Card>
          ) : (
            <>
              {/* Winner & Award Highlights */}
              {topThree.length > 0 && (
                <section className="space-y-5">
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-vermilion">
                    Distinctions &amp; Awards
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {topThree.map((entry) => {
                      const sub = state.submissions.find((s) => s.id === entry.submissionId);
                      const team = sub ? state.teams.find((t) => t.id === sub.teamId) : undefined;
                      const track = sub ? event.tracks.find((t) => t.id === sub.trackId) : undefined;
                      const isFirst = entry.rank === 1;
                      return (
                        <Card
                          key={entry.submissionId}
                          className={cn(
                            "p-6 flex flex-col justify-between border-t-[3px]",
                            isFirst ? "border-t-vermilion bg-ivory" : "border-t-brass bg-ivory"
                          )}
                        >
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink">
                                Rank #{entry.rank}
                              </span>
                              <span className="font-editorial text-2xl font-semibold text-ink font-tabular">
                                {entry.finalScore.toFixed(1)}
                                <span className="text-xs text-ash font-normal ml-1">/100</span>
                              </span>
                            </div>
                            <div>
                              <h2 className="font-editorial text-2xl font-semibold text-ink leading-tight">
                                {sub?.title}
                              </h2>
                              <p className="text-xs text-umber mt-1">
                                {team?.name} · {track?.name}
                              </p>
                            </div>
                            {entry.awards.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {entry.awards.map((aw) => (
                                  <span
                                    key={aw}
                                    className="font-mono text-[10px] uppercase tracking-[0.08em] bg-brass-soft text-brass border border-brass-border px-2 py-0.5 rounded-lg"
                                  >
                                    {aw}
                                  </span>
                                ))}
                              </div>
                            )}
                            <p className="text-sm text-umber leading-relaxed">{sub?.tagline}</p>
                          </div>

                          {event.rules.publicShowLinks && sub && (
                            <div className="pt-4 mt-5 border-t border-stone flex flex-wrap gap-4 text-xs font-medium">
                              {safeExternalHref(sub.githubUrl) && (
                                <a
                                  href={safeExternalHref(sub.githubUrl)!}
                                  target="_blank"
                                  rel="noopener noreferrer nofollow"
                                  className="inline-flex items-center gap-1 text-ink hover:text-vermilion"
                                >
                                  Repository <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                              {safeExternalHref(sub.liveDemoUrl) && (
                                <a
                                  href={safeExternalHref(sub.liveDemoUrl)!}
                                  target="_blank"
                                  rel="noopener noreferrer nofollow"
                                  className="inline-flex items-center gap-1 text-ink hover:text-vermilion"
                                >
                                  Live Demo <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          )}
                        </Card>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Filterable Full Leaderboard */}
              <section className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone">
                  <div>
                    <h2 className="font-editorial text-2xl font-semibold text-ink">
                      Approved Leaderboard
                    </h2>
                    <p className="text-xs text-ash mt-0.5">
                      Final scores calculated from weighted criterion averages. Private judge
                      notes remain withheld.
                    </p>
                  </div>
                  <select
                    aria-label="Filter results by track"
                    value={trackFilter}
                    onChange={(e) => setTrackFilter(e.target.value)}
                    className="bg-ivory border border-stone-strong rounded-lg px-3 py-2 text-xs font-medium text-ink cursor-pointer"
                  >
                    <option value="all">All Tracks</option>
                    {event.tracks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="overflow-x-auto border border-stone bg-ivory rounded-lg">
                  <table className="w-full text-left border-collapse min-w-[700px]">
                    <thead>
                      <tr className="border-b border-stone bg-paper-soft">
                        <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash">
                          Rank
                        </th>
                        <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash">
                          Project &amp; Team
                        </th>
                        <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash">
                          Track
                        </th>
                        {event.rules.publicShowCriterionAverages &&
                          rubric.slice(0, 3).map((crit) => (
                            <th
                              key={crit.id}
                              className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash text-right"
                            >
                              {crit.name} ({crit.weight}%)
                            </th>
                          ))}
                        <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash text-right">
                          Final Score
                        </th>
                        <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ash text-right">
                          Links
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone/75">
                      {filteredResults.map((row) => {
                        const sub = state.submissions.find((s) => s.id === row.submissionId);
                        const team = sub ? state.teams.find((t) => t.id === sub.teamId) : undefined;
                        const track = sub ? event.tracks.find((t) => t.id === sub.trackId) : undefined;
                        return (
                          <tr key={row.submissionId} className="hover:bg-paper-soft/60">
                            <td className="px-4 py-4 font-mono text-sm font-semibold text-ink font-tabular">
                              #{row.rank}
                            </td>
                            <td className="px-4 py-4">
                              <p className="font-editorial text-lg font-semibold text-ink leading-tight">
                                {sub?.title}
                              </p>
                              <p className="text-xs text-umber mt-0.5">{team?.name}</p>
                            </td>
                            <td className="px-4 py-4 text-xs text-umber">{track?.name}</td>
                            {event.rules.publicShowCriterionAverages &&
                              rubric.slice(0, 3).map((crit) => (
                                <td
                                  key={crit.id}
                                  className="px-4 py-4 text-right font-mono text-xs text-umber font-tabular"
                                >
                                  {formatAverage(row.criterionAverages[crit.id] ?? null)}
                                </td>
                              ))}
                            <td className="px-4 py-4 text-right">
                              <span className="font-editorial text-xl font-semibold text-ink font-tabular">
                                {row.finalScore.toFixed(1)}
                              </span>
                            </td>
                            <td className="px-4 py-4 text-right">
                              <div className="inline-flex items-center gap-3 text-xs">
                                {sub && safeExternalHref(sub.githubUrl) && (
                                  <a
                                    href={safeExternalHref(sub.githubUrl)!}
                                    target="_blank"
                                    rel="noopener noreferrer nofollow"
                                    className="text-umber hover:text-vermilion inline-flex items-center gap-1"
                                  >
                                    Code <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                                {sub && safeExternalHref(sub.liveDemoUrl) && (
                                  <a
                                    href={safeExternalHref(sub.liveDemoUrl)!}
                                    target="_blank"
                                    rel="noopener noreferrer nofollow"
                                    className="text-umber hover:text-vermilion inline-flex items-center gap-1"
                                  >
                                    Demo <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      </PageTransition>
    </PublicShell>
  );
}
