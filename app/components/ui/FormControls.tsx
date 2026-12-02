"use client";

import React, { useId, useState } from "react";
import { Calendar, ChevronDown, Eye, EyeOff, Search, X } from "lucide-react";

interface BaseFieldProps {
  label?: string;
  helperText?: string;
  error?: string;
  required?: boolean;
  className?: string;
}

const INPUT_BASE =
  "w-full rounded-xl border bg-page px-3.5 py-2.5 text-sm text-navy placeholder:text-navy/45 transition focus:bg-card focus:outline-none focus:ring-2";

function fieldBorder(error?: string) {
  return error
    ? "border-error focus:border-error focus:ring-error/25"
    : "border-navy/15 focus:border-primary focus:ring-primary/25";
}

function FieldWrapper({
  id,
  label,
  helperText,
  error,
  required,
  className = "",
  children,
}: BaseFieldProps & { id: string; children: React.ReactNode }) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label
          htmlFor={id}
          className="flex items-center gap-1 text-xs font-semibold text-navy"
        >
          <span>{label}</span>
          {required && <span className="text-error">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs font-medium text-error">{error}</p>
      ) : (
        helperText && <p className="text-xs text-navy/60">{helperText}</p>
      )}
    </div>
  );
}

export interface TextInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size">,
    BaseFieldProps {
  leftIcon?: React.ReactNode;
}

/** Standard text/email/phone input with label, validation error, and optional leading icon. */
export function TextInput({
  label,
  helperText,
  error,
  required,
  leftIcon,
  className = "",
  id,
  ...props
}: TextInputProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;

  return (
    <FieldWrapper
      id={fieldId}
      label={label}
      helperText={helperText}
      error={error}
      required={required}
      className={className}
    >
      <div className="relative">
        {leftIcon && (
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-navy/45">
            {leftIcon}
          </span>
        )}
        <input
          id={fieldId}
          required={required}
          aria-invalid={Boolean(error)}
          className={`${INPUT_BASE} ${fieldBorder(error)} ${
            leftIcon ? "pl-10" : ""
          } disabled:cursor-not-allowed disabled:opacity-60`}
          {...props}
        />
      </div>
    </FieldWrapper>
  );
}

export interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">,
    BaseFieldProps {
  showStrength?: boolean;
}

function getPasswordStrength(value: string) {
  let score = 0;
  if (value.length >= 8) score++;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score++;
  if (/\d/.test(value)) score++;
  if (/[^A-Za-z0-9]/.test(value)) score++;
  return score;
}

