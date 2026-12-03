"use client";

import React from "react";
import {
  Check,
  Edit3,
  Eye,
  Loader2,
  Save,
  Send,
  Trash2,
  X,
  XCircle,
} from "lucide-react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "success"
  | "warning"
  | "danger"
  | "accent";

export type ButtonSize = "xs" | "sm" | "md" | "lg";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-card shadow-xs hover:bg-primary/90 focus-visible:ring-primary/40",
  secondary:
    "bg-navy text-card shadow-xs hover:bg-navy/90 focus-visible:ring-navy/40",
  outline:
    "border border-navy/15 bg-card text-navy hover:border-primary/45 hover:bg-page focus-visible:ring-primary/30",
  ghost:
    "bg-transparent text-navy/80 hover:bg-navy/6 hover:text-navy focus-visible:ring-navy/25",
  success:
    "bg-success text-card shadow-xs hover:bg-success/90 focus-visible:ring-success/40",
  warning:
    "bg-warning text-navy shadow-xs hover:bg-warning/90 focus-visible:ring-warning/40",
  danger:
    "bg-error text-card shadow-xs hover:bg-error/90 focus-visible:ring-error/40",
  accent:
    "bg-accent text-card shadow-xs hover:bg-accent/90 focus-visible:ring-accent/40",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: "h-7 gap-1 rounded-md px-2.5 text-xs",
  sm: "h-8.5 gap-1.5 rounded-lg px-3 text-xs",
  md: "h-10 gap-2 rounded-lg px-4 text-sm",
  lg: "h-11.5 gap-2 rounded-lg px-5 text-sm",
};

/** Standard AcciSure button component with semantic variants and loading indicator. */
export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  disabled,
  className = "",
  children,
  type = "button",
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center font-semibold transition focus-visible:outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-55 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0" />
      ) : (
        leftIcon && <span className="shrink-0">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!loading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
    </button>
  );
}

export type StandardActionIntent =
  | "save"
  | "cancel"
  | "edit"
  | "delete"
  | "view"
  | "submit"
  | "approve"
  | "reject";

const ACTION_PRESETS: Record<
  StandardActionIntent,
  {
    label: string;
    variant: ButtonVariant;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  save: { label: "Save", variant: "primary", icon: Save },
  cancel: { label: "Cancel", variant: "outline", icon: X },
  edit: { label: "Edit", variant: "outline", icon: Edit3 },
  delete: { label: "Delete", variant: "danger", icon: Trash2 },
  view: { label: "View", variant: "ghost", icon: Eye },
  submit: { label: "Submit", variant: "primary", icon: Send },
  approve: { label: "Approve", variant: "success", icon: Check },
  reject: { label: "Reject", variant: "danger", icon: XCircle },
};

export interface ActionButtonProps
  extends Omit<ButtonProps, "variant" | "leftIcon"> {
  intent: StandardActionIntent;
  iconOnly?: boolean;
}

/** Semantic action button implementing Module 1 standard actions (Save, Cancel, Edit, Delete, View, Submit, Approve, Reject). */
export function ActionButton({
  intent,
  iconOnly = false,
  children,
  size = "sm",
  ...props
}: ActionButtonProps) {
  const preset = ACTION_PRESETS[intent];
  const Icon = preset.icon;

  return (
    <Button
      variant={preset.variant}
      size={size}
      leftIcon={!iconOnly ? <Icon className="h-3.5 w-3.5" /> : undefined}
      aria-label={iconOnly ? preset.label : undefined}
      title={iconOnly ? preset.label : undefined}
      {...props}
    >
      {iconOnly ? <Icon className="h-3.5 w-3.5" /> : (children ?? preset.label)}
    </Button>
  );
}
