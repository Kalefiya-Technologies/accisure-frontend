"use client";

import React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ClipboardCheck,
  SearchCheck,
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
  Invited: { tone: "info", icon: Clock },
  Terminated: { tone: "error", icon: XCircle },
  Sent: { tone: "info", icon: Clock },
  Inactive: { tone: "neutral", icon: Clock },
  Verified: { tone: "success", icon: CheckCircle2 },
  Unverified: { tone: "neutral", icon: Clock },
  Pending: { tone: "info", icon: Clock },
  "Pending review": { tone: "warning", icon: Clock },
  "Pending Verification": { tone: "warning", icon: Clock },
  "More info requested": { tone: "warning", icon: AlertCircle },
  Suspended: { tone: "error", icon: ShieldAlert },
  Disposed: { tone: "neutral", icon: Clock },
  // Policy / premium
  Draft: { tone: "info", icon: Clock },
  Expired: { tone: "neutral", icon: Clock },
  Withdrawn: { tone: "neutral", icon: XCircle },
  Cancelled: { tone: "neutral", icon: XCircle },
  Canceled: { tone: "neutral", icon: XCircle },
  Monthly: { tone: "neutral", icon: Clock },
  Yearly: { tone: "accent", icon: Clock },
  Due: { tone: "warning", icon: Clock },
  Overdue: { tone: "warning", icon: AlertCircle },
  Waived: { tone: "neutral", icon: CheckCircle2 },
  "Effective today": { tone: "success", icon: CheckCircle2 },
  "Not effective today": { tone: "warning", icon: Clock },
  "Currently insured": { tone: "success", icon: CheckCircle2 },
  "Not currently insured": { tone: "neutral", icon: Clock },
  // Module 13 Claim Lifecycle Statuses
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
  // Settlement payment statuses
  Processing: { tone: "info", icon: Clock },
  Failed: { tone: "error", icon: XCircle },
  // Premium rule statuses
  "Pending Approval": { tone: "warning", icon: Clock },
  Superseded: { tone: "neutral", icon: Clock },
  // Document & invitation demo statuses
  "Pending Review": { tone: "warning", icon: Clock },
  "Requires Re-upload": { tone: "warning", icon: AlertCircle },
  Activated: { tone: "success", icon: CheckCircle2 },
  // Claims fraud investigation statuses
  Flagged: { tone: "error", icon: AlertCircle },
  Assigned: { tone: "warning", icon: Clock },
  "Under Investigation": { tone: "info", icon: SearchCheck },
  "Awaiting Evidence": { tone: "accent", icon: Clock },
  "Report Submitted": { tone: "success", icon: CheckCircle2 },
  Cleared: { tone: "success", icon: CheckCircle2 },
  "Confirmed risk": { tone: "error", icon: ShieldAlert },
  Escalated: { tone: "warning", icon: AlertCircle },
  // Repair statuses
  Requested: { tone: "info", icon: ClipboardCheck },
  Joined: { tone: "accent", icon: CheckCircle2 },
  Quoted: { tone: "success", icon: CheckCircle2 },
  "Not Reviewed": { tone: "neutral", icon: Clock },
  "Not Applied": { tone: "neutral", icon: Clock },
  "Needs Correction": { tone: "warning", icon: AlertCircle },
  "Not Submitted": { tone: "neutral", icon: Clock },
  "Not Run": { tone: "neutral", icon: Clock },
  "Unsupported Format": { tone: "warning", icon: AlertCircle },
  Unavailable: { tone: "warning", icon: AlertCircle },
  Match: { tone: "success", icon: CheckCircle2 },
  Mismatch: { tone: "error", icon: XCircle },
  Missing: { tone: "warning", icon: AlertCircle },
  Uncertain: { tone: "warning", icon: AlertCircle },
  "Not Configured": { tone: "neutral", icon: Clock },
  "Manual Review": { tone: "warning", icon: ClipboardCheck },
  "Manual Review Required": { tone: "warning", icon: ClipboardCheck },
  Verifying: { tone: "info", icon: Clock },
  Deactivated: { tone: "error", icon: XCircle },
  Viewed: { tone: "info", icon: Clock },
  Declined: { tone: "error", icon: XCircle },
  Issued: { tone: "accent", icon: ClipboardCheck },
  "Awaiting Vehicle": { tone: "warning", icon: Clock },
  "Repair In Progress": { tone: "info", icon: Wrench },
  "Awaiting Additional Authorization": { tone: "warning", icon: AlertCircle },
  "Repair Completed": { tone: "success", icon: CheckCircle2 },
  "Completion Under Review": { tone: "warning", icon: Clock },
  "On Hold": { tone: "warning", icon: AlertCircle },
  "Payment Processing": { tone: "info", icon: Clock },
  "Tender Open": { tone: "accent", icon: Clock },
  "Under Evaluation": { tone: "warning", icon: Clock },
  Awarded: { tone: "success", icon: CheckCircle2 },
  Selected: { tone: "success", icon: CheckCircle2 },
  "Not selected": { tone: "neutral", icon: XCircle },
  Completed: { tone: "success", icon: CheckCircle2 },
  "In Progress": { tone: "info", icon: Wrench },
  Scheduled: { tone: "accent", icon: Clock },
  "Awaiting Parts": { tone: "warning", icon: Clock },
  // Platform onboarding & invitation statuses (ACC-PLAT-03)
  "Additional Documents Requested": { tone: "warning", icon: AlertCircle },
  "Manual Document Review": { tone: "info", icon: ClipboardCheck },
  "Invalid / Mismatch": { tone: "error", icon: XCircle },
  Inconclusive: { tone: "warning", icon: AlertCircle },
  Resent: { tone: "info", icon: Clock },
  Accepted: { tone: "success", icon: CheckCircle2 },
  Revoked: { tone: "error", icon: XCircle },
  // Platform company subscriptions
  Current: { tone: "success", icon: CheckCircle2 },
  "Past Due": { tone: "error", icon: AlertCircle },
  Trial: { tone: "info", icon: Clock },
  // Platform workspace health & admin onboarding
  "Invitation Pending": { tone: "warning", icon: Clock },
  "Activation Incomplete": { tone: "warning", icon: AlertCircle },
  "Not Invited": { tone: "neutral", icon: Clock },
  "Not Started": { tone: "neutral", icon: Clock },
  Open: { tone: "info", icon: AlertCircle },
  "Waiting for Company": { tone: "warning", icon: Clock },
  Resolved: { tone: "success", icon: CheckCircle2 },
  Starter: { tone: "neutral", icon: CheckCircle2 },
  Business: { tone: "info", icon: CheckCircle2 },
  Professional: { tone: "info", icon: CheckCircle2 },
  Enterprise: { tone: "accent", icon: CheckCircle2 },
  "Payment pending": { tone: "warning", icon: Clock },
  Medium: { tone: "info", icon: AlertCircle },
  High: { tone: "warning", icon: AlertCircle },
  Critical: { tone: "error", icon: AlertCircle },
  Low: { tone: "neutral", icon: Clock },
  Operational: { tone: "success", icon: CheckCircle2 },
  Degraded: { tone: "warning", icon: AlertCircle },
  Down: { tone: "error", icon: XCircle },
  "Not configured": { tone: "neutral", icon: Clock },
};

const TONE_CLASSES: Record<
  StatusTone,
  { badge: string; dot: string }
> = {
  success: {
    badge: "border-success/35 bg-success/10 text-success",
    dot: "bg-success",
  },
  warning: {
    badge: "border-warning/35 bg-warning/10 text-warning",
    dot: "bg-warning",
  },
  error: {
    badge: "border-error/35 bg-error/10 text-error",
    dot: "bg-error",
  },
  info: {
    badge: "border-accent/40 bg-accent/15 text-navy",
    dot: "bg-accent",
  },
  accent: {
    badge: "border-accent/40 bg-accent/15 text-navy",
    dot: "bg-accent",
  },
  neutral: {
    badge: "border-border bg-page text-navy/80",
    dot: "bg-navy/50",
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
