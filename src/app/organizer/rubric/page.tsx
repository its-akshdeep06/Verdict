"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Save, ShieldCheck, Trash2, Copy, RefreshCw } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PageTransition } from "@/components/ui/Motion";
import { Button, Card, Input, StatusBadge, Textarea, ProgressBar } from "@/components/ui/Primitives";
import { EmptyState, NoEventSelected } from "@/components/ui/DataDisplay";
import { useVerdict } from "@/context/VerdictContext";
import { organizerApi } from "@/services/verdictService";
import { useToast } from "@/components/ui/Toast";

interface CriterionDraft {
  id: string;
  name: string;
  description: string;
  weight: number;
  maxScore: number;
  requiredComment: boolean;
  position: number;
}

interface RubricVersionView {
  id: string;
  versionNumber: number;
  status: string;
  createdAt: string | null;
  criteria: CriterionDraft[];
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

function mapRubricVersions(result: { versions: Array<Record<string, unknown>> }): RubricVersionView[] {
  return result.versions.map((raw) => {
    const criteria = Array.isArray(raw.criteria) ? raw.criteria : [];
    return {
      id: String(raw.id ?? ""),
      versionNumber: Number(raw.version_number ?? raw.versionNumber ?? 0),
      status: String(raw.status ?? "Locked"),
      createdAt: typeof raw.created_at === "string" ? raw.created_at : null,
      criteria: criteria.map((value) => {
        const item = asRecord(value);
        return {
          id: String(item.id ?? crypto.randomUUID()),
          name: String(item.name ?? ""),
          description: String(item.description ?? ""),
          weight: Number(item.weight ?? 0),
          maxScore: Number(item.max_score ?? item.maxScore ?? 10),
          requiredComment: Boolean(item.required_comment ?? item.requiredComment),
          position: Number(item.position ?? 1),
        };
      }),
    };
  });
}

export default function OrganizerRubricPage() {
  const { pushToast } = useToast();
  const { hydrated, currentUser, selectedEvent } = useVerdict();
  const [versions, setVersions] = useState<RubricVersionView[]>([]);
  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [draft, setDraft] = useState<CriterionDraft[]>([]);
  const [saving, setSaving] = useState(false);

  const eventId = selectedEvent?.id;
  const eventSlug = selectedEvent?.slug;
  const loading = Boolean(eventId && loadedEventId !== eventId);

  useEffect(() => {
    if (!eventId || !eventSlug || !currentUser) return;
    let active = true;
    organizerApi.rubricVersions(eventSlug).then((result) => {
      if (!active) return;
      if (!result.ok) {
        setVersions([]);
        setLoadError(result.error.message);
        setLoadedEventId(eventId);
        return;
      }
      const mapped = mapRubricVersions(result.data);
      setVersions(mapped);
      setDraft([]);
      setLoadError(null);
      setLoadedEventId(eventId);
    }).catch((error: unknown) => {
      if (!active) return;
      setVersions([]);
      setLoadError(error instanceof Error ? error.message : "Unable to load rubric versions.");
      setLoadedEventId(eventId);
    });
    return () => { active = false; };
  }, [eventId, eventSlug, currentUser, reloadKey]);

  const activeVersion = versions[0] ?? null;
  const latestWeight = useMemo(
    () => draft.reduce((total, criterion) => total + Number(criterion.weight || 0), 0),
    [draft]
  );
  const activeWeight = activeVersion?.criteria.reduce((total, criterion) => total + criterion.weight, 0) ?? 0;

  if (!hydrated) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Rubric Builder" breadcrumb="Organizer Workspace"><div className="py-16 text-center text-sm text-ash">Loading rubric versions…</div></WorkspaceShell>;
  }

