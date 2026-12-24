"use client";

import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Users, FileText } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Button, Card, Input, StatusBadge } from "@/components/ui/Primitives";
import { DataTable, EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { Drawer } from "@/components/ui/Overlays";
import { useVerdict } from "@/context/VerdictContext";
import { teamsApi } from "@/services/verdictService";
import { formatDateTime } from "@/lib/formatters";

interface TeamMemberRow {
  userId: string;
  name: string;
  email: string;
  roleLabel: string;
  isLeader: boolean;
  joinedAt: string | null;
}

interface TeamRow {
  id: string;
  name: string;
  trackName: string;
  leaderName: string;
  status: string;
  createdAt: string | null;
  members: TeamMemberRow[];
  submissionTitle: string | null;
  submissionStatus: string | null;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function mapTeams(response: { teams: Array<Record<string, unknown>> }): TeamRow[] {
  return response.teams.map((raw) => {
    const track = record(raw.track);
    const leader = record(raw.leader);
    const submission = record(raw.submission);
    const members = Array.isArray(raw.members) ? raw.members : [];
    const mappedMembers: TeamMemberRow[] = members.map((value) => {
      const member = record(value);
      const profile = record(member.profile);
      return {
        userId: text(member.userId ?? member.user_id ?? member.id),
        name: text(member.name ?? profile.full_name, "Team Member"),
        email: text(member.email ?? profile.email),
        roleLabel: text(member.roleLabel ?? member.role_label, "Member"),
        isLeader: Boolean(member.isLeader ?? member.is_leader),
        joinedAt: text(member.joinedAt ?? member.joined_at) || null,
      };
    });
    const leaderMember = mappedMembers.find((member) => member.isLeader);
    return {
      id: text(raw.id),
      name: text(raw.name, "Unnamed Team"),
      trackName: text(raw.trackName ?? raw.track_name ?? track.name, "Unassigned"),
      leaderName: text(raw.leaderName ?? raw.leader_name ?? leader.full_name ?? leader.name ?? leaderMember?.name, "Not assigned"),
      status: text(raw.status, "Active"),
      createdAt: text(raw.createdAt ?? raw.created_at) || null,
      members: mappedMembers,
      submissionTitle: text(submission.title) || null,
      submissionStatus: text(submission.status) || null,
    };
  });
}

export default function OrganizerTeamsPage() {
  const { hydrated, currentUser, selectedEvent } = useVerdict();
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");
  const [selectedTeam, setSelectedTeam] = useState<TeamRow | null>(null);

  const eventId = selectedEvent?.id;
  const eventSlug = selectedEvent?.slug;
  const loading = Boolean(eventId && loadedEventId !== eventId);

  useEffect(() => {
    // Close the selected team drawer when switching event workspaces.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedTeam(null);
    setQuery("");
  }, [eventId]);

  useEffect(() => {
    if (!eventId || !eventSlug || !currentUser) return;
    let active = true;
    teamsApi.listAll(eventSlug).then((result) => {
      if (!active) return;
      if (!result.ok) {
        setTeams([]);
        setLoadError(result.error.message);
        setLoadedEventId(eventId);
        return;
      }
      setTeams(mapTeams(result.data));
      setLoadError(null);
      setLoadedEventId(eventId);
    }).catch((error: unknown) => {
      if (!active) return;
      setTeams([]);
      setLoadError(error instanceof Error ? error.message : "Unable to load event teams.");
      setLoadedEventId(eventId);
    });
    return () => { active = false; };
  }, [eventId, eventSlug, currentUser, reloadKey]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return teams;
    return teams.filter((team) =>
      [team.name, team.trackName, team.leaderName, team.submissionTitle ?? ""]
        .some((value) => value.toLowerCase().includes(term)) ||
      team.members.some((member) => member.name.toLowerCase().includes(term))
    );
  }, [teams, query]);

  if (!hydrated) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Team Registry" breadcrumb="Organizer Workspace"><div className="py-16 text-center text-sm text-ash">Loading team registry…</div></WorkspaceShell>;
  }

  if (!selectedEvent || !currentUser) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Team Registry" breadcrumb="Organizer Workspace"><NoEventSelected /></WorkspaceShell>;
  }

  if (loading) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Team Registry" breadcrumb={"Organizer Workspace · " + selectedEvent.name}><div className="py-16 text-center text-sm text-ash">Loading registered teams…</div></WorkspaceShell>;
  }

  if (loadError) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Team Registry" breadcrumb={"Organizer Workspace · " + selectedEvent.name}><EmptyState title="Team registry unavailable" description={loadError} action={<Button variant="secondary" onClick={() => { setLoadedEventId(null); setReloadKey((value) => value + 1); }}>Retry</Button>} /></WorkspaceShell>;
  }

  return (
    <WorkspaceShell requiredRole="organizer" pageTitle="Team Registry" breadcrumb={"Organizer Workspace · " + selectedEvent.name}>
      <PageTransition className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-umber">Organizer-only roster view. Participant-facing team membership and invitations remain managed through Participant Workspace.</p>
          <Button variant="secondary" size="sm" onClick={() => setReloadKey((value) => value + 1)}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <Stat label="Teams" value={teams.length} />
          <Stat label="Team Members" value={teams.reduce((total, team) => total + team.members.length, 0)} />
          <Stat label="Projects started" value={teams.filter((team) => Boolean(team.submissionTitle)).length} />
        </div>

        <Card className="p-5 space-y-4">
          <Input aria-label="Search teams and participants" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search team, leader, member, track, or project…" />
          {filtered.length === 0 ? (
            <EmptyState icon={Users} title="No matching teams" description={teams.length === 0 ? "Teams appear here after participants create or join them." : "Try a different search term."} />
          ) : (
            <DataTable
              rows={filtered}
              onRowClick={(team) => setSelectedTeam(team)}
              columns={[
                { key: "team", header: "Team", render: (team) => <div><p className="font-semibold text-ink">{team.name}</p><p className="text-xs text-ash">{team.trackName}</p></div> },
                { key: "leader", header: "Team Leader", render: (team) => <span className="text-xs text-ink">{team.leaderName}</span> },
                { key: "members", header: "Members", render: (team) => <span className="font-mono text-xs tabular-nums">{team.members.length}</span> },
                { key: "submission", header: "Submission", render: (team) => team.submissionStatus ? <StatusBadge status={team.submissionStatus} /> : <span className="text-xs text-ash">Not started</span> },
                { key: "status", header: "Team Status", render: (team) => <StatusBadge status={team.status} /> },
              ]}
            />
          )}
        </Card>

        <Drawer open={Boolean(selectedTeam)} onClose={() => setSelectedTeam(null)} title={selectedTeam?.name ?? ""} subtitle={selectedTeam?.trackName}>
          {selectedTeam && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div><p className="font-mono text-[10px] uppercase text-ash">Leader</p><p className="text-ink mt-1">{selectedTeam.leaderName}</p></div>
                <div><p className="font-mono text-[10px] uppercase text-ash">Created</p><p className="text-ink mt-1">{selectedTeam.createdAt ? formatDateTime(selectedTeam.createdAt, selectedEvent.timezone) : "—"}</p></div>
              </div>
              <div className="space-y-2">
                <h3 className="font-editorial text-lg font-semibold text-ink flex items-center gap-2"><Users className="h-4 w-4" /> Team Roster</h3>
                <div className="divide-y divide-stone border border-stone rounded-lg">
                  {selectedTeam.members.map((member) => (
                    <div key={member.userId} className="p-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink">{member.name}</p>
                        <p className="text-xs text-ash">{member.email || "Email hidden"} · {member.roleLabel}</p>
                      </div>
                      {member.isLeader && <StatusBadge status="Leader" />}
                    </div>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="font-editorial text-lg font-semibold text-ink flex items-center gap-2"><FileText className="h-4 w-4" /> Submission</h3>
                {selectedTeam.submissionTitle ? (
                  <div className="border border-stone bg-paper-soft rounded-lg p-3">
                    <p className="text-sm font-semibold text-ink">{selectedTeam.submissionTitle}</p>
                    <p className="text-xs text-ash mt-1">{selectedTeam.submissionStatus}</p>
                  </div>
                ) : <p className="text-xs text-ash">No submission draft exists for this team.</p>}
              </div>
            </div>
          )}
        </Drawer>
      </PageTransition>
    </WorkspaceShell>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return <Card className="p-4"><p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash">{label}</p><p className="font-editorial text-2xl font-semibold text-ink mt-1">{value}</p></Card>;
}
