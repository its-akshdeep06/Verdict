"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Check, RefreshCw, ShieldCheck, Users, ArrowRight } from "lucide-react";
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
import { NoEventSelected } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { getMyTeam } from "@/services/verdictService";
import { useToast } from "@/components/ui/Toast";
import { formatShortDate } from "@/lib/formatters";

export default function ParticipantTeamPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const {
    state,
    currentUser,
    selectedEvent,
    createTeam,
    joinTeamByCode,
    regenerateInviteCode,
  } = useVerdict();

  const [newTeamName, setNewTeamName] = useState("");
  const [newTrackId, setNewTrackId] = useState(selectedEvent?.tracks[0]?.id ?? "");
  const [inviteInput, setInviteInput] = useState("");
  const [createError, setCreateError] = useState<string | undefined>();
  const [joinError, setJoinError] = useState<string | undefined>();
  const [copied, setCopied] = useState(false);

  if (!selectedEvent || !currentUser) {
    return (
      <WorkspaceShell requiredRole="participant" pageTitle="My Team" breadcrumb="Mission Scrolls">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  const team = getMyTeam(state, selectedEvent.id, currentUser.id);
  const track = team ? selectedEvent.tracks.find((t) => t.id === team.trackId) : undefined;
  const isLeader = team?.leaderId === currentUser.id;
  const isFull = team ? team.members.length >= selectedEvent.rules.maxTeamSize : false;
  const registrationOpen =
    selectedEvent.status === "Registration Open" ||
    selectedEvent.status === "Submission Open" ||
    selectedEvent.status === "Review Insights"; // Allow demo creation in Civic Ledger

  const handleCopy = () => {
    if (!team) return;
    navigator.clipboard?.writeText(team.inviteCode).catch(() => {});
    setCopied(true);
    pushToast("Invite code copied", team.inviteCode, "success");
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (newTeamName.trim().length < 2) {
      setCreateError("Enter a team name (at least 2 characters).");
      return;
    }
    setCreateError(undefined);
    const res = createTeam(
      selectedEvent.id,
      newTeamName,
      newTrackId || selectedEvent.tracks[0]?.id || ""
    );
    if (!res.ok) {
      setCreateError(res.error);
      return;
    }
    pushToast("Team created", `"${newTeamName}" is now active.`, "success");
    router.push("/participant/dashboard");
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteInput.trim()) {
      setJoinError("Enter an invitation code.");
      return;
    }
    setJoinError(undefined);
    const res = joinTeamByCode(selectedEvent.id, inviteInput);
    if (!res.ok) {
      setJoinError(res.error);
      return;
    }
    pushToast("Joined team", "Your membership has been added.", "success");
    router.push("/participant/dashboard");
  };

  return (
    <WorkspaceShell
      requiredRole="participant"
      pageTitle="My Team"
      breadcrumb={`Mission Scrolls · ${selectedEvent.name}`}
    >
      <PageTransition className="space-y-6">
        {!team ? (
          <>
            {!registrationOpen ? (
              <Card className="p-8 space-y-3">
                <StatusBadge status="Registration Closed" />
                <h2 className="font-editorial text-2xl font-semibold text-ink">
                  Team registration is closed for {selectedEvent.name}
                </h2>
                <p className="text-sm text-umber max-w-xl leading-relaxed">
                  New teams cannot be formed after the cutoff. View event details or
                  check published results if available.
                </p>
                <div className="pt-2">
                  <ButtonLink href={`/events/${selectedEvent.slug}`} variant="secondary">
                    View Event Details
                  </ButtonLink>
                </div>
              </Card>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Create Team */}
                <Card className="p-6 sm:p-8 space-y-5 border-t-[3px] border-t-pine">
                  <div className="space-y-1.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-pine font-semibold">
                      Option A · Lead a Team
                    </p>
                    <h2 className="font-editorial text-2xl font-semibold text-ink">
                      Create a New Team
                    </h2>
                    <p className="text-sm text-umber">
                      Solo entries are {selectedEvent.rules.soloAllowed ? "allowed" : "not allowed"}.
                      Maximum team size: {selectedEvent.rules.maxTeamSize} members.
                    </p>
                  </div>

                  <form onSubmit={handleCreate} className="space-y-4">
                    <Input
                      label="Team Name"
                      placeholder="e.g. Harborline Collective"
                      value={newTeamName}
                      onChange={(e) => setNewTeamName(e.target.value)}
                      error={createError}
                      required
                    />
                    <Select
                      label="Primary Track"
                      value={newTrackId || selectedEvent.tracks[0]?.id || ""}
                      onChange={(e) => setNewTrackId(e.target.value)}
                    >
                      {selectedEvent.tracks.map((trk) => (
                        <option key={trk.id} value={trk.id}>
                          {trk.name}
                        </option>
                      ))}
                    </Select>
                    <Button type="submit" className="w-full" size="lg">
                      Create Team
                    </Button>
                  </form>
                </Card>

                {/* Join Team */}
                <Card className="p-6 sm:p-8 space-y-5 border-t-[3px] border-t-ink">
                  <div className="space-y-1.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ash font-semibold">
                      Option B · Use Invite Code
                    </p>
                    <h2 className="font-editorial text-2xl font-semibold text-ink">
                      Join an Existing Team
                    </h2>
                    <p className="text-sm text-umber">
                      Ask your team leader for their event invite code (try{" "}
                      <code className="font-mono text-xs bg-bone px-1.5 py-0.5 text-ink">
                        VRD-MCR482
                      </code>{" "}
                      for Mercer Collective, or{" "}
                      <code className="font-mono text-xs bg-bone px-1.5 py-0.5 text-ink">
                        VRD-SGN901
                      </code>{" "}
                      to see the team-full guard).
                    </p>
                  </div>

                  <form onSubmit={handleJoin} className="space-y-4">
                    <Input
                      label="Invitation Code"
                      placeholder="VRD-XXXXXX"
                      value={inviteInput}
                      onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
                      error={joinError}
                      required
                    />
                    <Button type="submit" variant="secondary" className="w-full" size="lg">
                      Join Team
                    </Button>
                  </form>
                </Card>
              </div>
            )}
          </>
        ) : (
          /* Existing team view — incompatible create/join actions intentionally hidden */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-6">
              <Card className="p-6 sm:p-7 border-t-[3px] border-t-pine space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={team.status} />
                      {track && (
                        <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-umber bg-bone px-2 py-0.5 rounded-lg">
                          {track.name}
                        </span>
                      )}
                    </div>
                    <h2 className="font-editorial text-3xl font-semibold text-ink">
                      {team.name}
                    </h2>
                    <p className="text-xs text-ash">
                      Created {formatShortDate(team.createdAt)} · Submission authority:{" "}
                      <strong className="text-ink">Team Leader</strong>
                    </p>
                  </div>
                  <ButtonLink href="/participant/submission" size="sm">
                    Open Submission
                    <ArrowRight className="h-3.5 w-3.5" />
                  </ButtonLink>
                </div>

                <ProgressBar
                  value={team.members.length}
                  max={selectedEvent.rules.maxTeamSize}
                  tone={isFull ? "brass" : "pine"}
                  label={`Team Size: ${team.members.length} / ${selectedEvent.rules.maxTeamSize} members (min ${selectedEvent.rules.minTeamSize})`}
                />

                {isFull && (
                  <p className="text-xs text-brass bg-brass-soft border border-brass-border px-3.5 py-2.5 rounded-lg">
                    This team is at maximum capacity ({selectedEvent.rules.maxTeamSize} members).
                    Additional participants cannot join unless a spot opens.
                  </p>
                )}
              </Card>

              {/* Member Roster */}
              <Card className="overflow-hidden">
                <div className="px-6 py-4 bg-paper-soft border-b border-stone flex items-center justify-between">
                  <h3 className="font-editorial text-xl font-semibold text-ink flex items-center gap-2">
                    <Users className="h-4 w-4 text-pine" />
                    Team Roster
                  </h3>
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash">
                    {team.members.length} Active
                  </span>
                </div>
                <div className="divide-y divide-stone/75">
                  {team.members.map((member) => (
                    <div
                      key={member.userId}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-sm font-semibold text-ink flex items-center gap-2">
                          {member.name}
                          {member.isLeader && (
                            <span className="font-mono text-[9px] uppercase tracking-[0.1em] bg-pine-soft text-pine border border-pine-border px-1.5 py-0.5 rounded-lg">
                              Leader
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-ash">{member.email}</p>
                      </div>
                      <span className="text-xs text-umber">{member.roleLabel}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>

            {/* Right Column: Invite Code & Submission Ownership */}
            <div className="lg:col-span-4 space-y-5">
              <Card className="p-6 space-y-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                  Invitation Code
                </p>
                <div className="border border-stone-strong bg-paper-soft px-4 py-3 rounded-lg flex items-center justify-between gap-2">
                  <span className="font-mono text-base font-semibold tracking-[0.14em] text-ink">
                    {team.inviteCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    aria-label="Copy invite code"
                    className="text-umber hover:text-ink p-1 cursor-pointer"
                  >
                    {copied ? <Check className="h-4 w-4 text-pine" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>
                <p className="text-xs text-umber leading-relaxed">
                  {isFull
                    ? "Team is full — invite code cannot accept new members."
                    : "Share this code with teammates to join before the submission deadline."}
                </p>
                {isLeader && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      const res = regenerateInviteCode(team.id);
                      if (res.ok) {
                        pushToast("Invite code regenerated", `New code: ${res.id}`, "info");
                      }
                    }}
                    className="w-full"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Regenerate Code
                  </Button>
                )}
              </Card>

              <Card className="p-6 space-y-2.5 bg-paper-soft">
                <p className="text-xs font-semibold text-ink flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-pine" />
                  Submission Ownership
                </p>
                <p className="text-xs text-umber leading-relaxed">
                  All team members can prepare information. The team leader owns the
                  final locked submission action for {selectedEvent.name}.
                </p>
              </Card>
            </div>
          </div>
        )}
      </PageTransition>
    </WorkspaceShell>
  );
}
