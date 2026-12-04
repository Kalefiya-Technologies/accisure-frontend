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
import { focusRing } from "./styles";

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
  ref?: React.Ref<HTMLButtonElement>;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "border-transparent bg-primary text-white hover:bg-midnight disabled:bg-primary/55",
  secondary:
    "border-border bg-mist text-midnight hover:bg-border/80",
  outline: "border-border bg-card text-midnight hover:bg-page",
  ghost: "border-transparent bg-transparent text-navy hover:bg-mist",
  success: "border-transparent bg-success text-white hover:brightness-95",
  warning: "border-warning/40 bg-warning/15 text-warning hover:bg-warning/25",
  danger: "border-transparent bg-error text-white hover:brightness-95",
  accent: "border-transparent bg-accent text-midnight hover:brightness-95",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: "min-h-7 gap-1 px-2.5 py-1 text-xs",
  sm: "min-h-9 gap-1.5 px-3 py-1.5 text-xs",
  md: "min-h-10 gap-2 px-4 py-2 text-sm",
  lg: "min-h-11 gap-2 px-5 py-2 text-sm",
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
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center rounded-md border text-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${focusRing} ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 shrink-0 motion-safe:animate-spin" />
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
