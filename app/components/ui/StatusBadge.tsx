"use client";

import React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Sparkles,
  Wrench,
  XCircle,
} from "lucide-react";

export type StatusTone =
  | "success"
  | "warning"
  | "error"
  | "info"
  | "accent"
  | "neutral";

interface StatusConfig {
  tone: StatusTone;
  icon?: React.ComponentType<{ className?: string }>;
}

const STATUS_MAP: Record<string, StatusConfig> = {
  // Account & verification statuses
  Active: { tone: "success", icon: CheckCircle2 },
  Verified: { tone: "success", icon: CheckCircle2 },
  Pending: { tone: "warning", icon: Clock },
  "Pending Verification": { tone: "warning", icon: Clock },
  Suspended: { tone: "error", icon: ShieldAlert },
  // Claims statuses
  Approved: { tone: "success", icon: CheckCircle2 },
  Paid: { tone: "success", icon: CheckCircle2 },
  "AI Assessed": { tone: "accent", icon: Sparkles },
  "In Review": { tone: "warning", icon: Clock },
  "Action Required": { tone: "error", icon: AlertCircle },
  Rejected: { tone: "error", icon: XCircle },
  // Repair statuses
  Completed: { tone: "success", icon: CheckCircle2 },
  "In Progress": { tone: "info", icon: Wrench },
  Scheduled: { tone: "accent", icon: Clock },
  "Awaiting Parts": { tone: "warning", icon: Clock },
};

const TONE_CLASSES: Record<
  StatusTone,
  { badge: string; dot: string }
> = {
  success: {
    badge: "border-success/30 bg-success/12 text-success",
    dot: "bg-success",
  },
  warning: {
    badge: "border-warning/45 bg-warning/16 text-navy",
    dot: "bg-warning",
  },
  error: {
    badge: "border-error/35 bg-error/12 text-error",
    dot: "bg-error",
  },
  info: {
    badge: "border-primary/30 bg-primary/12 text-primary",
    dot: "bg-primary",
  },
  accent: {
    badge: "border-accent/40 bg-accent/15 text-navy",
    dot: "bg-accent",
  },
  neutral: {
    badge: "border-navy/15 bg-page text-navy/75",
    dot: "bg-navy/45",
  },
};

export interface StatusBadgeProps {
  status: string;
  tone?: StatusTone;
  showDot?: boolean;
  showIcon?: boolean;
  className?: string;
}

/** Consistent semantic status pill used across tables, cards, and user profiles. */
export function StatusBadge({
  status,
  tone,
  showDot = false,
  showIcon = true,
  className = "",
}: StatusBadgeProps) {
  const mapped = STATUS_MAP[status];
  const resolvedTone: StatusTone = tone ?? mapped?.tone ?? "neutral";
  const classes = TONE_CLASSES[resolvedTone];
  const Icon = mapped?.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${classes.badge} ${className}`}
    >
      {showDot && (
        <span className={`h-1.5 w-1.5 rounded-full ${classes.dot}`} />
      )}
      {!showDot && showIcon && Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
      <span>{status}</span>
    </span>
  );
}
