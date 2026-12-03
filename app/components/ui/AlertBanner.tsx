"use client";

import React from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from "lucide-react";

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
    wrapper: "border-success/35 bg-success/10 text-navy",
    iconClass: "text-success",
    icon: CheckCircle2,
  },
  error: {
    wrapper: "border-error/35 bg-error/10 text-navy",
    iconClass: "text-error",
    icon: AlertCircle,
  },
  warning: {
    wrapper: "border-warning/45 bg-warning/15 text-navy",
    iconClass: "text-navy",
    icon: AlertTriangle,
  },
  info: {
    wrapper: "border-primary/30 bg-primary/10 text-navy",
    iconClass: "text-primary",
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
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${style.wrapper} ${className}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconClass}`} />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold text-navy">{title}</p>}
        <p className="text-xs leading-relaxed text-navy/85">{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="rounded-lg p-1 text-navy/55 transition hover:bg-navy/10 hover:text-navy"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
