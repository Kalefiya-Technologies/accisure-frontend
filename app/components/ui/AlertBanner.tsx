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
    wrapper: "border-success/35 bg-success/10",
    iconClass: "text-success",
    icon: CheckCircle2,
  },
  error: {
    wrapper: "border-error/35 bg-error/10",
    iconClass: "text-error",
    icon: AlertCircle,
  },
  warning: {
    wrapper: "border-warning/35 bg-warning/10",
    iconClass: "text-warning",
    icon: AlertTriangle,
  },
  info: {
    wrapper: "border-accent/40 bg-accent/15",
    iconClass: "text-navy",
    icon: Info,
  },
};

export interface AlertBannerProps {
  type: AlertType;
  title?: string;
  message: React.ReactNode;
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
        {title && <p className="font-semibold text-midnight">{title}</p>}
        <p className="leading-relaxed text-navy">{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className={`rounded-md p-1 text-navy/70 hover:bg-primary/10 hover:text-midnight ${focusRing}`}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
