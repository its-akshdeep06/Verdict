import { z } from "zod";
import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseJsonBody } from "@/server/http/parse";

const createEventSchema = z.object({
  name: z.string().trim().min(3).max(120),
  tagline: z.string().trim().min(5).max(180),
  description: z.string().max(5000).default(""),
  organizerOrg: z.string().max(160).default(""),
  contactEmail: z.string().email().max(254),
  location: z.string().max(200).default(""),
  format: z.enum(["Online", "Hybrid", "In-Person"]),
  timezone: z.string().min(1).max(80),
  eligibility: z.string().max(1000).default(""),
  schedule: z.object({
    registrationOpensAt: z.string().datetime(),
    registrationClosesAt: z.string().datetime(),
    teamFormationClosesAt: z.string().datetime(),
    eventStartsAt: z.string().datetime(),
    eventEndsAt: z.string().datetime(),
    submissionOpensAt: z.string().datetime(),
    submissionClosesAt: z.string().datetime(),
    judgingStartsAt: z.string().datetime(),
    judgingClosesAt: z.string().datetime(),
    resultsAnnouncementAt: z.string().datetime(),
  }),
  tracks: z.array(z.object({
    name: z.string().trim().min(2).max(100),
    description: z.string().max(1000).default(""),
    position: z.number().int().min(1),
  })).min(1).max(20),
  rules: z.object({
    soloAllowed: z.boolean(),
    minTeamSize: z.number().int().min(1).max(20),
    maxTeamSize: z.number().int().min(1).max(20),
    judgesRequiredPerProject: z.number().int().min(1).max(10),
    scoreScaleMax: z.number().int().min(5).max(100),
  }),
});

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: events, error } = await supabase
      .from("events")
      .select("id, slug, docket_code, name, tagline, description, organizer_org, location, format, status, featured, iana_timezone, created_at")
      .eq("is_public", true)
      .order("featured", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);

    const publicEvents = await Promise.all((events ?? []).map(async (event) => {
      const [{ data: schedule, error: scheduleError }, { data: tracks, error: tracksError }] = await Promise.all([
        supabase.from("event_schedules").select("event_starts_at").eq("event_id", event.id).maybeSingle(),
        supabase.from("event_tracks").select("id, name").eq("event_id", event.id).order("position", { ascending: true }),
      ]);
      if (scheduleError) throw new Error(scheduleError.message);
      if (tracksError) throw new Error(tracksError.message);
      return { ...event, event_start: schedule?.event_starts_at ?? null, tracks: tracks ?? [] };
    }));

    return apiOk({ events: publicEvents });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      throw new DomainError(401, "UNAUTHORIZED", "Sign in before creating an event.");
    }
    if (!authData.user.email_confirmed_at) {
      throw new DomainError(403, "FORBIDDEN", "Verify your email before creating an event.");
    }

    const body = await parseJsonBody(request, createEventSchema);
    try { new Intl.DateTimeFormat("en-US", { timeZone: body.timezone }).format(new Date()); } catch { throw new DomainError(422, "VALIDATION_ERROR", "Enter a valid IANA timezone."); }
    const { data, error } = await supabase.rpc("create_event_with_setup" as never, {
      p_payload: body,
    } as never);
    if (error) {
      const message = error.message || "Unable to create this event.";
      const status = message.includes("UNAUTHORIZED") ? 401
        : message.includes("FORBIDDEN") ? 403
        : message.includes("VALIDATION_ERROR") ? 422 : 500;
      throw new DomainError(status, status === 422 ? "VALIDATION_ERROR" : status === 403 ? "FORBIDDEN" : status === 401 ? "UNAUTHORIZED" : "INTERNAL_ERROR", message.replace(/^[A-Z_]+:\s*/, ""));
    }

    return apiOk({ event: data });
  } catch (err) {
    return handleApiError(err);
  }
}
