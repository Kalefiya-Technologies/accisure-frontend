"use client";

import React, { useId, useRef, useState } from "react";
import { FileText, Image as ImageIcon, Trash2, UploadCloud } from "lucide-react";
import { focusRing, panel } from "./styles";

export interface UploadedFileItem {
  id: string;
  name: string;
  size: number;
  type: string;
  /** Demo preview payload (data URL). Omitted when the file is too large for localStorage. */
  dataUrl?: string;
  /** The picked file, kept in memory so a company session can upload it; never persisted. */
  file?: File;
}

export interface FileUploadProps {
  label?: string;
  helperText?: string;
  accept?: string;
  multiple?: boolean;
  maxSizeMB?: number;
  /** Max bytes retained as a data URL for demo preview (default 1.5 MB). */
  previewMaxBytes?: number;
  files: UploadedFileItem[];
  onChange: (files: UploadedFileItem[]) => void;
  error?: string;
  className?: string;
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

/** Drag-and-drop and click file upload control with file size validation and preview list. */
export function FileUpload({
  label = "Supporting Documents & Evidence",
  helperText = "Upload accident photos, repair estimates, or police reports (PNG, JPG, PDF).",
  accept = ".png,.jpg,.jpeg,.pdf",
  multiple = true,
  maxSizeMB = 10,
  previewMaxBytes = 1.5 * 1024 * 1024,
  files,
  onChange,
  error,
  className = "",
}: FileUploadProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  async function addFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setLocalError(null);

    const maxBytes = maxSizeMB * 1024 * 1024;
    const accepted: UploadedFileItem[] = [];

    for (const file of Array.from(fileList)) {
      if (file.size > maxBytes) {
        setLocalError(`${file.name} exceeds the ${maxSizeMB} MB limit.`);
        continue;
      }
      let dataUrl: string | undefined;
      if (file.size <= previewMaxBytes) {
        try {
          dataUrl = await readFileAsDataUrl(file);
        } catch {
          dataUrl = undefined;
        }
      }
      accepted.push({
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
        name: file.name,
        size: file.size,
        type: file.type,
        dataUrl,
        file,
      });
    }

    if (accepted.length > 0) {
      onChange(multiple ? [...files, ...accepted] : [accepted[0]]);
    }
  }

  function removeFile(id: string) {
    onChange(files.filter((f) => f.id !== id));
  }

  const displayError = error ?? localError;
  const feedbackId = displayError || helperText ? `${inputId}-feedback` : undefined;

  return (
    <div className={`space-y-2 ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-midnight"
        >
          {label}
        </label>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void addFiles(e.dataTransfer.files);
        }}
        className={`rounded-lg border border-dashed transition-colors ${
          dragging
            ? "border-accent bg-accent/15"
            : displayError
            ? "border-error bg-error/10"
            : "border-navy/55 bg-page hover:bg-mist"
        }`}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={accept}
          multiple={multiple}
          hidden
          onChange={(e) => {
            void addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          aria-label={label ? `Browse files: ${label}` : "Browse files"}
          aria-describedby={feedbackId ? `${inputId}-limits ${feedbackId}` : `${inputId}-limits`}
          className={`flex w-full cursor-pointer flex-col items-center rounded-lg px-4 py-6 text-center ${focusRing}`}
        >
          <UploadCloud className="size-5 text-navy/70" />
          <span className="mt-2 text-sm font-medium text-midnight">
            Browse files or drag and drop them here
          </span>
          <span id={`${inputId}-limits`} className="mt-1 text-xs text-navy/70">
            Max {maxSizeMB} MB per file &middot; {accept.replaceAll(",", ", ")}
          </span>
        </button>
      </div>

      {helperText && !displayError && (
        <p id={feedbackId} className="text-xs text-navy/70">{helperText}</p>
      )}
      {displayError && (
        <p id={feedbackId} role="alert" className="text-xs font-medium text-error">{displayError}</p>
      )}

      {files.length > 0 && (
        <ul className="space-y-2 pt-1">
          {files.map((item) => {
            const isImage = item.type.startsWith("image/");
            return (
              <li
                key={item.id}
                className={`flex items-center justify-between gap-3 px-3 py-2 text-xs ${panel}`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md bg-mist text-navy/70">
                    {isImage ? (
                      <ImageIcon className="h-4 w-4" />
                    ) : (
                      <FileText className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-midnight">
                      {item.name}
                    </p>
                    <p className="text-xs text-navy/70">
                      {formatBytes(item.size)}
                      {item.dataUrl ? " · Demo preview ready" : ""}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeFile(item.id);
                  }}
                  aria-label={`Remove ${item.name}`}
                  className={`rounded-md p-1.5 text-navy/70 hover:bg-error/10 hover:text-error ${focusRing}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
