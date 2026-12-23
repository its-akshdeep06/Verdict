import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireEventRole } from "@/server/auth/guards";
import { resolveEventByIdOrSlug } from "@/server/domain/events";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseJsonBody } from "@/server/http/parse";
import { saveRubricVersionSchema } from "@/lib/schemas";
import { writeAuditLog } from "@/server/audit";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer", "judge", "participant"]);

    const { data: versions } = await ctx.supabase
      .from("rubric_versions")
      .select("id, version_number, status, locked_at, created_at")
      .eq("event_id", event.id)
      .order("version_number", { ascending: false });

    const versionIds = (versions ?? []).map((v) => v.id);
    const { data: criteria } = versionIds.length
      ? await ctx.supabase
          .from("rubric_criteria")
          .select("id, rubric_version_id, position, name, description, weight, max_score, required_comment")
          .in("rubric_version_id", versionIds)
          .order("position", { ascending: true })
      : { data: [] };

    return apiOk({
      versions: (versions ?? []).map((v) => ({
        ...v,
        criteria: (criteria ?? []).filter((c) => c.rubric_version_id === v.id),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/** Creates a NEW immutable rubric version (weights validated to exactly 100%). */
export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const event = await resolveEventByIdOrSlug(supabase, slug);
    const ctx = await requireEventRole(event.id, ["organizer"]);
    const body = await parseJsonBody(request, saveRubricVersionSchema);

    const { data: latest } = await ctx.supabase
      .from("rubric_versions")
      .select("version_number")
      .eq("event_id", event.id)
      .order("version_number", { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextVersion = (latest?.version_number ?? 0) + 1;

    const { data: version, error: vErr } = await ctx.supabase
      .from("rubric_versions")
      .insert({
        event_id: event.id,
        version_number: nextVersion,
        status: "active",
        created_by: ctx.user.id,
      })
      .select("id, version_number, status, created_at")
      .single();

    if (vErr || !version) {
      throw new DomainError(500, "INTERNAL_ERROR", "Unable to create rubric version.");
    }

    const { error: cErr } = await ctx.supabase.from("rubric_criteria").insert(
      body.criteria.map((c, idx) => ({
        rubric_version_id: version.id,
        position: idx + 1,
        name: c.name,
        description: c.description,
        weight: c.weight,
        max_score: c.maxScore,
        required_comment: c.requiredComment,
      }))
    );

    if (cErr) {
      throw new DomainError(500, "INTERNAL_ERROR", "Unable to save rubric criteria.");
    }

    await writeAuditLog(ctx.supabase, {
      eventId: event.id,
      actorUserId: ctx.user.id,
      actorRole: "organizer",
      action: "rubric.version_created",
      entityType: "rubric_version",
      entityId: version.id,
      newValue: { versionNumber: nextVersion, criteriaCount: body.criteria.length },
    });

    return apiOk({ version }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
