import { z } from "zod";
import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildServerResultsPreview } from "@/server/domain/results";
import { throwMappedRpcError } from "@/server/http/rpcError";

const optionalReasonSchema = z.object({
  correctionReason: z.string().trim().max(1000).optional(),
});

/**
 * Computes authoritative scores SERVER-SIDE, checks EVERY publication gate,
 * and atomically writes an immutable public snapshot.
 * Public endpoint NEVER sees drafts, private judge notes, emails, or internal comments.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);

    if (!event.reveal_at || new Date(event.reveal_at).getTime() > Date.now()) {
      throw new DomainError(403, "BLIND_REVIEW_ACTIVE", "Results cannot be published until official reveal is enabled.");
    }

    let correctionReason: string | undefined;
    try {
      const raw = await request.json();
      const parsed = optionalReasonSchema.safeParse(raw);
      if (parsed.success) correctionReason = parsed.data.correctionReason;
    } catch {
      // Empty body permitted on first publish
    }

    const preview = await buildServerResultsPreview(ctx.supabase, event.id);
    if (!preview.readiness.ready) {
      throw new DomainError(
        409,
        "GATE_BLOCKED",
        preview.readiness.blockers[0] ?? "Publication readiness checks failed.",
        { blockers: preview.readiness.blockers }
      );
    }

    // Build STRICTLY sanitized public snapshot payload (zero private notes/emails/drafts)
    const publicPayload = {
      eventName: event.name,
      eventSlug: event.slug,
      ianaTimezone: event.iana_timezone,
      criteria: preview.rules?.public_show_criterion_averages
        ? preview.criteria.map((c) => ({
            id: c.id,
            name: c.name,
            weight: c.weight,
            maxScore: c.maxScore,
          }))
        : [],
      leaderboard: preview.ranked.map((row) => ({
        rank: row.rank,
        docketId: row.docketId,
        title: row.title,
        tagline: row.tagline,
        teamName: row.teamName,
        trackName: row.trackName,
        finalScore: row.finalScore,
        isTied: row.isTied,
        awards: row.awards,
        criterionAverages: preview.rules?.public_show_criterion_averages
          ? row.criterionAverages
          : {},
        githubUrl: preview.rules?.public_show_links ? row.githubUrl : null,
        liveDemoUrl: preview.rules?.public_show_links ? row.liveDemoUrl : null,
      })),
    };

    const { data, error } = await ctx.supabase.rpc(
      "publish_event_results_atomic" as never,
      {
        p_event_id: event.id,
        p_snapshot_payload: publicPayload,
        p_correction_reason: correctionReason ?? null,
      } as never
    );

    if (error) {
      throwMappedRpcError(error);
    }

    return apiOk({ snapshot: data }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
