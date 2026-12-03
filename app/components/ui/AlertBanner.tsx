"use client";

import React from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from "lucide-react";
import { focusRing } from "./styles";

export type AlertType = "success" | "error" | "warning" | "info";

const ALERT_STYLES: Record<
  AlertType,
  {
    wrapper: string;
    iconClass: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  success: {
    wrapper: "border-emerald-300 bg-emerald-50",
    iconClass: "text-emerald-700",
    icon: CheckCircle2,
  },
  error: {
    wrapper: "border-red-300 bg-red-50",
    iconClass: "text-red-700",
    icon: AlertCircle,
  },
  warning: {
    wrapper: "border-amber-300 bg-amber-50",
    iconClass: "text-amber-800",
    icon: AlertTriangle,
  },
  info: {
    wrapper: "border-blue-300 bg-blue-50",
    iconClass: "text-blue-700",
    icon: Info,
  },
};

export interface AlertBannerProps {
  type: AlertType;
  title?: string;
  message: string;
  onDismiss?: () => void;
  className?: string;
}

/** Inline feedback banner for success, error, warning, and informational messages. */
export function AlertBanner({
  type,
  title,
  message,
  onDismiss,
  className = "",
}: AlertBannerProps) {
  const style = ALERT_STYLES[type];
  const Icon = style.icon;

  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${style.wrapper} ${className}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconClass}`} />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold text-slate-900">{title}</p>}
        <p className="leading-relaxed text-slate-700">{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className={`rounded-md p-1 text-slate-600 hover:bg-slate-900/10 hover:text-slate-900 ${focusRing}`}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
