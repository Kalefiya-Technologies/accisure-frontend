"use client";

import React, { useId, useRef, useState } from "react";
import { FileText, Image as ImageIcon, Trash2, UploadCloud } from "lucide-react";
import { focusRing, panel } from "./styles";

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
  const feedbackId = displayError || helperText ? `${inputId}-feedback` : undefined;

  return (
    <div className={`space-y-2 ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-slate-900"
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
        className={`rounded-lg border border-dashed transition-colors ${
          dragging
            ? "border-blue-600 bg-blue-50"
            : displayError
            ? "border-red-600 bg-red-50"
            : "border-slate-400 bg-slate-50 hover:bg-slate-100"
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
            addFiles(e.target.files);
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
          <UploadCloud className="size-5 text-slate-600" />
          <span className="mt-2 text-sm font-medium text-slate-900">
            Browse files or drag and drop them here
          </span>
          <span id={`${inputId}-limits`} className="mt-1 text-xs text-slate-600">
            Max {maxSizeMB} MB per file &middot; {accept.replaceAll(",", ", ")}
          </span>
        </button>
      </div>

      {helperText && !displayError && (
        <p id={feedbackId} className="text-xs text-slate-600">{helperText}</p>
      )}
      {displayError && (
        <p id={feedbackId} role="alert" className="text-xs font-medium text-red-700">{displayError}</p>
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
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600">
                    {isImage ? (
                      <ImageIcon className="h-4 w-4" />
                    ) : (
                      <FileText className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">
                      {item.name}
                    </p>
                    <p className="text-xs text-slate-600">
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
                  className={`rounded-md p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-700 ${focusRing}`}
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
