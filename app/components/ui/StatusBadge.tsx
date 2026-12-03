"use client";

import React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ClipboardCheck,
  ShieldAlert,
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
  // Module 13 Claim Lifecycle Statuses
  Draft: { tone: "neutral", icon: Clock },
  Submitted: { tone: "info", icon: CheckCircle2 },
  "Under Review": { tone: "warning", icon: Clock },
  "Assessment Pending": { tone: "accent", icon: ClipboardCheck },
  "Investigation Pending": { tone: "warning", icon: AlertCircle },
  "Awaiting Documents": { tone: "error", icon: AlertCircle },
  Approved: { tone: "success", icon: CheckCircle2 },
  Rejected: { tone: "error", icon: XCircle },
  Closed: { tone: "neutral", icon: CheckCircle2 },
  // Legacy / auxiliary claim & activity statuses
  Paid: { tone: "success", icon: CheckCircle2 },
  Assessed: { tone: "accent", icon: ClipboardCheck },
  "AI Assessed": { tone: "accent", icon: ClipboardCheck },
  "In Review": { tone: "warning", icon: Clock },
  "Action Required": { tone: "error", icon: AlertCircle },
  Creation: { tone: "info" },
  Update: { tone: "accent" },
  Approval: { tone: "success" },
  Submission: { tone: "info" },
  // Notification types & read states
  Assignment: { tone: "info" },
  Alert: { tone: "error" },
  Reminder: { tone: "warning" },
  Unread: { tone: "info" },
  Read: { tone: "neutral" },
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
    badge: "border-emerald-300 bg-emerald-50 text-emerald-800",
    dot: "bg-emerald-700",
  },
  warning: {
    badge: "border-amber-300 bg-amber-50 text-amber-900",
    dot: "bg-amber-700",
  },
  error: {
    badge: "border-red-300 bg-red-50 text-red-800",
    dot: "bg-red-700",
  },
  info: {
    badge: "border-blue-300 bg-blue-50 text-blue-800",
    dot: "bg-blue-700",
  },
  accent: {
    badge: "border-teal-300 bg-teal-50 text-teal-800",
    dot: "bg-teal-700",
  },
  neutral: {
    badge: "border-slate-300 bg-slate-100 text-slate-700",
    dot: "bg-slate-600",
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
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${classes.badge} ${className}`}
    >
      {showDot && (
        <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${classes.dot}`} />
      )}
      {!showDot && showIcon && Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
      <span>{status}</span>
    </span>
  );
}
