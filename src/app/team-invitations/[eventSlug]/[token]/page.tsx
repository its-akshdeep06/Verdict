"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowRight, MailCheck, ShieldCheck } from "lucide-react";
import { PublicShell } from "@/components/layout/PublicShell";
import { PageTransition } from "@/components/ui/Motion";
import { ButtonLink, Card } from "@/components/ui/Primitives";
import { EmptyState, Skeleton } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { eventsApi, teamsApi } from "@/services/verdictService";
import { useToast } from "@/components/ui/Toast";

export default function AcceptTeamInvitationPage() {
  const params = useParams<{ eventSlug: string; token: string }>();
  const eventSlug = params?.eventSlug ?? "";
  const token = params?.token ?? "";
  const router = useRouter();
  const { pushToast } = useToast();
  const { hydrated, currentUser, refreshSession, selectEventByIdOrSlug } = useVerdict();

  const [eventName, setEventName] = useState<string | null>(null);
  const [eventId, setEventId] = useState<string | null>(null);
  const [eventLoaded, setEventLoaded] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [inviteStatus, setInviteStatus] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const processedToken = useRef<string | null>(null);

  useEffect(() => {
    if (!eventSlug) return;
    let active = true;
    eventsApi.getBySlug(eventSlug).then((result) => {
      if (!active) return;
      if (!result.ok) {
        setLoadError(result.error.message);
        setEventLoaded(eventSlug);
        return;
      }
      setEventName(result.data.event.name);
      setEventId(result.data.event.id);
      setLoadError(null);
      setEventLoaded(eventSlug);
    }).catch((error: unknown) => {
      if (!active) return;
      setLoadError(error instanceof Error ? error.message : "Unable to load this event.");
      setEventLoaded(eventSlug);
    });
    return () => {
      active = false;
    };
  }, [eventSlug, retryCount]);

  useEffect(() => {
    if (!hydrated || !currentUser || eventLoaded !== eventSlug || loadError || !eventId || !token) return;
    if (processedToken.current === token) return;
    processedToken.current = token;

    let active = true;
    (async () => {
      const membership = currentUser.memberships.find((item) => item.eventId === eventId);
      if (membership && membership.role !== "participant") {
        throw new Error("This account already has a different role in the event.");
      }

      if (!membership) {
        const joined = await eventsApi.join(eventSlug);
        if (!joined.ok) throw new Error(joined.error.message);
        if (joined.data.role !== "participant") {
          throw new Error("This invitation can only be accepted by a participant account.");
        }
      }

      const accepted = await teamsApi.acceptEmailInvite(token);
      if (!accepted.ok) throw new Error(accepted.error.message);

      await refreshSession();
      if (!active) return;
      selectEventByIdOrSlug(eventSlug);
      setInviteStatus("Your team invitation has been accepted.");
      pushToast("Team invitation accepted", "You have joined the event team.", "success");
      router.push("/participant/team");
    })().catch((error: unknown) => {
      if (!active) return;
      const message = error instanceof Error ? error.message : "Unable to accept this invitation.";
      setInviteStatus(message);
      pushToast("Invitation not accepted", message, "error");
    });

    return () => {
      active = false;
    };
  }, [hydrated, currentUser, eventId, eventLoaded, eventSlug, loadError, token, refreshSession, selectEventByIdOrSlug, pushToast, router, retryCount]);

  const redirectPath = `/team-invitations/${encodeURIComponent(eventSlug)}/${encodeURIComponent(token)}`;

  return (
    <PublicShell>
      <PageTransition>
        <section className="min-h-[calc(100svh-68px)] max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16 flex items-center">
          {eventLoaded !== eventSlug ? (
            <Card role="status" aria-busy="true" className="w-full p-8 sm:p-10 space-y-4">
              <Skeleton className="h-12 w-12" />
              <Skeleton className="h-3 w-36" />
              <Skeleton className="h-8 w-4/5" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <Skeleton className="h-11" />
                <Skeleton className="h-11" />
              </div>
              <span className="sr-only">Loading invitation details</span>
            </Card>
          ) : loadError ? (
            <EmptyState
              title="Invitation event unavailable"
              description={loadError}
              action={
                <div className="flex flex-wrap justify-center gap-3">
                  <ButtonLink href="/events">Explore Events</ButtonLink>
                  <button type="button" onClick={() => { setEventLoaded(null); setLoadError(null); setRetryCount((value) => value + 1); }} className="text-xs font-semibold text-ink underline underline-offset-4">Try Again</button>
                </div>
              }
            />
          ) : !hydrated ? (
            <Card className="p-8 text-center text-sm text-ash">Checking your secure session…</Card>
          ) : !currentUser ? (
            <Card className="p-8 sm:p-10 space-y-5 border-t-[3px] border-t-pine">
              <div className="h-12 w-12 rounded-xl border border-pine-border bg-pine-soft flex items-center justify-center">
                <MailCheck className="h-5 w-5 text-pine" />
              </div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-pine font-semibold">Private Team Invitation</p>
              <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-ink">You’ve been invited to join a team</h1>
              <p className="text-sm text-umber leading-relaxed">
                This invitation is for <strong>{eventName}</strong>. Sign in with the email address that received the invitation. New participants can create an account using that same address.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <ButtonLink href={`/login?redirect=${encodeURIComponent(redirectPath)}`} className="flex-1">
                  Sign In <ArrowRight className="h-4 w-4" />
                </ButtonLink>
                <ButtonLink href={`/register?redirect=${encodeURIComponent(redirectPath)}`} variant="secondary" className="flex-1">
                  Create Participant Account
                </ButtonLink>
              </div>
              <p className="text-xs text-ash">For security, the invitation can only be accepted by the invited email address after email verification.</p>
            </Card>
          ) : inviteStatus ? (
            <Card className="p-8 sm:p-10 space-y-5">
              <div className="h-12 w-12 rounded-xl border border-stone bg-paper-soft flex items-center justify-center">
                <ShieldCheck className="h-5 w-5 text-pine" />
              </div>
              <h1 className="font-editorial text-3xl font-semibold text-ink">Invitation status</h1>
              <p className="text-sm text-umber leading-relaxed">{inviteStatus}</p>
              <div className="flex flex-wrap gap-3">
                <ButtonLink href="/participant/team">Open My Team</ButtonLink>
                <ButtonLink href="/events" variant="secondary">Explore Events</ButtonLink>
                {!inviteStatus.includes("accepted") && (
                  <button
                    type="button"
                    onClick={() => {
                      processedToken.current = null;
                      setInviteStatus(null);
                      setRetryCount((value) => value + 1);
                    }}
                    className="text-xs font-semibold text-ink underline underline-offset-4"
                  >
                    Try Again
                  </button>
                )}
              </div>
            </Card>
          ) : (
            <Card className="p-8 sm:p-10 space-y-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-pine font-semibold">Private Team Invitation</p>
              <h1 className="font-editorial text-3xl font-semibold text-ink">Accepting your invitation</h1>
              <p className="text-sm text-umber leading-relaxed">
                We’re checking your verified account, event membership, and invitation status for {eventName}.
              </p>
              <div className="animate-pulse text-xs text-ash">Securely validating invitation…</div>
            </Card>
          )}
        </section>
      </PageTransition>
    </PublicShell>
  );
}
