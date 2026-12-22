"use client";

import React, { useMemo, useState } from "react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { StatusBadge } from "@/components/ui/Primitives";
import { DataTable, FilterBar, NoEventSelected, SearchInput } from "@/components/ui/DataDisplay";
import { Drawer } from "@/components/ui/Overlays";
import { useVerdict } from "@/context/VerdictContext";
import type { Team } from "@/types/verdict";
import { formatShortDate } from "@/lib/formatters";

export default function OrganizerTeamsPage() {
  const { state, selectedEvent } = useVerdict();
  const [search, setSearch] = useState("");
  const [trackFilter, setTrackFilter] = useState("all");
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);

  const teams = useMemo(() => {
    if (!selectedEvent) return [];
    return state.teams.filter((t) => {
      if (t.eventId !== selectedEvent.id) return false;
      if (trackFilter !== "all" && t.trackId !== trackFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        t.name.toLowerCase().includes(q) ||
        t.inviteCode.toLowerCase().includes(q) ||
        t.members.some((m) => m.name.toLowerCase().includes(q))
      );
    });
  }, [state.teams, selectedEvent, trackFilter, search]);

  if (!selectedEvent) {
    return (
      <WorkspaceShell requiredRole="organizer" pageTitle="Teams & Participants" breadcrumb="Command Hall">
        <NoEventSelected />
      </WorkspaceShell>
    );
  }

  return (
    <WorkspaceShell
      requiredRole="organizer"
      pageTitle="Teams & Participants"
      breadcrumb={`Command Hall · ${selectedEvent.name}`}
    >
      <PageTransition className="space-y-5">
        <p className="text-sm text-umber">
          <strong className="text-ink font-tabular">{teams.length}</strong> registered teams shown.
          Click any row to inspect member roster and invite details.
        </p>

        <FilterBar>
          <select
            aria-label="Filter teams by track"
            value={trackFilter}
            onChange={(e) => setTrackFilter(e.target.value)}
            className="bg-ivory border border-stone-strong rounded-lg px-3 py-2 text-xs font-medium text-ink cursor-pointer"
          >
            <option value="all">All Tracks</option>
            {selectedEvent.tracks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <SearchInput value={search} onChange={setSearch} placeholder="Search team, member, or code…" />
        </FilterBar>

        <DataTable
          rows={teams}
          onRowClick={(team) => setSelectedTeam(team)}
          columns={[
            {
              key: "name",
              header: "Team Name",
              render: (t) => <span className="font-editorial text-lg font-semibold text-ink">{t.name}</span>,
            },
            {
              key: "leader",
              header: "Leader",
              render: (t) => t.members.find((m) => m.isLeader)?.name ?? "—",
            },
            {
              key: "members",
              header: "Size",
              render: (t) => (
                <span className="font-mono text-xs font-tabular text-ink">
                  {t.members.length} / {selectedEvent.rules.maxTeamSize}
                </span>
              ),
            },
            {
              key: "track",
              header: "Track",
              render: (t) => {
                const trk = selectedEvent.tracks.find((tr) => tr.id === t.trackId);
                return (
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] bg-bone px-2 py-0.5 text-umber rounded-lg">
                    {trk?.name ?? "—"}
                  </span>
                );
              },
            },
            {
              key: "status",
              header: "Status",
              render: (t) => <StatusBadge status={t.status} />,
            },
          ]}
        />

        <Drawer
          open={Boolean(selectedTeam)}
          onClose={() => setSelectedTeam(null)}
          title={selectedTeam?.name ?? ""}
          subtitle={selectedTeam ? `Invite Code: ${selectedTeam.inviteCode}` : undefined}
        >
          {selectedTeam && (
            <div className="space-y-6">
              <div className="flex items-center justify-between text-xs border-b border-stone pb-4">
                <StatusBadge status={selectedTeam.status} />
                <span className="font-mono text-ash">
                  Created {formatShortDate(selectedTeam.createdAt)}
                </span>
              </div>

              <div className="space-y-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                  Members ({selectedTeam.members.length} / {selectedEvent.rules.maxTeamSize})
                </p>
                <div className="divide-y divide-stone border border-stone bg-paper-soft rounded-lg">
                  {selectedTeam.members.map((m) => (
                    <div key={m.userId} className="p-3.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {m.name}{" "}
                          {m.isLeader && (
                            <span className="font-mono text-[9px] uppercase text-pine ml-1">
                              Leader
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-ash">{m.email}</p>
                      </div>
                      <span className="text-xs text-umber">{m.roleLabel}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </Drawer>
      </PageTransition>
    </WorkspaceShell>
  );
}
