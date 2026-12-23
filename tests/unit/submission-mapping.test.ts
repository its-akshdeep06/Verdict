import { describe, expect, it } from "vitest";
import {
  mapSubmissionFiles,
  mapSubmissionRecord,
  toSubmissionValidationInput,
  type SubmissionApiFile,
} from "@/lib/submissionMapping";

const rawSubmission: Record<string, unknown> = {
  id: "submission-1",
  docket_id: "VDT-001",
  event_id: "event-1",
  team_id: "team-1",
  title: "Floodgate Dispatch",
  tagline: "A coordination platform for flood response teams.",
  track_id: "track-1",
  problem: "Emergency teams lack a shared operational view.",
  target_users: "Municipal response coordinators",
  solution: "A live dispatch and resource coordination workspace.",
  value_proposition: "Reduces fragmented field communication.",
  differentiator: "A location-aware multi-agency workflow.",
  features: ["Incident map", "Resource board"],
  tech_stack: ["TypeScript", "PostgreSQL"],
  github_url: "https://github.com/example/project",
  live_demo_url: "https://example.test",
  video_url: "",
  pre_existing_work_disclosure: "None",
  ai_tools_disclosure: "Used AI assistance for test generation.",
  status: "Draft",
  submitted_at: null,
  updated_at: "2026-12-23T08:00:00.000Z",
  reopened_reason: null,
  reopened_deadline_at: null,
};

const fileRows: SubmissionApiFile[] = [
  {
    id: "file-1",
    original_filename: "architecture.pdf",
    mime_type: "application/pdf",
    size_bytes: 120_000,
    category: "presentation",
    upload_status: "confirmed",
    created_at: "2026-12-23T08:01:00.000Z",
  },
  {
    id: "file-2",
    original_filename: "wireframe.png",
    mime_type: "image/png",
    size_bytes: 45_000,
    category: "screenshot",
    upload_status: "pending",
    created_at: "2026-12-23T08:02:00.000Z",
  },
];

describe("submission API mapping", () => {
  it("maps database fields and retains upload state without exposing storage paths", () => {
    const result = mapSubmissionRecord(rawSubmission, fileRows, null);

    expect(result?.docketId).toBe("VDT-001");
    expect(result?.trackId).toBe("track-1");
    expect(result?.features).toEqual(["Incident map", "Resource board"]);
    expect(result?.managedFiles.map((file) => [file.name, file.uploadStatus])).toEqual([
      ["architecture.pdf", "confirmed"],
      ["wireframe.png", "pending"],
    ]);
    expect(result?.managedFiles[0]).not.toHaveProperty("storage_path");
  });

  it("returns only editable submission content to the validation helper", () => {
    const result = mapSubmissionRecord(rawSubmission, fileRows, null);
    expect(result).not.toBeNull();

    const validationInput = toSubmissionValidationInput(result!);
    expect(validationInput.title).toBe("Floodgate Dispatch");
    expect(validationInput.githubUrl).toBe("https://github.com/example/project");
    expect(validationInput).not.toHaveProperty("reopenedDeadline");
    expect(validationInput).not.toHaveProperty("receipt");
  });

  it("handles a missing draft and maps an empty file list safely", () => {
    expect(mapSubmissionRecord(null, fileRows, null)).toBeNull();
    expect(mapSubmissionFiles([])).toEqual([]);
  });
});