/** Password input with built-in show/hide toggle and optional strength meter. */
export function PasswordInput({
  label,
  helperText,
  error,
  required,
  showStrength = false,
  className = "",
  id,
  value,
  ...props
}: PasswordInputProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const [visible, setVisible] = useState(false);

  const strVal = typeof value === "string" ? value : "";
  const strength = showStrength ? getPasswordStrength(strVal) : 0;
  const strengthLabel =
    strength <= 1
      ? "Weak"
      : strength === 2
      ? "Fair"
      : strength === 3
      ? "Good"
      : "Strong";
  const strengthBarClass =
    strength <= 1
      ? "bg-error"
      : strength === 2
      ? "bg-warning"
      : strength === 3
      ? "bg-primary"
      : "bg-success";

  return (
    <FieldWrapper
      id={fieldId}
      label={label}
      helperText={helperText}
      error={error}
      required={required}
      className={className}
    >
      <div className="relative">
        <input
          id={fieldId}
          type={visible ? "text" : "password"}
          required={required}
          value={value}
          aria-invalid={Boolean(error)}
          className={`${INPUT_BASE} ${fieldBorder(error)} pr-11`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-navy/55 transition hover:bg-navy/8 hover:text-navy"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
        </button>
      </div>

      {showStrength && strVal.length > 0 && (
        <div className="space-y-1 pt-0.5">
          <div className="grid grid-cols-4 gap-1">
            {[1, 2, 3, 4].map((step) => (
              <div
                key={step}
                className={`h-1.5 rounded-full transition ${
                  strength >= step ? strengthBarClass : "bg-navy/10"
                }`}
              />
            ))}
          </div>
          <p className="text-[11px] font-medium text-navy/65">
            Password strength: <span className="text-navy">{strengthLabel}</span>
          </p>
        </div>
      )}
    </FieldWrapper>
  );
}

export interface TextAreaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    BaseFieldProps {}

/** Multi-line textarea field with AcciSure form styling and validation feedback. */
export function TextArea({
  label,
  helperText,
  error,
  required,
  className = "",
  id,
  rows = 4,
  ...props
}: TextAreaProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;

  return (
    <FieldWrapper
      id={fieldId}
      label={label}
      helperText={helperText}
      error={error}
      required={required}
      className={className}
    >
      <textarea
        id={fieldId}
        rows={rows}
        required={required}
        aria-invalid={Boolean(error)}
        className={`${INPUT_BASE} ${fieldBorder(error)} resize-y`}
        {...props}
      />
    </FieldWrapper>
  );
}

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectDropdownProps
  extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "children">,
    BaseFieldProps {
  options: SelectOption[];
  placeholder?: string;
}

/** Accessible dropdown select control with custom chevron and error handling. */
export function SelectDropdown({
  label,
  helperText,
  error,
  required,
  options,
  placeholder,
  className = "",
  id,
  ...props
}: SelectDropdownProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;

  return (
    <FieldWrapper
      id={fieldId}
      label={label}
      helperText={helperText}
      error={error}
      required={required}
      className={className}
    >
      <div className="relative">
        <select
          id={fieldId}
          required={required}
          aria-invalid={Boolean(error)}
          className={`${INPUT_BASE} ${fieldBorder(
            error
          )} appearance-none pr-10 disabled:cursor-not-allowed disabled:opacity-60`}
          {...props}
        >
          {placeholder && (
            <option value="" disabled={required}>
              {placeholder}
            </option>
          )}
          {options.map((opt) => (
            <option
              key={opt.value}
              value={opt.value}
              disabled={opt.disabled}
            >
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy/55" />
      </div>
    </FieldWrapper>
  );
}

export interface DatePickerProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">,
    BaseFieldProps {}

/** Reusable date picker field with calendar icon and consistent validation styling. */
export function DatePicker({
  label,
  helperText,
  error,
  required,
  className = "",
  id,
  ...props
}: DatePickerProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;

  return (
    <FieldWrapper
      id={fieldId}
      label={label}
      helperText={helperText}
      error={error}
      required={required}
      className={className}
    >
      <div className="relative">
        <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy/50" />
        <input
          id={fieldId}
          type="date"
          required={required}
          aria-invalid={Boolean(error)}
          className={`${INPUT_BASE} ${fieldBorder(error)} pl-10`}
          {...props}
        />
      </div>
    </FieldWrapper>
  );
}

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}

/** Search field with leading icon and quick-clear action. */
export function SearchInput({
  value,
  onChange,
  placeholder = "Search records...",
  ariaLabel = "Search",
  className = "",
}: SearchInputProps) {
  return (
    <div className={`relative ${className}`}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy/45" />
      <input
        type="search"
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-navy/15 bg-page py-2 pl-10 pr-9 text-sm text-navy placeholder:text-navy/45 transition focus:border-primary focus:bg-card focus:outline-none focus:ring-2 focus:ring-primary/25"
      />
      {value.length > 0 && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-navy/45 transition hover:bg-navy/10 hover:text-navy"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export interface CheckboxFieldProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: React.ReactNode;
  error?: string;
  id?: string;
  className?: string;
}

/** Accessible checkbox control with optional rich label and error text. */
export function CheckboxField({
  checked,
  onChange,
  label,
  error,
  id,
  className = "",
}: CheckboxFieldProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;

  return (
    <div className={`space-y-1 ${className}`}>
      <label
        htmlFor={fieldId}
        className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-navy/80"
      >
        <input
          id={fieldId}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-navy/25 text-primary accent-primary focus:ring-2 focus:ring-primary/30"
        />
        <span>{label}</span>
      </label>
      {error && <p className="text-xs font-medium text-error">{error}</p>}
    </div>
  );
}
