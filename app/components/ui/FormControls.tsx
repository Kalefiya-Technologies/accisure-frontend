"use client";

import React, { useId, useState } from "react";
import { ChevronDown, Eye, EyeOff, Search, X } from "lucide-react";
import { focusRing } from "./styles";

interface BaseFieldProps {
  label?: string;
  helperText?: string;
  error?: string;
  required?: boolean;
  className?: string;
}

const INPUT_BASE =
  `min-h-10 w-full min-w-0 rounded-md border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 ${focusRing}`;
const ICON_BUTTON =
  `absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 ${focusRing}`;

function fieldBorder(error?: string) {
  return error
    ? "border-red-600"
    : "border-slate-500";
}

function feedbackProps(id: string, error?: string, helperText?: string, aria?: React.AriaAttributes) {
  const feedbackId = error || helperText ? `${id}-feedback` : undefined;
  return {
    "aria-invalid": error ? true : aria?.["aria-invalid"],
    "aria-describedby": [aria?.["aria-describedby"], feedbackId].filter(Boolean).join(" ") || undefined,
  };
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
          className="flex items-center gap-1 text-sm font-medium text-slate-900"
        >
          <span>{label}</span>
          {required && <span aria-hidden="true" className="text-red-700">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-feedback`} className="text-xs font-medium text-red-700">{error}</p>
      ) : (
        helperText && <p id={`${id}-feedback`} className="text-xs text-slate-600">{helperText}</p>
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
          <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
            {leftIcon}
          </span>
        )}
        <input
          id={fieldId}
          required={required}
          className={`${INPUT_BASE} ${fieldBorder(error)} ${
            leftIcon ? "pl-10" : ""
          }`}
          {...props}
          {...feedbackProps(fieldId, error, helperText, props)}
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
      ? "bg-red-700"
      : strength === 2
      ? "bg-amber-600"
      : strength === 3
      ? "bg-blue-700"
      : "bg-emerald-700";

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
          required={required}
          value={value}
          className={`${INPUT_BASE} ${fieldBorder(error)} pr-11`}
          {...props}
          type={visible ? "text" : "password"}
          {...feedbackProps(fieldId, error, helperText, props)}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-controls={fieldId}
          className={ICON_BUTTON}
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
                  strength >= step ? strengthBarClass : "bg-slate-200"
                }`}
              />
            ))}
          </div>
          <p className="text-xs text-slate-600">
            Password strength: <span className="font-medium text-slate-900">{strengthLabel}</span>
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
        className={`${INPUT_BASE} ${fieldBorder(error)} resize-y`}
        {...props}
        {...feedbackProps(fieldId, error, helperText, props)}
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
          className={`${INPUT_BASE} ${fieldBorder(
            error
          )} ${props.multiple || (props.size ?? 0) > 1 ? "" : "appearance-none pr-10"}`}
          {...props}
          {...feedbackProps(fieldId, error, helperText, props)}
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
        {!props.multiple && (props.size ?? 0) <= 1 && (
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600" />
        )}
      </div>
    </FieldWrapper>
  );
}

export interface DatePickerProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">,
    BaseFieldProps {}

/** Native date picker field with consistent validation styling. */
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
      <input
        id={fieldId}
        required={required}
        className={`${INPUT_BASE} ${fieldBorder(error)}`}
        {...props}
        type="date"
        {...feedbackProps(fieldId, error, helperText, props)}
      />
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
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
      <input
        type="search"
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`${INPUT_BASE} ${fieldBorder()} pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden`}
      />
      {value.length > 0 && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className={ICON_BUTTON}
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
        className="flex cursor-pointer items-start gap-2.5 text-sm leading-relaxed text-slate-800"
      >
        <input
          id={fieldId}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className={`mt-0.5 size-4 shrink-0 accent-slate-900 ${focusRing}`}
          {...feedbackProps(fieldId, error)}
        />
        <span>{label}</span>
      </label>
      {error && <p id={`${fieldId}-feedback`} className="text-xs font-medium text-red-700">{error}</p>}
    </div>
  );
}
