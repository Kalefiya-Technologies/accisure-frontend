"use client";

import React, { useId } from "react";
import { Phone } from "lucide-react";
import { normalizeEthiopianPhone } from "@/app/lib/auth-core";
import { focusRing } from "./styles";

export const PHONE_COUNTRIES = [
  {
    code: "ET",
    name: "Ethiopia",
    dial: "+251",
    maxDigits: 9,
    description: "East Africa. Mobile numbers usually start with 9 or 7.",
  },
] as const;

export type PhoneCountryCode = (typeof PHONE_COUNTRIES)[number]["code"];

export interface CountryPhoneInputProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  required?: boolean;
  helperText?: string;
  className?: string;
  id?: string;
  disabled?: boolean;
  autoComplete?: string;
  defaultCountry?: PhoneCountryCode;
}

const INPUT_BASE =
  `min-h-10 w-full min-w-0 rounded-md border bg-card px-3 py-2 text-sm text-midnight placeholder:text-navy/45 disabled:cursor-not-allowed disabled:bg-mist disabled:text-navy/50 ${focusRing}`;

function nationalDigits(value: string): string {
  const compact = value.trim().replace(/[\s\-().]/g, "");
  if (!compact) return "";
  if (/^0[79]\d{0,8}$/.test(compact)) return compact.slice(1);
  if (/^[79]\d{0,8}$/.test(compact)) return compact;
  let digits = compact.startsWith("+") ? compact.slice(1) : compact;
  if (digits.startsWith("00251")) digits = digits.slice(2);
  if (digits.startsWith("251")) digits = digits.slice(3);
  if (digits.startsWith("0")) digits = digits.slice(1);
  return digits.replace(/\D/g, "").slice(0, 9);
}

/** Ethiopian telephone input. Country code is shown once; the user types 9 digits. */
export function CountryPhoneInput({
  label = "Telephone",
  value,
  onChange,
  onBlur,
  error,
  required,
  helperText,
  className = "",
  id,
  disabled,
  autoComplete = "tel",
}: CountryPhoneInputProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const national = nationalDigits(value);
  const feedbackId = `${fieldId}-feedback`;
  const border = error ? "border-error" : "border-navy/55";

  function handleNationalChange(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 9);
    onChange(digits ? `+251${digits}` : "");
  }

  function handleBlur() {
    const next = normalizeEthiopianPhone(value);
    if (next) onChange(next);
    onBlur?.();
  }

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label ? (
        <label
          htmlFor={fieldId}
          className="flex items-center gap-1 text-sm font-medium text-midnight"
        >
          <span>{label}</span>
          {required ? (
            <span aria-hidden="true" className="text-error">
              *
            </span>
          ) : null}
        </label>
      ) : null}

      <div className={`flex min-h-10 overflow-hidden rounded-md border bg-card ${border}`}>
        <span
          className="inline-flex shrink-0 items-center border-r border-navy/15 bg-page px-3 text-sm font-semibold text-navy"
          aria-hidden="true"
        >
          +251
        </span>
        <div className="relative min-w-0 flex-1">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy/45"
          >
            <Phone className="h-4 w-4" />
          </span>
          <input
            id={fieldId}
            type="tel"
            inputMode="numeric"
            disabled={disabled}
            autoComplete={autoComplete}
            value={national}
            onChange={(event) => handleNationalChange(event.target.value)}
            onBlur={handleBlur}
            placeholder="911555010"
            aria-invalid={error ? true : undefined}
            aria-describedby={feedbackId}
            className={`${INPUT_BASE} rounded-none border-0 pl-10 ${focusRing}`}
          />
        </div>
      </div>

      {error ? (
        <p id={feedbackId} className="text-xs font-medium text-error">
          {error}
        </p>
      ) : (
        <p id={feedbackId} className="text-xs leading-relaxed text-navy/60">
          {helperText ?? "Enter the 9-digit Ethiopian mobile number. Do not type +251 again."}
        </p>
      )}
    </div>
  );
}

/** @deprecated Use CountryPhoneInput */
export const EthiopianPhoneInput = CountryPhoneInput;
export type EthiopianPhoneInputProps = CountryPhoneInputProps;
