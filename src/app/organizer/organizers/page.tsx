"use client";

import React, { useEffect, useRef, useState } from "react";
import { UserPlus, Copy, RefreshCw, ShieldCheck } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Button, Card, Input, StatusBadge } from "@/components/ui/Primitives";
import { EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { Modal } from "@/components/ui/Overlays";
import { useVerdict } from "@/context/VerdictContext";
import { organizerApi } from "@/services/verdictService";
import { useToast } from "@/components/ui/Toast";

type Organizer = { id: string; name: string; email: string; joinedAt: string };
type Invitation = { id: string; email: string; invitee_name: string | null; invitee_title: string | null; invitee_organization: string | null; expires_at: string; created_at: string };

export default function OrganizerManagementPage() {
  const { hydrated, currentUser, selectedEvent } = useVerdict();
  const { pushToast } = useToast();
  const [organizers, setOrganizers] = useState<Organizer[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loadedEvent, setLoadedEvent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [title, setTitle] = useState("");
  const [organization, setOrganization] = useState("");
  const [posting, setPosting] = useState(false);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);

  const slug = selectedEvent?.slug;
  const eventId = selectedEvent?.id;
  const eventIdRef = useRef<string | undefined>(eventId);
  useEffect(() => {
    eventIdRef.current = eventId;
    // Clear event-scoped invitation state on event changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(false);
    setInviteUrl(null);
    setName("");
    setEmail("");
    setTitle("");
    setOrganization("");
    setPosting(false);
  }, [eventId]);
  useEffect(() => {
    if (!slug || !eventId || !currentUser) return;
    let active = true;
    organizerApi.organizers(slug).then((result) => {
      if (!active) return;
      if (!result.ok) {
        setError(result.error.message);
        setOrganizers([]);
        setInvitations([]);
      } else {
        setError(null);
        setOrganizers(result.data.organizers);
        setInvitations(result.data.pendingInvitations);
      }
      setLoadedEvent(eventId);
    }).catch((reason: unknown) => {
      if (!active) return;
      setError(reason instanceof Error ? reason.message : "Unable to load organizers.");
      setOrganizers([]);
      setInvitations([]);
      setLoadedEvent(eventId);
    });
    return () => { active = false; };
  }, [slug, eventId, currentUser, reload]);

  const handleInvite = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!slug || posting) return;
    setPosting(true);
    const requestEventId = eventId;
    const result = await organizerApi.inviteJudge(slug, {
      email: email.trim(), role: "organizer", name: name.trim(),
      title: title.trim(), organization: organization.trim(),
    });
    if (eventIdRef.current !== requestEventId) return;
    setPosting(false);
    if (!result.ok) {
      pushToast("Invitation not created", result.error.message, "error");
      return;
    }
    setInviteUrl(result.data.emailDelivery.sent ? null : result.data.inviteUrl);
    setName(""); setEmail(""); setTitle(""); setOrganization("");
    setOpen(false);
    setReload((value) => value + 1);
    pushToast(
      result.data.emailDelivery.sent ? "Organizer invitation sent" : "Invitation created",
      result.data.emailDelivery.sent
        ? "The invitation email was accepted by the configured email provider."
        : "Email delivery is unavailable. Share the secure invitation link with the intended organizer.",
      result.data.emailDelivery.sent ? "success" : "info"
    );
  };

  const copyInvite = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      pushToast("Invitation link copied", "Share it only with the invited organizer.", "success");
    } catch {
      pushToast("Copy unavailable", "Select and copy the invitation link manually.", "error");
    }
  };

  if (!hydrated) return <WorkspaceShell requiredRole="organizer" pageTitle="Organizer Management"><div className="py-16 text-center text-sm text-ash">Loading organizer access…</div></WorkspaceShell>;
  if (!selectedEvent || !currentUser) return <WorkspaceShell requiredRole="organizer" pageTitle="Organizer Management"><NoEventSelected /></WorkspaceShell>;
  if (loadedEvent !== eventId) return <WorkspaceShell requiredRole="organizer" pageTitle="Organizer Management"><div className="py-16 text-center text-sm text-ash">Loading organizers…</div></WorkspaceShell>;

  return (
    <WorkspaceShell requiredRole="organizer" pageTitle="Organizer Management" breadcrumb={"Organizer Workspace · " + selectedEvent.name}>
      <PageTransition className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-umber">Manage who can administer this event. Access is granted only after the invited person signs in with the invited email and accepts.</p>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setReload((value) => value + 1)}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
            <Button size="sm" onClick={() => setOpen(true)}><UserPlus className="h-3.5 w-3.5" /> Invite Organizer</Button>
          </div>
        </div>
        {error && <EmptyState title="Organizer list unavailable" description={error} action={<Button variant="secondary" onClick={() => { setLoadedEvent(null); setReload((value) => value + 1); }}>Retry</Button>} />}
        {inviteUrl && <Card className="p-4 space-y-2 border-l-[3px] border-l-brass">
          <p className="text-xs font-semibold text-ink flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-brass" /> Secure organizer invitation link</p>
          <Input value={inviteUrl} readOnly aria-label="Organizer invitation link" />
          <Button variant="secondary" size="sm" onClick={() => void copyInvite()}><Copy className="h-3.5 w-3.5" /> Copy link</Button>
        </Card>}
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between"><h2 className="font-editorial text-lg font-semibold text-ink">Active Organizers</h2><StatusBadge status={organizers.length + " organizers"} /></div>
          {organizers.length === 0 ? <p className="text-sm text-ash">No active organizers found.</p> : <div className="divide-y divide-stone">
            {organizers.map((person) => <div key={person.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <div><p className="text-sm font-semibold text-ink">{person.name}</p><p className="text-xs text-ash">{person.email}</p></div>
              <p className="text-xs text-umber">Joined {new Date(person.joinedAt).toLocaleDateString("en-IN", { dateStyle: "medium" })}</p>
            </div>)}
          </div>}
        </Card>
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between"><h2 className="font-editorial text-lg font-semibold text-ink">Pending Invitations</h2><StatusBadge status={invitations.length + " pending"} /></div>
          {invitations.length === 0 ? <p className="text-sm text-ash">No pending organizer invitations.</p> : <div className="divide-y divide-stone">
            {invitations.map((invite) => <div key={invite.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <div><p className="text-sm font-semibold text-ink">{invite.invitee_name || invite.email}</p><p className="text-xs text-ash">{invite.email} · {invite.invitee_organization || "Organization not supplied"}</p></div>
              <p className="text-xs text-umber">Expires {new Date(invite.expires_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
            </div>)}
          </div>}
        </Card>
        <Modal open={open} onClose={() => setOpen(false)} title="Invite Event Organizer" description="This grants organizer access to this event only, after the invitee accepts using the invited email account." size="sm">
          <form onSubmit={(event) => void handleInvite(event)} className="space-y-4">
            <Input label="Full Name" value={name} onChange={(event) => setName(event.target.value)} required />
            <Input label="Email Address" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            <Input label="Title / Role" value={title} onChange={(event) => setTitle(event.target.value)} />
            <Input label="Organization" value={organization} onChange={(event) => setOrganization(event.target.value)} />
            <div className="flex justify-end gap-2 pt-2 border-t border-stone">
              <Button variant="secondary" onClick={() => setOpen(false)} disabled={posting}>Cancel</Button>
              <Button type="submit" loading={posting} disabled={posting}>Send Invitation</Button>
            </div>
          </form>
        </Modal>
      </PageTransition>
    </WorkspaceShell>
  );
}
