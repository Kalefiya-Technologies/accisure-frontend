"use client";

import React, { useEffect } from "react";
import { AlertTriangle, CheckCircle2, ShieldAlert, X } from "lucide-react";
import { Button, ButtonVariant } from "./Button";

export type ConfirmIntent = "danger" | "warning" | "primary" | "success";

const INTENT_META: Record<
  ConfirmIntent,
  {
    iconBg: string;
    buttonVariant: ButtonVariant;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  danger: {
    iconBg: "bg-error/12 text-error",
    buttonVariant: "danger",
    icon: ShieldAlert,
  },
  warning: {
    iconBg: "bg-warning/20 text-navy",
    buttonVariant: "warning",
    icon: AlertTriangle,
  },
  primary: {
    iconBg: "bg-primary/12 text-primary",
    buttonVariant: "primary",
    icon: AlertTriangle,
  },
  success: {
    iconBg: "bg-success/12 text-success",
    buttonVariant: "success",
    icon: CheckCircle2,
  },
};

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  intent?: ConfirmIntent;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Accessible confirmation modal for important actions such as approve, reject, delete, or suspend (ACC-FND-FR-008). */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  intent = "primary",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !loading) onCancel();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const meta = INTENT_META[intent];
  const Icon = meta.icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={() => {
        if (!loading) onCancel();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-navy/10 bg-card p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.iconBg}`}
            >
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="confirm-dialog-title"
                className="text-base font-semibold text-navy"
              >
                {title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-navy/70">
                {description}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="rounded-lg p-1 text-navy/45 transition hover:bg-page hover:text-navy disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={onCancel}
            disabled={loading}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={meta.buttonVariant}
            size="sm"
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
