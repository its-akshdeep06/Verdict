"use client";

import React, { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowRight, MailCheck, ShieldCheck } from "lucide-react";
import { PublicShell } from "@/components/layout/PublicShell";
import { PageTransition } from "@/components/ui/Motion";
import { ButtonLink, Card } from "@/components/ui/Primitives";
import { EmptyState } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { eventsApi } from "@/services/verdictService";
import { useToast } from "@/components/ui/Toast";

export default function AcceptEventInvitationPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";
  const router = useRouter();
  const { pushToast } = useToast();
  const {
    hydrated,
    currentUser,
    refreshSession,
    loadEventByIdOrSlug,
  } = useVerdict();

  const processed = useRef<string | null>(null);
  const [status, setStatus] = useState<"waiting" | "accepting" | "accepted" | "error">("waiting");
  const [message, setMessage] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!hydrated || !currentUser || !token || processed.current === token) return;
    processed.current = token;
    let active = true;

    (async () => {
      setStatus("accepting");
      const result = await eventsApi.acceptEventInvitation(token);
      if (!result.ok) throw new Error(result.error.message);

      await refreshSession();
      const loaded = await loadEventByIdOrSlug(result.data.event_id);
      if (!loaded) {
        throw new Error("Invitation accepted, but the event workspace could not be loaded. Contact the event organizer.");
      }

      if (!active) return;
      setStatus("accepted");
      setMessage("Your event invitation has been accepted. Opening your assigned workspace.");
      pushToast("Event invitation accepted", "Your event-scoped access is now active.", "success");
      router.replace(result.data.role === "judge" ? "/judge/dashboard" : "/organizer/dashboard");
    })().catch((error: unknown) => {
      if (!active) return;
      const reason = error instanceof Error ? error.message : "Unable to accept this invitation.";
      setStatus("error");
      setMessage(reason);
      pushToast("Invitation not accepted", reason, "error");
    });

    return () => {
      active = false;
    };
  }, [hydrated, currentUser, token, refreshSession, loadEventByIdOrSlug, pushToast, router, retry]);

  const returnPath = "/event-invitations/" + encodeURIComponent(token);

  return (
    <PublicShell>
      <PageTransition>
        <section className="max-w-3xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
          {!hydrated ? (
            <Card className="p-8 text-center text-sm text-ash">Checking your secure session…</Card>
          ) : !currentUser ? (
            <Card className="p-8 sm:p-10 space-y-5 border-t-[3px] border-t-pine">
              <div className="h-12 w-12 rounded-xl border border-pine-border bg-pine-soft flex items-center justify-center">
                <MailCheck className="h-5 w-5 text-pine" />
              </div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-pine font-semibold">Private Event Invitation</p>
              <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-ink">You’ve been invited to VERDICT</h1>
              <p className="text-sm text-umber leading-relaxed">
                Sign in with the email address that received this invitation. New invitees can create an account using that same address; the event role is granted only after the invitation is accepted.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <ButtonLink href={"/login?redirect=" + encodeURIComponent(returnPath)} className="flex-1">
                  Sign In <ArrowRight className="h-4 w-4" />
                </ButtonLink>
                <ButtonLink href={"/register?redirect=" + encodeURIComponent(returnPath)} variant="secondary" className="flex-1">
                  Create Account
                </ButtonLink>
              </div>
              <p className="text-xs text-ash">For security, this invitation is bound to the email address entered by the event organizer and requires a verified account.</p>
            </Card>
          ) : status === "error" ? (
            <EmptyState
              title="Invitation could not be accepted"
              description={message ?? "The invitation is invalid, expired, revoked, or intended for a different email address."}
              action={
                <button
                  type="button"
                  onClick={() => {
                    processed.current = null;
                    setMessage(null);
                    setStatus("waiting");
                    setRetry((value) => value + 1);
                  }}
                  className="text-xs font-semibold text-ink underline underline-offset-4 cursor-pointer"
                >
                  Try Again
                </button>
              }
            />
          ) : (
            <Card className="p-8 sm:p-10 space-y-4 text-center">
              <div className="h-12 w-12 rounded-xl border border-pine-border bg-pine-soft flex items-center justify-center mx-auto">
                <ShieldCheck className="h-5 w-5 text-pine" />
              </div>
              <h1 className="font-editorial text-3xl font-semibold text-ink">
                {status === "accepted" ? "Invitation accepted" : "Accepting your invitation"}
              </h1>
              <p className="text-sm text-umber leading-relaxed">
                {message ?? "We’re verifying the invitation, activating its event-scoped role, and loading your workspace."}
              </p>
              {status === "accepted" && (
                <ButtonLink href="/events">Explore Events</ButtonLink>
              )}
              {status === "accepting" && <p className="text-xs text-ash animate-pulse">Securely validating invitation…</p>}
            </Card>
          )}
        </section>
      </PageTransition>
    </PublicShell>
  );
}
