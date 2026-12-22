"use client";

import React, { useRef, useState } from "react";
import { Upload, FileText, Image as ImageIcon, Trash2, CheckCircle2, AlertCircle } from "lucide-react";
import type { SubmissionFile } from "@/types/verdict";
import { formatFileSize } from "@/lib/formatters";
import { Button } from "./Primitives";

export function FileUploader({
  files,
  acceptedTypes = ["PDF", "PNG", "JPG", "WEBP", "SVG"],
  maxSizeMb = 15,
  onAddFile,
  onRemoveFile,
}: {
  files: SubmissionFile[];
  acceptedTypes?: string[];
  maxSizeMb?: number;
  onAddFile: (file: SubmissionFile) => void;
  onRemoveFile: (fileId: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (list: FileList | null) => {
    setError(null);
    if (!list || list.length === 0) return;
    Array.from(list).forEach((f) => {
      const ext = f.name.split(".").pop()?.toUpperCase() ?? "";
      if (!acceptedTypes.includes(ext)) {
        setError(`"${f.name}" rejected. Allowed formats: ${acceptedTypes.join(", ")}.`);
        return;
      }
      if (f.size > maxSizeMb * 1024 * 1024) {
        setError(`"${f.name}" exceeds the ${maxSizeMb} MB upload limit.`);
        return;
      }
      const category: SubmissionFile["category"] =
        ext === "PDF" ? "presentation" : ext === "SVG" ? "diagram" : "screenshot";
      onAddFile({
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: f.name,
        category,
        sizeKb: Math.max(1, Math.round(f.size / 1024)),
        mimeType: f.type || "application/octet-stream",
        uploadedAt: new Date().toISOString(),
        status: "uploaded",
      });
    });
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`border border-dashed rounded-xl p-6 text-center transition-all duration-200 ${
          dragging ? "border-ink bg-bone/70 scale-[1.01]" : "border-stone-strong bg-paper-soft hover:border-umber"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <Upload className="h-5 w-5 text-umber mx-auto mb-2.5" />
        <p className="text-sm font-medium text-ink">
          Drop presentation deck, diagrams, or screenshots
        </p>
        <p className="font-mono text-[11px] text-ash mt-1">
          {acceptedTypes.join(" · ")} · Max {maxSizeMb} MB per file (stored locally in mock mode)
        </p>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => inputRef.current?.click()}
          className="mt-4"
        >
          Choose Files
        </Button>
      </div>

      {error && (
        <p role="alert" className="text-xs text-vermilion flex items-center gap-1.5">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}

      {files.length > 0 && (
        <ul className="divide-y divide-stone border border-stone bg-ivory rounded-xl overflow-hidden">
          {files.map((file) => (
            <li
              key={file.id}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                {file.category === "presentation" ? (
                  <FileText className="h-4 w-4 text-vermilion shrink-0" />
                ) : (
                  <ImageIcon className="h-4 w-4 text-verdigris shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink truncate">{file.name}</p>
                  <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-ash">
                    {file.category} · {formatFileSize(file.sizeKb)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-pine uppercase">
                  <CheckCircle2 className="h-3 w-3" />
                  Attached
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveFile(file.id)}
                  aria-label={`Remove ${file.name}`}
                  className="text-ash hover:text-vermilion p-1 cursor-pointer transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function FilePreview({
  files,
  onDownload,
}: {
  files: SubmissionFile[];
  onDownload?: (file: SubmissionFile) => void;
}) {
  if (files.length === 0) {
    return (
      <p className="text-sm text-ash border border-stone bg-paper-soft px-4 py-3 rounded-xl">
        No supporting documents attached.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-stone border border-stone bg-ivory rounded-xl overflow-hidden">
      {files.map((file) => (
        <li
          key={file.id}
          className="flex items-center justify-between gap-3 px-4 py-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            {file.category === "presentation" ? (
              <FileText className="h-4 w-4 text-vermilion shrink-0" />
            ) : (
              <ImageIcon className="h-4 w-4 text-verdigris shrink-0" />
            )}
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink truncate">{file.name}</p>
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-ash">
                {file.category} · {formatFileSize(file.sizeKb)}
              </p>
            </div>
          </div>
          {onDownload && (
            <Button variant="secondary" size="sm" onClick={() => onDownload(file)}>
              Preview
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
