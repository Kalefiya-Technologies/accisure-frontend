"use client";

import React, { useEffect, useId, useRef } from "react";
import { AlertTriangle, CheckCircle2, ShieldAlert, Trash2, X } from "lucide-react";
import { Button, type ButtonVariant } from "./Button";
import { focusRing, panel } from "./styles";

export type ConfirmIntent = "danger" | "warning" | "primary" | "success";
type ConfirmDialogIntent = ConfirmIntent | "delete" | "approve";

const INTENT_META: Record<
  ConfirmDialogIntent,
  {
    iconBg: string;
    buttonVariant: ButtonVariant;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  danger: {
    iconBg: "bg-red-50 text-red-700",
    buttonVariant: "danger",
    icon: ShieldAlert,
  },
  warning: {
    iconBg: "bg-amber-50 text-amber-800",
    buttonVariant: "warning",
    icon: AlertTriangle,
  },
  primary: {
    iconBg: "bg-slate-100 text-slate-700",
    buttonVariant: "primary",
    icon: AlertTriangle,
  },
  success: {
    iconBg: "bg-emerald-50 text-emerald-700",
    buttonVariant: "success",
    icon: CheckCircle2,
  },
  delete: {
    iconBg: "bg-red-50 text-red-700",
    buttonVariant: "danger",
    icon: Trash2,
  },
  approve: {
    iconBg: "bg-emerald-50 text-emerald-700",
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
  intent?: ConfirmDialogIntent;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Accessible confirmation modal for important actions such as approve, reject, delete, or suspend (ACC-FND-FR-008). */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  intent = "primary",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const id = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement;
    const cancelButton = cancelRef.current;
    if (cancelButton && !cancelButton.disabled) cancelButton.focus();
    else dialogRef.current?.focus();
    return () => {
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (loading) dialogRef.current?.focus();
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      onClick={() => {
        if (!loading) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-description`}
        tabIndex={-1}
        className={`max-h-full w-full max-w-md overflow-y-auto p-5 shadow-lg sm:p-6 ${panel}`}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key !== "Tab") return;
          const buttons = e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
          const first = buttons[0];
          const last = buttons[buttons.length - 1];
          const active = document.activeElement;
          if (!first || !last) {
            e.preventDefault();
          } else if (active === e.currentTarget || (e.shiftKey ? active === first : active === last)) {
            e.preventDefault();
            (e.shiftKey ? last : first).focus();
          }
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span
              className={`inline-flex size-9 shrink-0 items-center justify-center rounded-md ${meta.iconBg}`}
            >
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <h2
                id={`${id}-title`}
                className="text-base font-semibold text-slate-900"
              >
                {title}
              </h2>
              <p id={`${id}-description`} className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {description}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className={`rounded-md p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 ${focusRing}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
          <Button
            ref={cancelRef}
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
            {confirmLabel ?? (intent === "delete" ? "Delete" : intent === "approve" ? "Approve" : "Confirm")}
          </Button>
        </div>
      </div>
    </div>
  );
}
