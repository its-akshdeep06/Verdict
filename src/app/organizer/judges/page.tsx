"use client";

import React, { useEffect, useRef, useState } from "react";
import { UserPlus, AlertTriangle, Copy, Mail, RefreshCw } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Button, Card, Input, StatusBadge } from "@/components/ui/Primitives";
import { DataTable, EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { Drawer, Modal } from "@/components/ui/Overlays";
import { useVerdict } from "@/context/VerdictContext";
import { organizerApi } from "@/services/verdictService";
import { useToast } from "@/components/ui/Toast";

interface JudgeConflict {
  assignmentId: string;
  submissionId: string;
  reason: string | null;
}

interface JudgeRow {
  id: string;
  name: string;
  email: string;
  title: string;
  organization: string;
  expertise: string[];
  roleStatus: string;
  assignedCount: number;
  completedCount: number;
  pendingCount: number;
  conflicts: JudgeConflict[];
}

interface PendingInvite {
  id: string;
  email: string;
  role: string;
  invitee_name: string | null;
  invitee_title: string | null;
  invitee_organization: string | null;
  expires_at: string;
  created_at: string;
}

type JudgesResponse = Extract<Awaited<ReturnType<typeof organizerApi.judges>>, { ok: true }>["data"];

function mapJudgeRows(result: JudgesResponse): { judges: JudgeRow[]; invitations: PendingInvite[] } {
  return {
    judges: result.judges.map((raw) => {
      const row = raw as Record<string, unknown>;
      return {
        id: String(row.id ?? ""),
        name: String(row.name ?? "Judge"),
        email: String(row.email ?? ""),
        title: String(row.title ?? ""),
        organization: String(row.organization ?? ""),
        expertise: Array.isArray(row.expertise) ? row.expertise.filter((value): value is string => typeof value === "string") : [],
        roleStatus: String(row.roleStatus ?? "Invited"),
        assignedCount: Number(row.assignedCount ?? 0),
        completedCount: Number(row.completedCount ?? 0),
        pendingCount: Number(row.pendingCount ?? 0),
        conflicts: Array.isArray(row.conflicts)
          ? row.conflicts.map((conflict) => {
              const item = conflict as Record<string, unknown>;
              return {
                assignmentId: String(item.assignmentId ?? ""),
                submissionId: String(item.submissionId ?? ""),
                reason: typeof item.reason === "string" ? item.reason : null,
              };
            })
          : [],
      };
    }),
    invitations: result.pendingInvitations.map((raw) => raw as unknown as PendingInvite),
  };
}

export default function OrganizerJudgesPage() {
  const { pushToast } = useToast();
  const { hydrated, currentUser, selectedEvent } = useVerdict();
  const [judges, setJudges] = useState<JudgeRow[]>([]);
  const [pendingInvitations, setPendingInvitations] = useState<PendingInvite[]>([]);
  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [selectedJudge, setSelectedJudge] = useState<JudgeRow | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [title, setTitle] = useState("");
  const [organization, setOrganization] = useState("");
  const [expertise, setExpertise] = useState("");
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);

  const eventId = selectedEvent?.id;
  const eventSlug = selectedEvent?.slug;
  const eventIdRef = useRef<string | undefined>(eventId);
  useEffect(() => {
    eventIdRef.current = eventId;
    // Clear event-scoped roster details and invitation state on event changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedJudge(null);
    setInviteOpen(false);
    setInviteUrl(null);
    setName("");
    setEmail("");
    setTitle("");
    setOrganization("");
    setExpertise("");
    setPosting(false);
  }, [eventId]);
  const loading = Boolean(eventId && loadedEventId !== eventId);

  useEffect(() => {
    if (!eventId || !eventSlug || !currentUser) return;
    let active = true;
    organizerApi.judges(eventSlug).then((result) => {
      if (!active) return;
      if (!result.ok) {
        setJudges([]);
        setPendingInvitations([]);
        setLoadError(result.error.message);
        setLoadedEventId(eventId);
        return;
      }
      const mapped = mapJudgeRows(result.data);
      setJudges(mapped.judges);
      setPendingInvitations(mapped.invitations);
      setLoadError(null);
      setLoadedEventId(eventId);
    }).catch((error: unknown) => {
      if (!active) return;
      setJudges([]);
      setPendingInvitations([]);
      setLoadError(error instanceof Error ? error.message : "Unable to load judge roster.");
      setLoadedEventId(eventId);
    });
    return () => { active = false; };
  }, [eventId, eventSlug, currentUser, reloadKey]);

  if (!hydrated) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Judge Management" breadcrumb="Organizer Workspace"><div className="py-16 text-center text-sm text-ash">Loading judge roster…</div></WorkspaceShell>;
  }

  if (!selectedEvent || !currentUser) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Judge Management" breadcrumb="Organizer Workspace"><NoEventSelected /></WorkspaceShell>;
  }

  if (loading) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Judge Management" breadcrumb={"Organizer Workspace · " + selectedEvent.name}><div className="py-16 text-center text-sm text-ash">Loading invited judges and assignments…</div></WorkspaceShell>;
  }

  if (loadError) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Judge Management" breadcrumb={"Organizer Workspace · " + selectedEvent.name}><EmptyState title="Judge roster unavailable" description={loadError} action={<Button variant="secondary" onClick={() => { setLoadedEventId(null); setReloadKey((value) => value + 1); }}>Retry</Button>} /></WorkspaceShell>;
  }

  const handleInvite = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!eventSlug || posting) return;
    setPosting(true);
    const requestEventId = eventId;
    const result = await organizerApi.inviteJudge(eventSlug, {
      email: email.trim(),
      role: "judge",
      name: name.trim(),
      title: title.trim(),
      organization: organization.trim(),
      expertise: expertise.split(",").map((item) => item.trim()).filter(Boolean),
    });
    if (eventIdRef.current !== requestEventId) return;
    setPosting(false);
    if (!result.ok) {
      pushToast("Invitation not created", result.error.message, "error");
      return;
    }

    setInviteUrl(result.data.emailDelivery.sent ? null : result.data.inviteUrl);
    setName("");
    setEmail("");
    setTitle("");
    setOrganization("");
    setExpertise("");
    setInviteOpen(false);
    setReloadKey((value) => value + 1);
    if (result.data.emailDelivery.sent) {
      pushToast("Judge invitation sent", "The invitation email was accepted by the configured email provider.", "success");
    } else {
      pushToast("Invitation created", "Email delivery is unavailable. Share the secure invitation link with the intended judge.", "info");
    }
  };

  const handleCopyInvite = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      pushToast("Invitation link copied", "Share it only with the invited judge.", "success");
    } catch {
      pushToast("Copy unavailable", "Select and copy the invitation link manually.", "error");
    }
  };

  return (
    <WorkspaceShell
      requiredRole="organizer"
      pageTitle="Judge Management"
      breadcrumb={"Organizer Workspace · " + selectedEvent.name}
    >
      <PageTransition className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-umber">
            Event-scoped judge access is granted only through an accepted invitation. Assignment load and conflict declarations are read from the live roster.
          </p>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setReloadKey((value) => value + 1)}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
            <Button onClick={() => setInviteOpen(true)} size="sm">
              <UserPlus className="h-3.5 w-3.5" /> Invite Judge
            </Button>
          </div>
        </div>

        {inviteUrl && (
          <Card className="p-4 border-l-[3px] border-l-brass space-y-2">
            <p className="text-xs font-semibold text-ink flex items-center gap-2"><Mail className="h-4 w-4 text-brass" /> Secure judge invitation link</p>
            <p className="text-xs text-umber">The email provider did not send this invitation. Share this link directly with the intended judge.</p>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input value={inviteUrl} readOnly aria-label="Judge invitation link" />
              <Button variant="secondary" size="sm" onClick={() => void handleCopyInvite()}><Copy className="h-3.5 w-3.5" /> Copy</Button>
            </div>
          </Card>
        )}

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-editorial text-lg font-semibold text-ink">Active Judge Roster</h3>
            <StatusBadge status={judges.length + " judges"} />
          </div>
          {judges.length === 0 ? (
            <EmptyState title="No judges invited yet" description="Invite the event's judging panel. Judge access is activated only after the invitation is accepted." action={<Button size="sm" onClick={() => setInviteOpen(true)}>Invite First Judge</Button>} />
          ) : (
            <DataTable
              rows={judges}
              onRowClick={(judge) => setSelectedJudge(judge)}
              columns={[
                {
                  key: "name",
                  header: "Judge",
                  render: (judge) => (
                    <div>
                      <p className="font-semibold text-ink">{judge.name}</p>
                      <p className="text-xs text-ash">{judge.organization}</p>
                    </div>
                  ),
                },
                { key: "status", header: "Role Status", render: (judge) => <StatusBadge status={judge.roleStatus} /> },
                { key: "assigned", header: "Assigned", render: (judge) => <span className="font-mono text-xs tabular-nums">{judge.assignedCount}</span> },
                { key: "completed", header: "Completed", render: (judge) => <span className="font-mono text-xs text-pine font-semibold tabular-nums">{judge.completedCount}</span> },
                { key: "pending", header: "Pending", render: (judge) => <span className="font-mono text-xs text-umber tabular-nums">{judge.pendingCount}</span> },
                {
                  key: "conflicts",
                  header: "Conflicts",
                  render: (judge) => judge.conflicts.length > 0
                    ? <StatusBadge status={judge.conflicts.length + " declared"} />
                    : <span className="font-mono text-[10px] text-ash uppercase">None</span>,
                },
              ]}
            />
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-editorial text-lg font-semibold text-ink">Pending Invitations</h3>
            <StatusBadge status={pendingInvitations.length + " pending"} />
          </div>
          {pendingInvitations.length === 0 ? (
            <p className="text-sm text-ash">No pending judge invitations.</p>
          ) : (
            <div className="divide-y divide-stone">
              {pendingInvitations.map((invitation) => (
                <div key={invitation.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-ink">{invitation.invitee_name || invitation.email}</p>
                    <p className="text-xs text-ash">{invitation.email} · {invitation.invitee_organization || "Organization not supplied"}</p>
                  </div>
                  <div className="text-xs text-umber">
                    Expires {new Date(invitation.expires_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Drawer
          open={Boolean(selectedJudge)}
          onClose={() => setSelectedJudge(null)}
          title={selectedJudge?.name ?? ""}
          subtitle={selectedJudge?.title}
        >
          {selectedJudge && (
            <div className="space-y-5 text-sm">
              <div className="flex items-center justify-between border-b border-stone pb-3 gap-3">
                <StatusBadge status={selectedJudge.roleStatus} />
                <span className="text-xs text-ash break-all">{selectedJudge.email}</span>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash mb-1.5">Organization</p>
                <p className="text-ink">{selectedJudge.organization || "—"}</p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash mb-2">Expertise Domains</p>
                {selectedJudge.expertise.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedJudge.expertise.map((item) => <span key={item} className="font-mono text-[10px] uppercase bg-bone px-2 py-0.5 text-ink rounded-lg">{item}</span>)}
                  </div>
                ) : <p className="text-xs text-ash">No expertise domains supplied.</p>}
              </div>
              {selectedJudge.conflicts.length > 0 && (
                <div className="border border-vermilion-border bg-vermilion-soft/60 p-4 rounded-lg space-y-2">
                  <p className="text-xs font-semibold text-vermilion flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4" /> Declared Conflicts
                  </p>
                  {selectedJudge.conflicts.map((conflict) => (
                    <div key={conflict.assignmentId} className="text-xs text-ink space-y-0.5">
                      <p className="font-mono text-[10px] text-ash">Submission {conflict.submissionId}</p>
                      <p>{conflict.reason || "Conflict declared."}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </Drawer>

        <Modal
          open={inviteOpen}
          onClose={() => setInviteOpen(false)}
          title="Invite Judge to Judge Workspace"
          description="The invitation is scoped to this event. The judge gains access only after accepting it with the invited email account."
          size="sm"
        >
          <form onSubmit={(event) => void handleInvite(event)} className="space-y-4">
            <Input label="Full Name" value={name} onChange={(event) => setName(event.target.value)} required />
            <Input label="Email Address" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            <Input label="Title / Role" value={title} onChange={(event) => setTitle(event.target.value)} required />
            <Input label="Organization" value={organization} onChange={(event) => setOrganization(event.target.value)} required />
            <Input label="Expertise (comma-separated)" placeholder="Systems, Privacy, Transit" value={expertise} onChange={(event) => setExpertise(event.target.value)} />
            <div className="flex justify-end gap-2 pt-2 border-t border-stone">
              <Button variant="secondary" onClick={() => setInviteOpen(false)} disabled={posting}>Cancel</Button>
              <Button type="submit" loading={posting} disabled={posting}>Send Invitation</Button>
            </div>
          </form>
        </Modal>
      </PageTransition>
    </WorkspaceShell>
  );
}
