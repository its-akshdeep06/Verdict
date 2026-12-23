"use client";

import React, { useRef, useState } from "react";
import { Upload, FileText, Image as ImageIcon, Trash2, CheckCircle2, AlertCircle, Download, Loader2, Clock } from "lucide-react";
import { formatFileSize } from "@/lib/formatters";
import { Button } from "./Primitives";

export interface ManagedSubmissionFile {
  id: string;
  name: string;
  category: string;
  sizeBytes: number;
  mimeType: string;
  uploadStatus?: string;
}

const ALLOWED_MIME_TYPES = ["application/pdf", "image/png", "image/jpeg", "image/webp"];

export function FileUploader({
  files,
  maxSizeMb = 25,
  acceptedMimeTypes = ["application/pdf", "image/png", "image/jpeg", "image/webp"],
  disabled = false,
  uploading = false,
  onUploadFile,
  onRemoveFile,
  onDownloadFile,
}: {
  files: ManagedSubmissionFile[];
  maxSizeMb?: number;
  acceptedMimeTypes?: string[];
  disabled?: boolean;
  uploading?: boolean;
  onUploadFile: (file: File, category: "presentation" | "screenshot" | "diagram" | "other") => Promise<void>;
  onRemoveFile?: (fileId: string) => Promise<void> | void;
  onDownloadFile?: (fileId: string) => Promise<void> | void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const allowedMimeTypes = acceptedMimeTypes.filter((mime) => ALLOWED_MIME_TYPES.includes(mime));
  const extensionMap: Record<string, string[]> = {
    "application/pdf": ["PDF"],
    "image/png": ["PNG"],
    "image/jpeg": ["JPG", "JPEG"],
    "image/webp": ["WEBP"],
  };
  const allowedExtensions = allowedMimeTypes.flatMap((mime) => extensionMap[mime] ?? []);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = async (list: FileList | null) => {
    if (disabled || uploading) return;
    setError(null);
    if (!list || list.length === 0) return;

    for (const f of Array.from(list)) {
      const ext = f.name.split(".").pop()?.toUpperCase() ?? "";
      if (!allowedExtensions.includes(ext) || !allowedMimeTypes.includes(f.type)) {
        setError(`"${f.name}" rejected. Allowed formats: ${allowedExtensions.join(", ")} (no SVG, HTML, or executables).`);
        continue;
      }
      if (f.size > maxSizeMb * 1024 * 1024) {
        setError(`"${f.name}" exceeds the ${maxSizeMb} MB upload limit.`);
        continue;
      }
      const category: "presentation" | "screenshot" | "diagram" | "other" =
        ext === "PDF" ? "presentation" : "screenshot";
      try {
        await onUploadFile(f, category);
      } catch (err) {
        setError(err instanceof Error ? err.message : `Failed to upload "${f.name}".`);
      }
    }
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && !uploading) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`border border-dashed rounded-xl p-6 text-center transition-all duration-200 ${
          disabled
            ? "border-stone bg-paper-soft/60 opacity-70"
            : dragging
            ? "border-ink bg-bone/70 scale-[1.01]"
            : "border-stone-strong bg-paper-soft hover:border-umber"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={allowedExtensions.map((ext) => "." + ext.toLowerCase()).join(",")}
          multiple
          disabled={disabled || uploading}
          className="hidden"
          onChange={(e) => {
            void handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
        {uploading ? (
          <Loader2 className="h-5 w-5 text-ink mx-auto mb-2.5 animate-spin" />
        ) : (
          <Upload className="h-5 w-5 text-umber mx-auto mb-2.5" />
        )}
        <p className="text-sm font-medium text-ink">
          {uploading
            ? "Uploading securely to private storage…"
            : disabled
            ? "Uploads are locked for this submission"
            : "Drop presentation deck or screenshots"}
        </p>
        <p className="font-mono text-[11px] text-ash mt-1">
          {allowedExtensions.join(" · ")} · Max {maxSizeMb} MB per file (private bucket with signed URLs)
        </p>
        {!disabled && (
          <Button
            variant="secondary"
            size="sm"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="mt-4"
          >
            Choose Files
          </Button>
        )}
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
                {file.category === "presentation" || file.mimeType === "application/pdf" ? (
                  <FileText className="h-4 w-4 text-vermilion shrink-0" />
                ) : (
                  <ImageIcon className="h-4 w-4 text-verdigris shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink truncate">{file.name}</p>
                  <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-ash">
                    {file.category} · {formatFileSize(Math.max(1, Math.round(file.sizeBytes / 1024)))}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={file.uploadStatus === "confirmed" ? "hidden sm:inline-flex items-center gap-1 font-mono text-[10px] text-pine uppercase" : "hidden sm:inline-flex items-center gap-1 font-mono text-[10px] text-brass uppercase"}>
                  {file.uploadStatus === "confirmed" ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" /> }
                  {file.uploadStatus === "confirmed" ? "Stored" : "Pending"}
                </span>
                {onDownloadFile && file.uploadStatus === "confirmed" && (
                  <button
                    type="button"
                    onClick={() => void onDownloadFile(file.id)}
                    aria-label={`Download ${file.name}`}
                    className="text-umber hover:text-ink p-1 cursor-pointer transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                )}
                {!disabled && onRemoveFile && (
                  <button
                    type="button"
                    onClick={() => void onRemoveFile(file.id)}
                    aria-label={`Remove ${file.name}`}
                    className="text-ash hover:text-vermilion p-1 cursor-pointer transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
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
  files: ManagedSubmissionFile[];
  onDownload?: (file: ManagedSubmissionFile) => void;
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
            {file.category === "presentation" || file.mimeType === "application/pdf" ? (
              <FileText className="h-4 w-4 text-vermilion shrink-0" />
            ) : (
              <ImageIcon className="h-4 w-4 text-verdigris shrink-0" />
            )}
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink truncate">{file.name}</p>
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-ash">
                {file.category} · {formatFileSize(Math.max(1, Math.round(file.sizeBytes / 1024)))}
              </p>
            </div>
          </div>
          {onDownload && (
            <Button variant="secondary" size="sm" onClick={() => onDownload(file)}>
              Download
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
