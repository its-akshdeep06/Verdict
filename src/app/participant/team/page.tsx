"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Copy, Check, RefreshCw, ShieldCheck, Users, ArrowRight, Mail, LogOut } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import {
  Button,
  ButtonLink,
  Card,
  Input,
  ProgressBar,
  Select,
  StatusBadge,
} from "@/components/ui/Primitives";
import { EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { ConfirmDialog } from "@/components/ui/Overlays";
import { useVerdict } from "@/context/VerdictContext";
import { eventsApi, teamsApi } from "@/services/verdictService";
import { useToast } from "@/components/ui/Toast";
import { formatShortDate } from "@/lib/formatters";

type TeamApiData = Extract<Awaited<ReturnType<typeof teamsApi.getMine>>, { ok: true }>["data"];
type EventApiData = Extract<Awaited<ReturnType<typeof eventsApi.getBySlug>>, { ok: true }>["data"];

function ParticipantTeamPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { pushToast } = useToast();
  const {
    hydrated,
    currentUser,
    selectedEvent,
    events,
    selectEventByIdOrSlug,
    refreshSession,
  } = useVerdict();

  const inviteToken = searchParams.get("invite");
  const inviteEventSlug = searchParams.get("event");

  const [teamData, setTeamData] = useState<TeamApiData | null>(null);
  const [eventData, setEventData] = useState<EventApiData | null>(null);
  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [newTeamName, setNewTeamName] = useState("");
  const [newTrackId, setNewTrackId] = useState("");
  const [inviteInput, setInviteInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [createError, setCreateError] = useState<string | undefined>();
  const [joinError, setJoinError] = useState<string | undefined>();
  const [emailError, setEmailError] = useState<string | undefined>();
  const [issuedCode, setIssuedCode] = useState<string | null>(null);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [inviteStatus, setInviteStatus] = useState<string | null>(null);
  const processedInviteToken = useRef<string | null>(null);

  useEffect(() => {
    if (!inviteEventSlug || !events.length) return;
    selectEventByIdOrSlug(inviteEventSlug);
  }, [inviteEventSlug, events, selectEventByIdOrSlug]);

  const eventId = selectedEvent?.id;
  const eventSlug = selectedEvent?.slug;
  const eventIdRef = useRef<string | undefined>(eventId);
  const loading = Boolean(eventId && loadedEventId !== eventId);

  useEffect(() => {
    eventIdRef.current = eventId;
    // Clear event-scoped team forms, invite links, and confirmations on event changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNewTeamName("");
    setNewTrackId("");
    setInviteInput("");
    setEmailInput("");
    setCreateError(undefined);
    setJoinError(undefined);
    setEmailError(undefined);
    setIssuedCode(null);
    setInviteLink(null);
    setCopied(false);
    setBusy(false);
    setLeaveConfirmOpen(false);
    setInviteStatus(null);
  }, [eventId]);

  useEffect(() => {
    if (!eventId || !eventSlug || !currentUser) return;
    let active = true;

    Promise.all([
      teamsApi.getMine(eventSlug),
      eventsApi.getBySlug(eventSlug),
    ]).then(([teamResult, eventResult]) => {
      if (!active) return;
      if (!teamResult.ok) {
        setTeamData(null);
        setEventData(null);
        setLoadError(teamResult.error.message);
        setLoadedEventId(eventId);
        return;
      }
      if (!eventResult.ok) {
        setTeamData(teamResult.data);
        setEventData(null);
        setLoadError(eventResult.error.message);
        setLoadedEventId(eventId);
        return;
      }
      setTeamData(teamResult.data);
      setEventData(eventResult.data);
      setLoadError(null);
      setLoadedEventId(eventId);
    }).catch((error: unknown) => {
      if (!active) return;
      setTeamData(null);
      setEventData(null);
      setLoadError(error instanceof Error ? error.message : "Unable to load team data.");
      setLoadedEventId(eventId);
    });

    return () => {
      active = false;
    };
  }, [eventId, eventSlug, currentUser, reloadKey]);

  useEffect(() => {
    if (!hydrated || !currentUser || !inviteToken || !selectedEvent) return;
    if (inviteEventSlug && selectedEvent.slug !== inviteEventSlug) return;
    if (processedInviteToken.current === inviteToken) return;
    processedInviteToken.current = inviteToken;

    let active = true;
    setInviteStatus("Checking your team invitation…");

    (async () => {
      const membership = currentUser.memberships.find((item) => item.eventId === selectedEvent.id);
      let participantRole = membership?.role === "participant";

      if (!membership) {
        const joined = await eventsApi.join(selectedEvent.slug);
        if (!joined.ok) throw new Error(joined.error.message);
        if (joined.data.role !== "participant") {
          throw new Error("This account already has a different role in this event.");
        }
        participantRole = true;
      }

      if (!participantRole) {
        throw new Error("Only participant accounts can accept team invitations.");
      }

      const accepted = await teamsApi.acceptEmailInvite(inviteToken);
      if (!accepted.ok) throw new Error(accepted.error.message);

      await refreshSession();
      if (!active) return;
      setInviteStatus("Invitation accepted. Your team roster is refreshing.");
      setReloadKey((value) => value + 1);
      pushToast("Team invitation accepted", "You have joined the team.", "success");
      router.replace("/participant/team");
    })().catch((error: unknown) => {
      if (!active) return;
      const message = error instanceof Error ? error.message : "Unable to accept this invitation.";
      setInviteStatus(message);
      pushToast("Invitation not accepted", message, "error");
    });

    return () => {
      active = false;
    };
  }, [hydrated, currentUser, inviteToken, inviteEventSlug, selectedEvent, refreshSession, router, pushToast]);

  if (!hydrated) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="My Team" breadcrumb="Participant Workspace">
        <div className="py-16 text-center text-sm text-ash">Loading your team workspace…</div>
      </WorkspaceShell>
    );
  }

  if (!currentUser) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="My Team" breadcrumb="Participant Workspace">
        <EmptyState
          title="Sign in to manage your team"
          description="Team rosters and invitations are private to event participants. Sign in with the account invited to your team."
          action={<ButtonLink href="/login">Sign In</ButtonLink>}
        />
      </WorkspaceShell>
    );
  }

  if (!selectedEvent) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="My Team" breadcrumb="Participant Workspace">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  if (loading) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="My Team" breadcrumb={"Participant Workspace · " + selectedEvent.name}>
        <div className="py-16 text-center text-sm text-ash">Loading your private team information…</div>
      </WorkspaceShell>
    );
  }

  if (!teamData || !eventData) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="My Team" breadcrumb={"Participant Workspace · " + selectedEvent.name}>
        <EmptyState title="Team data unavailable" description={loadError ?? "Unable to load this event's team information."} action={<Button variant="secondary" onClick={() => { setLoadedEventId(null); setReloadKey((value) => value + 1); }}>Retry</Button>} />
      </WorkspaceShell>
    );
  }

  const { team, members, activeJoinCode, pendingInvitations } = teamData;
  const rules = eventData.rules;
  const tracks = eventData.tracks;
  const isLeader = Boolean(team?.isLeader);
  const isFull = Boolean(team && rules && members.length >= rules.max_team_size);
  const registrationOpen = ["Registration Open", "Submission Open"].includes(selectedEvent.status);
  const selectedTrack = team ? tracks.find((track) => track.id === team.trackId) : undefined;

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (newTeamName.trim().length < 2) {
      setCreateError("Enter a team name (at least 2 characters).");
      return;
    }
    const trackId = newTrackId || tracks[0]?.id;
    if (!trackId) {
      setCreateError("The organizer must publish at least one track before a team can be created.");
      return;
    }

    setBusy(true);
    const requestEventId = eventId;
    setCreateError(undefined);
    const result = await teamsApi.create(selectedEvent.slug, { name: newTeamName.trim(), trackId });
    if (eventIdRef.current !== requestEventId) return;
    setBusy(false);
    if (!result.ok) {
      setCreateError(result.error.message);
      return;
    }
    pushToast("Team created", "Your team is now active.", "success");
    setReloadKey((value) => value + 1);
  };

  const handleJoin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!inviteInput.trim()) {
      setJoinError("Enter the invitation code shared by your team leader.");
      return;
    }

    setBusy(true);
    const requestEventId = eventId;
    setJoinError(undefined);
    const result = await teamsApi.joinByCode(selectedEvent.slug, inviteInput.trim());
    if (eventIdRef.current !== requestEventId) return;
    setBusy(false);
    if (!result.ok) {
      setJoinError(result.error.message);
      return;
    }
    pushToast("Joined team", "Your membership has been added.", "success");
    setReloadKey((value) => value + 1);
  };

  const handleRotateCode = async () => {
    if (!team) return;
    setBusy(true);
    const requestEventId = eventId;
    const result = await teamsApi.rotateJoinCode(team.id, 72);
    if (eventIdRef.current !== requestEventId) return;
    setBusy(false);
    if (!result.ok) {
      pushToast("Unable to generate code", result.error.message, "error");
      return;
    }
    setIssuedCode(result.data.code);
    setInviteLink(null);
    setReloadKey((value) => value + 1);
    pushToast("New join code generated", "Copy it now. The plaintext code is only shown once.", "success");
  };

  const handleCopyCode = async () => {
    if (!issuedCode) return;
    try {
      await navigator.clipboard.writeText(issuedCode);
      setCopied(true);
      pushToast("Join code copied", "Share it only with people joining this event team.", "success");
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      pushToast("Copy unavailable", "Select and copy the code manually.", "error");
    }
  };

  const handleCopyInviteLink = async () => {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      pushToast("Invitation link copied", "Share it only with the intended teammate.", "success");
    } catch {
      pushToast("Copy unavailable", "Select and copy the invitation link manually.", "error");
    }
  };

  const handleRevokeCode = async () => {
    if (!team) return;
    setBusy(true);
    const requestEventId = eventId;
    const result = await teamsApi.revokeJoinCode(team.id);
    if (eventIdRef.current !== requestEventId) return;
    setBusy(false);
    if (!result.ok) {
      pushToast("Unable to revoke code", result.error.message, "error");
      return;
    }
    setIssuedCode(null);
    setReloadKey((value) => value + 1);
    pushToast("Join code revoked", "The previous code can no longer be used.", "success");
  };

  const handleEmailInvite = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!team || !emailInput.trim()) {
      setEmailError("Enter the invitee's email address.");
      return;
    }
    setBusy(true);
    const requestEventId = eventId;
    setEmailError(undefined);
    const result = await teamsApi.inviteByEmail(team.id, emailInput.trim());
    if (eventIdRef.current !== requestEventId) return;
    setBusy(false);
    if (!result.ok) {
      setEmailError(result.error.message);
      return;
    }
    setEmailInput("");
    setInviteLink(result.data.emailDelivery.sent ? null : result.data.inviteUrl);
    setReloadKey((value) => value + 1);
    if (result.data.emailDelivery.sent) {
      pushToast("Invitation email sent", "The recipient can accept after signing in with the invited email address.", "success");
    } else {
      pushToast("Invitation created", "Email delivery is not configured. Copy the secure invitation link below.", "info");
    }
  };

  const handleLeave = async () => {
    if (!team) return;
    setBusy(true);
    const requestEventId = eventId;
    const result = await teamsApi.leave(team.id);
    if (eventIdRef.current !== requestEventId) return;
    setBusy(false);
    if (!result.ok) {
      pushToast("Unable to leave team", result.error.message, "error");
      return;
    }
    setLeaveConfirmOpen(false);
    setIssuedCode(null);
    setReloadKey((value) => value + 1);
    pushToast(
      "Left team",
      result.data.new_leader_id ? "Team leadership was transferred automatically." : "Your team membership has ended.",
      "success"
    );
  };

  return (
    <WorkspaceShell
      requiredRole="participant"
      pageTitle="My Team"
      breadcrumb={"Participant Workspace · " + selectedEvent.name}
    >
      <PageTransition className="space-y-6">
        {inviteStatus && (
          <Card className="p-4 border-l-[3px] border-l-pine">
            <p className="text-sm text-ink">{inviteStatus}</p>
          </Card>
        )}

        {!team ? (
          <>
            {!registrationOpen ? (
              <Card className="p-8 space-y-3">
                <StatusBadge status="Team Formation Closed" />
                <h2 className="font-editorial text-2xl font-semibold text-ink">
                  Team formation is closed for {selectedEvent.name}
                </h2>
                <p className="text-sm text-umber max-w-xl leading-relaxed">
                  New teams and join-code memberships are blocked after the configured team-formation deadline.
                  An existing email invitation can still be checked above if it was issued for this event.
                </p>
                <div className="pt-2">
                  <ButtonLink href={`/events/${selectedEvent.slug}`} variant="secondary">View Event Details</ButtonLink>
                </div>
              </Card>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="p-6 sm:p-8 space-y-5 border-t-[3px] border-t-pine">
                  <div className="space-y-1.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-pine font-semibold">Option A · Lead a Team</p>
                    <h2 className="font-editorial text-2xl font-semibold text-ink">Create a New Team</h2>
                    <p className="text-sm text-umber">
                      Solo entries are {rules?.solo_allowed ? "allowed" : "not allowed"}.{" "}
                      Maximum team size: {rules?.max_team_size ?? "—"} members.
                    </p>
                  </div>
                  <form onSubmit={handleCreate} className="space-y-4">
                    <Input
                      label="Team Name"
                      placeholder="e.g. Harborline Collective"
                      value={newTeamName}
                      onChange={(event) => setNewTeamName(event.target.value)}
                      error={createError}
                      required
                    />
                    <Select
                      label="Primary Track"
                      value={newTrackId || tracks[0]?.id || ""}
                      onChange={(event) => setNewTrackId(event.target.value)}
                    >
                      {tracks.map((track) => <option key={track.id} value={track.id}>{track.name}</option>)}
                    </Select>
                    <Button type="submit" className="w-full" size="lg" disabled={busy || tracks.length === 0}>
                      {busy ? "Creating…" : "Create Team"}
                    </Button>
                  </form>
                </Card>

                <Card className="p-6 sm:p-8 space-y-5 border-t-[3px] border-t-ink">
                  <div className="space-y-1.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ash font-semibold">Option B · Use Join Code</p>
                    <h2 className="font-editorial text-2xl font-semibold text-ink">Join an Existing Team</h2>
                    <p className="text-sm text-umber">
                      Ask the team leader for the current event-specific join code. Codes are hashed on the server and can be revoked or rotated by the leader.
                    </p>
                  </div>
                  <form onSubmit={handleJoin} className="space-y-4">
                    <Input
                      label="Join Code"
                      placeholder="VRD-XXXXXX"
                      value={inviteInput}
                      onChange={(event) => setInviteInput(event.target.value.toUpperCase())}
                      error={joinError}
                      required
                    />
                    <Button type="submit" variant="secondary" className="w-full" size="lg" disabled={busy}>
                      {busy ? "Joining…" : "Join Team"}
                    </Button>
                  </form>
                  <p className="text-xs text-ash leading-relaxed">
                    Email invitations are accepted through their private invitation link and must be opened using the invited email account.
                  </p>
                </Card>
              </div>
            )}
          </>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-6">
              <Card className="p-6 sm:p-7 border-t-[3px] border-t-pine space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={team.status} />
                      {selectedTrack && (
                        <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-umber bg-bone px-2 py-0.5 rounded-lg">
                          {selectedTrack.name}
                        </span>
                      )}
                    </div>
                    <h2 className="font-editorial text-3xl font-semibold text-ink">{team.name}</h2>
                    <p className="text-xs text-ash">
                      Created {formatShortDate(team.createdAt)} · Submission authority: <strong className="text-ink">Team Leader</strong>
                    </p>
                  </div>
                  <ButtonLink href="/participant/submission" size="sm">
                    Open Submission <ArrowRight className="h-3.5 w-3.5" />
                  </ButtonLink>
                </div>

                {rules && (
                  <ProgressBar
                    value={members.length}
                    max={rules.max_team_size}
                    tone={isFull ? "brass" : "pine"}
                    label={`Team Size: ${members.length} / ${rules.max_team_size} members (min ${rules.min_team_size})`}
                  />
                )}

                {isFull && (
                  <p className="text-xs text-brass bg-brass-soft border border-brass-border px-3.5 py-2.5 rounded-lg">
                    This team is at maximum capacity. Additional participants cannot join unless a spot opens.
                  </p>
                )}
              </Card>

              <Card className="overflow-hidden">
                <div className="px-6 py-4 bg-paper-soft border-b border-stone flex items-center justify-between">
                  <h3 className="font-editorial text-xl font-semibold text-ink flex items-center gap-2">
                    <Users className="h-4 w-4 text-pine" /> Team Roster
                  </h3>
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash">{members.length} Active</span>
                </div>
                <div className="divide-y divide-stone/75">
                  {members.map((member) => (
                    <div key={member.userId} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-ink flex items-center gap-2">
                          {member.name}
                          {member.isLeader && (
                            <span className="font-mono text-[9px] uppercase tracking-[0.1em] bg-pine-soft text-pine border border-pine-border px-1.5 py-0.5 rounded-lg">Leader</span>
                          )}
                        </p>
                        {isLeader && <p className="text-xs text-ash">{member.email}</p>}
                      </div>
                      <span className="text-xs text-umber">{member.roleLabel}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>

            <div className="lg:col-span-4 space-y-5">
              {isLeader && (
                <>
                  <Card className="p-6 space-y-4">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">Shareable Join Code</p>
                    {issuedCode ? (
                      <div className="border border-stone-strong bg-paper-soft px-4 py-3 rounded-lg flex items-center justify-between gap-2">
                        <span className="font-mono text-base font-semibold tracking-[0.14em] text-ink">{issuedCode}</span>
                        <button type="button" onClick={handleCopyCode} aria-label="Copy join code" className="text-umber hover:text-ink p-1 cursor-pointer">
                          {copied ? <Check className="h-4 w-4 text-pine" /> : <Copy className="h-4 w-4" />}
                        </button>
                      </div>
                    ) : (
                      <p className="text-sm text-umber leading-relaxed">
                        {activeJoinCode
                          ? `An active code exists until ${formatShortDate(activeJoinCode.expires_at)}. Its plaintext is not stored, so rotate it to issue a new code you can share.`
                          : "No active join code exists. Generate one to invite teammates using a shareable code."}
                      </p>
                    )}
                    <div className="flex flex-col gap-2">
                      <Button variant="secondary" size="sm" onClick={handleRotateCode} className="w-full" disabled={busy}>
                        <RefreshCw className="h-3.5 w-3.5" /> Generate / Rotate Code
                      </Button>
                      {activeJoinCode && (
                        <Button variant="ghost" size="sm" onClick={handleRevokeCode} className="w-full" disabled={busy}>
                          Revoke Active Code
                        </Button>
                      )}
                    </div>
                    {activeJoinCode && (
                      <p className="text-[11px] text-ash">
                        {activeJoinCode.use_count} uses
                        {activeJoinCode.max_uses ? ` of ${activeJoinCode.max_uses}` : ""} · Expires {formatShortDate(activeJoinCode.expires_at)}
                      </p>
                    )}
                    <p className="text-[11px] text-ash">Generated code is shown only once. Keep it private to your intended teammates.</p>
                  </Card>

                  <Card className="p-6 space-y-4">
                    <div className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-pine" />
                      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">Invite by Email</p>
                    </div>
                    <form onSubmit={handleEmailInvite} className="space-y-3">
                      <Input
                        label="Teammate Email"
                        type="email"
                        placeholder="teammate@example.com"
                        value={emailInput}
                        onChange={(event) => setEmailInput(event.target.value)}
                        error={emailError}
                        required
                      />
                      <Button type="submit" variant="secondary" size="sm" className="w-full" disabled={busy}>
                        Send Team Invitation
                      </Button>
                    </form>
                    {inviteLink && (
                      <div className="space-y-2 rounded-lg border border-brass-border bg-brass-soft p-3">
                        <p className="text-xs text-umber">Email could not be delivered. Share this private invitation link with the intended recipient:</p>
                        <button type="button" onClick={() => void handleCopyInviteLink()} aria-label="Copy team invitation link" className="text-xs font-medium text-ink underline break-all text-left">{inviteLink}</button>
                      </div>
                    )}
                    {pendingInvitations.length > 0 && (
                      <div className="space-y-2 border-t border-stone pt-3">
                        <p className="text-xs font-semibold text-ink">Pending invitations</p>
                        {pendingInvitations.map((invitation) => (
                          <div key={invitation.id} className="flex items-center justify-between gap-2 text-xs">
                            <span className="text-umber truncate">{invitation.email}</span>
                            <span className="text-ash shrink-0">Until {formatShortDate(invitation.expires_at)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </>
              )}

              <Card className="p-6 space-y-2.5 bg-paper-soft">
                <p className="text-xs font-semibold text-ink flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-pine" /> Submission Ownership
                </p>
                <p className="text-xs text-umber leading-relaxed">
                  All team members can view their team&apos;s project submission. Only the team leader can edit and submit it for {selectedEvent.name}.
                </p>
              </Card>

              <Card className="p-6 space-y-3">
                <p className="text-xs font-semibold text-ink">Team membership</p>
                <p className="text-xs text-umber leading-relaxed">
                  Leaving the team transfers leadership automatically to the longest-standing remaining active member when the leader leaves.
                </p>
                <Button variant="ghost" size="sm" className="w-full text-vermilion" disabled={busy} onClick={() => setLeaveConfirmOpen(true)}>
                  <LogOut className="h-3.5 w-3.5" /> Leave Team
                </Button>
              </Card>
            </div>
          </div>
        )}
        <ConfirmDialog
          open={leaveConfirmOpen}
          onClose={() => setLeaveConfirmOpen(false)}
          onConfirm={handleLeave}
          title="Leave this team?"
          description="You will lose access to this team’s workspace. If you are the leader, leadership will transfer automatically to the longest-standing remaining active member."
          confirmLabel="Leave team"
          tone="danger" loading={busy}
        />
      </PageTransition>
    </WorkspaceShell>
  );
}

export default function ParticipantTeamPage() {
  return (
    <React.Suspense fallback={<div className="py-16 text-center text-sm text-ash">Loading team workspace…</div>}>
      <ParticipantTeamPageContent />
    </React.Suspense>
  );
}
