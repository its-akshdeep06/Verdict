import type { ManagedSubmissionFile } from "@/components/ui/FileControls";
import type { Submission } from "@/types/verdict";

export interface SubmissionApiFile {
  id: string;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  category: string;
  upload_status: string;
  created_at: string;
}

export type SubmissionView = Omit<Submission, "reopenedDeadline"> & {
  managedFiles: ManagedSubmissionFile[];
  reopenedDeadline: string | null;
  receipt: {
    id: string;
    receipt_code: string;
    content_sha256: string;
    submitted_at: string;
  } | null;
};

function readString(source: Record<string, unknown>, key: string): string {
  const value = source[key];
  return typeof value === "string" ? value : "";
}

function readStringList(source: Record<string, unknown>, key: string): string[] {
  const value = source[key];
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export function mapSubmissionFiles(rows: SubmissionApiFile[]): ManagedSubmissionFile[] {
  return rows.map((row) => ({
    id: row.id,
    name: row.original_filename,
    category: row.category,
    sizeBytes: row.size_bytes,
    mimeType: row.mime_type,
    uploadStatus: row.upload_status,
  }));
}

export function toSubmissionValidationInput(view: SubmissionView): Partial<Submission> {
  return {
    title: view.title,
    tagline: view.tagline,
    trackId: view.trackId,
    problem: view.problem,
    targetUsers: view.targetUsers,
    solution: view.solution,
    valueProposition: view.valueProposition,
    differentiator: view.differentiator,
    features: view.features,
    techStack: view.techStack,
    githubUrl: view.githubUrl,
    liveDemoUrl: view.liveDemoUrl,
    videoUrl: view.videoUrl,
    preExistingWorkDisclosure: view.preExistingWorkDisclosure,
    aiToolsDisclosure: view.aiToolsDisclosure,
  };
}
export function mapSubmissionRecord(
  raw: Record<string, unknown> | null,
  files: SubmissionApiFile[] = [],
  receipt: SubmissionView["receipt"] = null
): SubmissionView | null {
  if (!raw) return null;

  const managedFiles = mapSubmissionFiles(files);
  return {
    id: readString(raw, "id"),
    docketId: readString(raw, "docket_id"),
    eventId: readString(raw, "event_id"),
    teamId: readString(raw, "team_id"),
    title: readString(raw, "title"),
    tagline: readString(raw, "tagline"),
    trackId: readString(raw, "track_id"),
    problem: readString(raw, "problem"),
    targetUsers: readString(raw, "target_users"),
    solution: readString(raw, "solution"),
    valueProposition: readString(raw, "value_proposition"),
    differentiator: readString(raw, "differentiator"),
    features: readStringList(raw, "features"),
    techStack: readStringList(raw, "tech_stack"),
    githubUrl: readString(raw, "github_url"),
    liveDemoUrl: readString(raw, "live_demo_url"),
    videoUrl: readString(raw, "video_url"),
    files: [],
    managedFiles,
    preExistingWorkDisclosure: readString(raw, "pre_existing_work_disclosure"),
    aiToolsDisclosure: readString(raw, "ai_tools_disclosure"),
    status: readString(raw, "status") as Submission["status"],
    submittedAt: readString(raw, "submitted_at") || undefined,
    updatedAt: readString(raw, "updated_at"),
    reopenedReason: readString(raw, "reopened_reason") || undefined,
    reopenedDeadline: readString(raw, "reopened_deadline_at") || null,
    receipt,
  };
}
