"use client";

import React, { useState } from "react";
import { UserPlus, AlertTriangle } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Button, Input, StatusBadge } from "@/components/ui/Primitives";
import { DataTable, NoEventSelected } from "@/components/ui/DataDisplay";
import { Drawer, Modal } from "@/components/ui/Overlays";
import { useVerdict } from "@/context/VerdictContext";
import { useToast } from "@/components/ui/Toast";
import type { JudgeProfile } from "@/types/verdict";

export default function OrganizerJudgesPage() {
  const { pushToast } = useToast();
  const { state, selectedEvent, inviteJudge } = useVerdict();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [selectedJudge, setSelectedJudge] = useState<JudgeProfile | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [title, setTitle] = useState("");
  const [org, setOrg] = useState("");
  const [expertise, setExpertise] = useState("");

  if (!selectedEvent) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Judge Management" breadcrumb="Command Hall">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  const judges = state.judges.filter((j) => j.eventId === selectedEvent.id);
  const assignments = state.assignments.filter(
    (a) => a.eventId === selectedEvent.id && a.conflictState !== "Declared"
  );

  const rows = judges.map((judge) => {
    const jAssigned = assignments.filter((a) => a.judgeId === judge.id);
    const completed = jAssigned.filter((a) => a.status === "Submitted").length;
    return {
      ...judge,
      assignedCount: jAssigned.length,
      completedCount: completed,
      pendingCount: jAssigned.length - completed,
    };
  });

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const res = inviteJudge(selectedEvent.id, {
      name,
      email,
      title,
      organization: org,
      expertise: expertise
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    });
    if (!res.ok) {
      pushToast("Invite failed", res.error, "error");
      return;
    }
    setName("");
    setEmail("");
    setTitle("");
    setOrg("");
    setExpertise("");
    setInviteOpen(false);
    pushToast("Judge invited", "Added to Review Chamber roster.", "success");
  };

  return (
    <WorkspaceShell
      requiredRole="organizer"
      pageTitle="Judge Management"
      breadcrumb={`Command Hall · ${selectedEvent.name}`}
    >
      <PageTransition className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-umber">
            Judge roles are invitation-controlled only. Track assignment load and declared
            conflicts before finalizing panels.
          </p>
          <Button onClick={() => setInviteOpen(true)} size="sm">
            <UserPlus className="h-3.5 w-3.5" />
            Invite Judge
          </Button>
        </div>

        <DataTable
          rows={rows}
          onRowClick={(j) => setSelectedJudge(j)}
          columns={[
            {
              key: "name",
              header: "Judge",
              render: (j) => (
                <div>
                  <p className="font-semibold text-ink">{j.name}</p>
                  <p className="text-xs text-ash">{j.organization}</p>
                </div>
              ),
            },
            {
              key: "status",
              header: "Role Status",
              render: (j) => <StatusBadge status={j.roleStatus} />,
            },
            {
              key: "assigned",
              header: "Assigned",
              render: (j) => <span className="font-mono text-xs font-tabular">{j.assignedCount}</span>,
            },
            {
              key: "completed",
              header: "Completed",
              render: (j) => (
                <span className="font-mono text-xs font-tabular text-pine font-semibold">
                  {j.completedCount}
                </span>
              ),
            },
            {
              key: "pending",
              header: "Pending",
              render: (j) => (
                <span className="font-mono text-xs font-tabular text-umber">
                  {j.pendingCount}
                </span>
              ),
            },
            {
              key: "conflicts",
              header: "Conflicts",
              render: (j) =>
                j.declaredConflictSubmissionIds.length > 0 ? (
                  <StatusBadge status={`${j.declaredConflictSubmissionIds.length} conflict`} />
                ) : (
                  <span className="font-mono text-[10px] text-ash uppercase">None</span>
                ),
            },
          ]}
        />

        <Drawer
          open={Boolean(selectedJudge)}
          onClose={() => setSelectedJudge(null)}
          title={selectedJudge?.name ?? ""}
          subtitle={selectedJudge?.title}
        >
          {selectedJudge && (
            <div className="space-y-5 text-sm">
              <div className="flex items-center justify-between border-b border-stone pb-3">
                <StatusBadge status={selectedJudge.roleStatus} />
                <span className="text-xs text-ash">{selectedJudge.email}</span>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash mb-1.5">
                  Organization
                </p>
                <p className="text-ink">{selectedJudge.organization}</p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash mb-2">
                  Expertise Domains
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedJudge.expertise.map((ex) => (
                    <span key={ex} className="font-mono text-[10px] uppercase bg-bone px-2 py-0.5 text-ink rounded-lg">
                      {ex}
                    </span>
                  ))}
                </div>
              </div>
              {selectedJudge.declaredConflictSubmissionIds.length > 0 && (
                <div className="border border-vermilion-border bg-vermilion-soft/60 p-4 rounded-lg space-y-2">
                  <p className="text-xs font-semibold text-vermilion flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4" />
                    Declared Conflicts
                  </p>
                  {selectedJudge.declaredConflictSubmissionIds.map((subId) => {
                    const sub = state.submissions.find((s) => s.id === subId);
                    return (
                      <div key={subId} className="text-xs text-ink">
                        <strong>{sub?.title ?? subId}:</strong>{" "}
                        {selectedJudge.conflictNotes?.[subId] ?? "Conflict declared."}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </Drawer>

        <Modal
          open={inviteOpen}
          onClose={() => setInviteOpen(false)}
          title="Invite Judge to Review Chamber"
          description="Invited judges receive access solely to their assigned dossiers inside this event."
          size="sm"
        >
          <form onSubmit={handleInvite} className="space-y-4">
            <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} required />
            <Input label="Email Address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <Input label="Title / Role" value={title} onChange={(e) => setTitle(e.target.value)} required />
            <Input label="Organization" value={org} onChange={(e) => setOrg(e.target.value)} required />
            <Input
              label="Expertise (comma-separated)"
              placeholder="Systems, Privacy, Transit"
              value={expertise}
              onChange={(e) => setExpertise(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-stone">
              <Button variant="secondary" onClick={() => setInviteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Send Invitation</Button>
            </div>
          </form>
        </Modal>
      </PageTransition>
    </WorkspaceShell>
  );
}