  if (!selectedEvent || !currentUser) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Rubric Builder" breadcrumb="Organizer Workspace"><NoEventSelected /></WorkspaceShell>;
  }

  if (loading) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Rubric Builder" breadcrumb={"Organizer Workspace · " + selectedEvent.name}><div className="py-16 text-center text-sm text-ash">Loading immutable rubric versions…</div></WorkspaceShell>;
  }

  if (loadError) {
    return <WorkspaceShell requiredRole="organizer" pageTitle="Rubric Builder" breadcrumb={"Organizer Workspace · " + selectedEvent.name}><EmptyState title="Rubric configuration unavailable" description={loadError} action={<Button variant="secondary" onClick={() => { setLoadedEventId(null); setReloadKey((value) => value + 1); }}>Retry</Button>} /></WorkspaceShell>;
  }

  const createNewVersion = () => {
    if (activeVersion) {
      setDraft(activeVersion.criteria.map((criterion, index) => ({
        ...criterion,
        id: crypto.randomUUID(),
        position: index + 1,
      })));
    } else {
      setDraft([
        { id: crypto.randomUUID(), name: "Problem & Relevance", description: "Clarity and importance of the problem being addressed.", weight: 25, maxScore: 10, requiredComment: true, position: 1 },
        { id: crypto.randomUUID(), name: "Technical Execution", description: "Quality, reliability, and technical depth of the implementation.", weight: 30, maxScore: 10, requiredComment: true, position: 2 },
        { id: crypto.randomUUID(), name: "Innovation", description: "Originality and differentiation of the proposed solution.", weight: 20, maxScore: 10, requiredComment: true, position: 3 },
        { id: crypto.randomUUID(), name: "Impact & Usability", description: "User value, practical impact, and usability.", weight: 25, maxScore: 10, requiredComment: true, position: 4 },
      ]);
    }
  };

  const updateCriterion = (id: string, patch: Partial<CriterionDraft>) => {
    setDraft((current) => current.map((criterion) =>
      criterion.id === id ? { ...criterion, ...patch } : criterion
    ));
  };

  const addCriterion = () => {
    setDraft((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        name: "",
        description: "",
        weight: 0,
        maxScore: 10,
        requiredComment: true,
        position: current.length + 1,
      },
    ]);
  };

  const removeCriterion = (id: string) => {
    setDraft((current) => current.filter((criterion) => criterion.id !== id)
      .map((criterion, index) => ({ ...criterion, position: index + 1 })));
  };

  const handleCreateVersion = async () => {
    if (!eventSlug || saving) return;
    if (draft.length === 0) {
      pushToast("Rubric is empty", "Add at least one criterion.", "error");
      return;
    }
    if (latestWeight !== 100) {
      pushToast("Weights must total 100%", "Current rubric weight is " + latestWeight + "%.", "error");
      return;
    }
    if (draft.some((criterion) => criterion.name.trim().length < 2 || criterion.description.trim().length < 5 || criterion.weight <= 0 || criterion.maxScore <= 0)) {
      pushToast("Rubric criteria incomplete", "Every criterion needs a name, description, positive weight, and positive maximum score.", "error");
      return;
    }

    setSaving(true);
    const result = await organizerApi.createRubricVersion(
      eventSlug,
      draft.map((criterion, index) => ({
        name: criterion.name.trim(),
        description: criterion.description.trim(),
        weight: criterion.weight,
        maxScore: criterion.maxScore,
        requiredComment: criterion.requiredComment,
        position: index + 1,
      }))
    );
    setSaving(false);
    if (!result.ok) {
      pushToast("New rubric version not created", result.error.message, "error");
      return;
    }
    pushToast("New rubric version created", "Existing evaluations remain linked to the rubric version they used.", "success");
    setDraft([]);
    setReloadKey((value) => value + 1);
  };

  return (
    <WorkspaceShell requiredRole="organizer" pageTitle="Rubric Builder" breadcrumb={"Organizer Workspace · " + selectedEvent.name}>
      <PageTransition className="space-y-6">
        <Card className="p-5 border-l-[3px] border-l-pine space-y-2">
          <div className="flex items-center gap-2 text-pine"><ShieldCheck className="h-4 w-4" /><p className="font-mono text-[10px] uppercase tracking-[0.14em] font-semibold">Immutable Rubric Versions</p></div>
          <p className="text-sm text-umber">The first submitted evaluation locks its rubric version. Later changes create a new version; existing evaluations keep their original rubric association.</p>
        </Card>

        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-editorial text-xl font-semibold text-ink">Version History</h2>
            <Button variant="secondary" size="sm" onClick={() => setReloadKey((value) => value + 1)}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
          </div>
          {versions.length === 0 ? (
            <p className="text-sm text-ash">No rubric version has been created for this event.</p>
          ) : (
            <div className="divide-y divide-stone">
              {versions.map((version) => (
                <div key={version.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-ink">Rubric v{version.versionNumber}</p>
                    <p className="text-xs text-ash">{version.criteria.length} criteria · {version.createdAt ? new Date(version.createdAt).toLocaleString("en-IN") : "Creation date unavailable"}</p>
                  </div>
                  <StatusBadge status={version.status} />
                </div>
              ))}
            </div>
          )}
        </Card>

        {activeVersion && (
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div><h2 className="font-editorial text-xl font-semibold text-ink">Latest Published Rubric</h2><p className="text-xs text-ash mt-1">Version {activeVersion.versionNumber} · read-only</p></div>
              <StatusBadge status={activeVersion.status} />
            </div>
            <ProgressBar value={activeWeight} max={100} tone={activeWeight === 100 ? "pine" : "vermilion"} label={"Weight total: " + activeWeight + "%"} showPercent={false} />
            <div className="divide-y divide-stone border border-stone rounded-lg">
              {activeVersion.criteria.map((criterion) => (
                <div key={criterion.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div><p className="text-sm font-semibold text-ink">{criterion.position}. {criterion.name}</p><p className="text-xs text-umber mt-1">{criterion.description}</p><p className="font-mono text-[10px] text-ash mt-1">Max {criterion.maxScore} · {criterion.requiredComment ? "Written rationale required" : "Rationale optional"}</p></div>
                  <span className="font-mono text-sm font-semibold text-ink">{criterion.weight}%</span>
                </div>
              ))}
            </div>
            {!draft.length && <Button onClick={createNewVersion}><Copy className="h-3.5 w-3.5" /> Create New Version from v{activeVersion.versionNumber}</Button>}
          </Card>
        )}

        {!activeVersion && !draft.length && (
          <Button onClick={createNewVersion}><Plus className="h-3.5 w-3.5" /> Create First Rubric Version</Button>
        )}

        {draft.length > 0 && (
          <Card className="p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div><h2 className="font-editorial text-xl font-semibold text-ink">New Rubric Draft</h2><p className="text-xs text-ash mt-1">This creates a new immutable version. Existing evaluation records are not changed.</p></div>
              <StatusBadge status={"Weight " + latestWeight + "%"} />
            </div>
            <ProgressBar value={latestWeight} max={100} tone={latestWeight === 100 ? "pine" : "vermilion"} label={"Total criterion weight: " + latestWeight + " / 100"} showPercent={false} />
            <div className="space-y-4">
              {draft.map((criterion, index) => (
                <section key={criterion.id} className="border border-stone rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2"><p className="font-mono text-[10px] uppercase text-ash">Criterion {index + 1}</p><button type="button" onClick={() => removeCriterion(criterion.id)} aria-label="Remove criterion" className="text-ash hover:text-vermilion cursor-pointer"><Trash2 className="h-4 w-4" /></button></div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input label="Criterion Name" value={criterion.name} onChange={(event) => updateCriterion(criterion.id, { name: event.target.value })} />
                    <Input label="Weight (%)" type="number" min={1} max={100} value={criterion.weight} onChange={(event) => updateCriterion(criterion.id, { weight: Number(event.target.value) })} />
                  </div>
                  <Textarea label="Description / Scoring Guidance" value={criterion.description} onChange={(event) => updateCriterion(criterion.id, { description: event.target.value })} rows={2} />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input label="Maximum Score" type="number" min={1} max={100} value={criterion.maxScore} onChange={(event) => updateCriterion(criterion.id, { maxScore: Number(event.target.value) })} />
                    <label className="flex items-center gap-2 text-xs text-ink cursor-pointer pt-6"><input type="checkbox" checked={criterion.requiredComment} onChange={(event) => updateCriterion(criterion.id, { requiredComment: event.target.checked })} className="accent-ink" /> Written rationale required</label>
                  </div>
                </section>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row justify-between gap-3 border-t border-stone pt-4">
              <Button variant="secondary" onClick={addCriterion}><Plus className="h-3.5 w-3.5" /> Add Criterion</Button>
              <Button onClick={() => void handleCreateVersion()} loading={saving} disabled={saving || latestWeight !== 100}><Save className="h-3.5 w-3.5" /> Publish New Version</Button>
            </div>
          </Card>
        )}
      </PageTransition>
    </WorkspaceShell>
  );
}
