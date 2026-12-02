"use client";

import React, { useId, useRef, useState } from "react";
import { FileText, Image as ImageIcon, Trash2, UploadCloud } from "lucide-react";

export interface UploadedFileItem {
  id: string;
  name: string;
  size: number;
  type: string;
}

export interface FileUploadProps {
  label?: string;
  helperText?: string;
  accept?: string;
  multiple?: boolean;
  maxSizeMB?: number;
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

/** Drag-and-drop and click file upload control with file size validation and preview list. */
export function FileUpload({
  label = "Supporting Documents & Evidence",
  helperText = "Upload accident photos, repair estimates, or police reports (PNG, JPG, PDF).",
  accept = ".png,.jpg,.jpeg,.pdf",
  multiple = true,
  maxSizeMB = 10,
  files,
  onChange,
  error,
  className = "",
}: FileUploadProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  function addFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setLocalError(null);

    const maxBytes = maxSizeMB * 1024 * 1024;
    const accepted: UploadedFileItem[] = [];

    for (const file of Array.from(fileList)) {
      if (file.size > maxBytes) {
        setLocalError(`${file.name} exceeds the ${maxSizeMB} MB limit.`);
        continue;
      }
      accepted.push({
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
        name: file.name,
        size: file.size,
        type: file.type,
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

  return (
    <div className={`space-y-2 ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold text-navy"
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
          addFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-6 text-center transition ${
          dragging
            ? "border-primary bg-primary/8"
            : displayError
            ? "border-error/60 bg-error/5"
            : "border-navy/18 bg-page hover:border-primary/50 hover:bg-card"
        }`}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={accept}
          multiple={multiple}
          className="sr-only"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/12 text-primary">
          <UploadCloud className="h-5 w-5" />
        </span>
        <p className="mt-2.5 text-xs font-semibold text-navy">
          Click to browse or drag and drop files here
        </p>
        <p className="mt-0.5 text-[11px] text-navy/60">
          Max {maxSizeMB} MB per file &middot; {accept.replaceAll(",", ", ")}
        </p>
      </div>

      {helperText && !displayError && (
        <p className="text-xs text-navy/60">{helperText}</p>
      )}
      {displayError && (
        <p className="text-xs font-medium text-error">{displayError}</p>
      )}

      {files.length > 0 && (
        <ul className="space-y-2 pt-1">
          {files.map((item) => {
            const isImage = item.type.startsWith("image/");
            return (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-navy/10 bg-card px-3 py-2 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-page text-primary">
                    {isImage ? (
                      <ImageIcon className="h-4 w-4" />
                    ) : (
                      <FileText className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-navy">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-navy/55">
                      {formatBytes(item.size)}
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
                  className="rounded-lg p-1.5 text-navy/55 transition hover:bg-error/10 hover:text-error"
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
