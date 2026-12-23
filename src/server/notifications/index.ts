import { Resend } from "resend";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

export interface EmailSendResult {
  sent: boolean;
  provider: "resend" | "none";
  reason?: string;
  id?: string;
}

/**
 * Server-only transactional email adapter backed by Resend.
 * Uses RESEND_API_KEY and EMAIL_FROM (never NEXT_PUBLIC_*).
 * When credentials are absent, reports honest `sent: false` without faking delivery.
 */
export async function sendTransactionalEmail(payload: {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
}): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    return {
      sent: false,
      provider: "none",
      reason: "RESEND_NOT_CONFIGURED: Set RESEND_API_KEY and EMAIL_FROM server-side to enable email delivery.",
    };
  }

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
      text: payload.text,
    });

    if (error) {
      return { sent: false, provider: "resend", reason: error.message };
    }

    return { sent: true, provider: "resend", id: data?.id };
  } catch (err) {
    return {
      sent: false,
      provider: "resend",
      reason: err instanceof Error ? err.message : "Email dispatch failed.",
    };
  }
}

export async function createInAppNotification(
  supabase: SupabaseClient<Database>,
  input: {
    eventId: string;
    recipientUserId: string;
    title: string;
    body: string;
    href?: string;
  }
): Promise<void> {
  const { error } = await supabase.from("notifications").insert({
    event_id: input.eventId,
    recipient_user_id: input.recipientUserId,
    title: input.title,
    body: input.body,
    href: input.href ?? null,
  });

  if (error) {
    console.error("[VERDICT NOTIFY] Failed to persist notification:", error.message);
  }
}

export async function notifyEventOrganizers(
  supabase: SupabaseClient<Database>,
  eventId: string,
  title: string,
  body: string,
  href?: string
): Promise<void> {
  const { data: organizers } = await supabase
    .from("event_memberships")
    .select("user_id")
    .eq("event_id", eventId)
    .eq("role", "organizer")
    .eq("status", "active");

  if (!organizers || organizers.length === 0) return;

  await supabase.from("notifications").insert(
    organizers.map((org) => ({
      event_id: eventId,
      recipient_user_id: org.user_id,
      title,
      body,
      href: href ?? null,
    }))
  );
}
