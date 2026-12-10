"use client";

import React, { useId, useMemo, useState } from "react";
import { Phone } from "lucide-react";
import { normalizeEthiopianPhone } from "@/app/lib/auth-core";
import { focusRing } from "./styles";

export const ETHIOPIAN_PHONE_FORMATS = [
  {
    id: "intl",
    label: "+251",
    description: "International (+2519… / +2517…)",
    prefix: "+251",
    maxDigits: 9,
  },
  {
    id: "local0",
    label: "0…",
    description: "Local with 0 (09… / 07…)",
    prefix: "0",
    maxDigits: 9,
  },
  {
    id: "local",
    label: "9/7…",
    description: "Local without 0 (9… / 7…)",
    prefix: "",
    maxDigits: 9,
  },
  {
    id: "cc",
    label: "251…",
    description: "Country code without + (2519… / 2517…)",
    prefix: "251",
    maxDigits: 9,
  },
  {
    id: "intl00",
    label: "00251…",
    description: "International dial-out (002519… / 002517…)",
    prefix: "00251",
    maxDigits: 9,
  },
] as const;

export type EthiopianPhoneFormatId = (typeof ETHIOPIAN_PHONE_FORMATS)[number]["id"];

export interface EthiopianPhoneInputProps {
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
}

const INPUT_BASE =
  `min-h-10 w-full min-w-0 rounded-md border bg-card px-3 py-2 text-sm text-midnight placeholder:text-navy/45 disabled:cursor-not-allowed disabled:bg-mist disabled:text-navy/50 ${focusRing}`;

function fieldBorder(error?: string) {
  return error ? "border-error" : "border-navy/55";
}

function detectFormat(value: string): EthiopianPhoneFormatId {
  const compact = value.trim().replace(/[\s\-().]/g, "");
  if (compact.startsWith("00251")) return "intl00";
  if (compact.startsWith("+251")) return "intl";
  if (compact.startsWith("251")) return "cc";
  if (/^0[79]/.test(compact)) return "local0";
  if (/^[79]/.test(compact)) return "local";
  return "intl";
}

function extractSubscriber(value: string, formatId: EthiopianPhoneFormatId): string {
  const compact = value.trim().replace(/[\s\-().]/g, "");
  const format = ETHIOPIAN_PHONE_FORMATS.find((item) => item.id === formatId)!;
  if (!format.prefix) {
    return compact.replace(/\D/g, "").slice(0, format.maxDigits);
  }
  const withoutPrefix = compact.startsWith(format.prefix)
    ? compact.slice(format.prefix.length)
    : compact.replace(/^\+?0*251|^0/, "");
  return withoutPrefix.replace(/\D/g, "").slice(0, format.maxDigits);
}

function composeValue(formatId: EthiopianPhoneFormatId, subscriber: string): string {
  const format = ETHIOPIAN_PHONE_FORMATS.find((item) => item.id === formatId)!;
  return `${format.prefix}${subscriber}`;
}

/** Ethiopian mobile input with selectable accepted formats; values normalize to +251. */
export function EthiopianPhoneInput({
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
}: EthiopianPhoneInputProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const [formatId, setFormatId] = useState<EthiopianPhoneFormatId>(() =>
    value ? detectFormat(value) : "intl"
  );

  const format = useMemo(
    () => ETHIOPIAN_PHONE_FORMATS.find((item) => item.id === formatId)!,
    [formatId]
  );
  const subscriber = extractSubscriber(value, formatId);
  const normalized = value ? normalizeEthiopianPhone(value) : null;

  function handleFormatChange(nextFormatId: EthiopianPhoneFormatId) {
    setFormatId(nextFormatId);
    const digits = extractSubscriber(value, formatId);
    onChange(composeValue(nextFormatId, digits));
  }

  function handleSubscriberChange(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, format.maxDigits);
    onChange(composeValue(formatId, digits));
  }

  function handleBlur() {
    const next = normalizeEthiopianPhone(value);
    if (next) {
      onChange(next);
      setFormatId("intl");
    }
    onBlur?.();
  }

  const feedbackId = error || helperText || normalized ? `${fieldId}-feedback` : undefined;

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label ? (
        <label
          htmlFor={fieldId}
          className="flex items-center gap-1 text-sm font-medium text-midnight"
        >
          <span>{label}</span>
          {required ? <span aria-hidden="true" className="text-error">*</span> : null}
        </label>
      ) : null}

      <div className="flex gap-2">
        <label className="sr-only" htmlFor={`${fieldId}-format`}>
          Ethiopian phone format
        </label>
        <select
          id={`${fieldId}-format`}
          value={formatId}
          disabled={disabled}
          onChange={(event) =>
            handleFormatChange(event.target.value as EthiopianPhoneFormatId)
          }
          className={`${INPUT_BASE} ${fieldBorder(error)} w-[7.25rem] shrink-0 appearance-none pr-7`}
          aria-label="Ethiopian phone format"
        >
          {ETHIOPIAN_PHONE_FORMATS.map((item) => (
            <option key={item.id} value={item.id} title={item.description}>
              {item.label}
            </option>
          ))}
        </select>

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
            required={required}
            disabled={disabled}
            autoComplete={autoComplete}
            value={subscriber}
            onChange={(event) => handleSubscriberChange(event.target.value)}
            onBlur={handleBlur}
            placeholder="9XXXXXXXX"
            aria-invalid={error ? true : undefined}
            aria-describedby={feedbackId}
            className={`${INPUT_BASE} ${fieldBorder(error)} pl-10`}
          />
        </div>
      </div>

      {error ? (
        <p id={feedbackId} className="text-xs font-medium text-error">
          {error}
        </p>
      ) : normalized ? (
        <p id={feedbackId} className="text-xs text-navy/70">
          Saved as {normalized}
        </p>
      ) : helperText ? (
        <p id={feedbackId} className="text-xs text-navy/70">
          {helperText}
        </p>
      ) : (
        <p id={feedbackId} className="text-xs text-navy/60">
          {format.description}. Mobile numbers start with 9 or 7.
        </p>
      )}
    </div>
  );
}
