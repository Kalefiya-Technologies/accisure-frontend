"use client";

import React, { useId, useMemo, useState } from "react";
import { Phone } from "lucide-react";
import { normalizePhoneNumber } from "@/app/lib/auth-core";
import { focusRing } from "./styles";

/** Common country dial codes for registration telephone selection. */
export const PHONE_COUNTRIES = [
  { code: "ET", name: "Ethiopia", dial: "+251", maxDigits: 9 },
  { code: "US", name: "United States", dial: "+1", maxDigits: 10 },
  { code: "CA", name: "Canada", dial: "+1", maxDigits: 10 },
  { code: "GB", name: "United Kingdom", dial: "+44", maxDigits: 10 },
  { code: "KE", name: "Kenya", dial: "+254", maxDigits: 9 },
  { code: "UG", name: "Uganda", dial: "+256", maxDigits: 9 },
  { code: "TZ", name: "Tanzania", dial: "+255", maxDigits: 9 },
  { code: "SO", name: "Somalia", dial: "+252", maxDigits: 9 },
  { code: "DJ", name: "Djibouti", dial: "+253", maxDigits: 8 },
  { code: "SD", name: "Sudan", dial: "+249", maxDigits: 9 },
  { code: "SS", name: "South Sudan", dial: "+211", maxDigits: 9 },
  { code: "ER", name: "Eritrea", dial: "+291", maxDigits: 7 },
  { code: "EG", name: "Egypt", dial: "+20", maxDigits: 10 },
  { code: "ZA", name: "South Africa", dial: "+27", maxDigits: 9 },
  { code: "NG", name: "Nigeria", dial: "+234", maxDigits: 10 },
  { code: "GH", name: "Ghana", dial: "+233", maxDigits: 9 },
  { code: "RW", name: "Rwanda", dial: "+250", maxDigits: 9 },
  { code: "AE", name: "United Arab Emirates", dial: "+971", maxDigits: 9 },
  { code: "SA", name: "Saudi Arabia", dial: "+966", maxDigits: 9 },
  { code: "QA", name: "Qatar", dial: "+974", maxDigits: 8 },
  { code: "IN", name: "India", dial: "+91", maxDigits: 10 },
  { code: "CN", name: "China", dial: "+86", maxDigits: 11 },
  { code: "DE", name: "Germany", dial: "+49", maxDigits: 11 },
  { code: "FR", name: "France", dial: "+33", maxDigits: 9 },
  { code: "IT", name: "Italy", dial: "+39", maxDigits: 10 },
  { code: "ES", name: "Spain", dial: "+34", maxDigits: 9 },
  { code: "NL", name: "Netherlands", dial: "+31", maxDigits: 9 },
  { code: "TR", name: "Türkiye", dial: "+90", maxDigits: 10 },
  { code: "AU", name: "Australia", dial: "+61", maxDigits: 9 },
  { code: "BR", name: "Brazil", dial: "+55", maxDigits: 11 },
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

function fieldBorder(error?: string) {
  return error ? "border-error" : "border-navy/55";
}

function detectCountry(value: string): PhoneCountryCode {
  const compact = value.trim().replace(/[\s\-().]/g, "");
  if (!compact) return "ET";
  const withPlus = compact.startsWith("+")
    ? compact
    : compact.startsWith("00")
      ? `+${compact.slice(2)}`
      : /^0[79]\d{8}$/.test(compact) || /^[79]\d{8}$/.test(compact)
        ? "+251"
        : compact;
  const ranked = [...PHONE_COUNTRIES].sort((a, b) => b.dial.length - a.dial.length);
  for (const country of ranked) {
    if (withPlus.startsWith(country.dial)) return country.code;
  }
  return "ET";
}

function extractNationalNumber(value: string, countryCode: PhoneCountryCode): string {
  const country = PHONE_COUNTRIES.find((item) => item.code === countryCode)!;
  const compact = value.trim().replace(/[\s\-().]/g, "");
  if (!compact) return "";

  if (country.code === "ET") {
    if (/^0[79]\d{0,8}$/.test(compact)) return compact.slice(1);
    if (/^[79]\d{0,8}$/.test(compact) && !compact.startsWith("251")) return compact;
  }

  let digits = compact.startsWith("+") ? compact.slice(1) : compact;
  if (digits.startsWith("00")) digits = digits.slice(2);
  const dialDigits = country.dial.slice(1);
  if (digits.startsWith(dialDigits)) {
    digits = digits.slice(dialDigits.length);
  }
  if (digits.startsWith("0")) digits = digits.slice(1);
  return digits.replace(/\D/g, "").slice(0, country.maxDigits);
}

function composeValue(countryCode: PhoneCountryCode, national: string): string {
  const country = PHONE_COUNTRIES.find((item) => item.code === countryCode)!;
  return `${country.dial}${national}`;
}

/** International telephone input with selectable country dial codes. */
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
  defaultCountry = "ET",
}: CountryPhoneInputProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const [countryCode, setCountryCode] = useState<PhoneCountryCode>(() =>
    value ? detectCountry(value) : defaultCountry
  );

  const country = useMemo(
    () => PHONE_COUNTRIES.find((item) => item.code === countryCode)!,
    [countryCode]
  );
  const national = extractNationalNumber(value, countryCode);
  const normalized = value ? normalizePhoneNumber(value) : null;

  function handleCountryChange(nextCode: PhoneCountryCode) {
    const digits = extractNationalNumber(value, countryCode);
    setCountryCode(nextCode);
    onChange(composeValue(nextCode, digits));
  }

  function handleNationalChange(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, country.maxDigits);
    onChange(composeValue(countryCode, digits));
  }

  function handleBlur() {
    const next = normalizePhoneNumber(value);
    if (next) {
      onChange(next);
      setCountryCode(detectCountry(next));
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
        <label className="sr-only" htmlFor={`${fieldId}-country`}>
          Country code
        </label>
        <select
          id={`${fieldId}-country`}
          value={countryCode}
          disabled={disabled}
          onChange={(event) => handleCountryChange(event.target.value as PhoneCountryCode)}
          className={`${INPUT_BASE} ${fieldBorder(error)} w-[9.5rem] shrink-0 appearance-none pr-7`}
          aria-label="Country code"
        >
          {PHONE_COUNTRIES.map((item) => (
            <option key={item.code} value={item.code}>
              {item.code} {item.dial}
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
            value={national}
            onChange={(event) => handleNationalChange(event.target.value)}
            onBlur={handleBlur}
            placeholder="Phone number"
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
          {country.name} · {normalized}
        </p>
      ) : helperText ? (
        <p id={feedbackId} className="text-xs text-navy/70">
          {helperText}
        </p>
      ) : (
        <p id={feedbackId} className="text-xs text-navy/60">
          {country.name} ({country.dial})
        </p>
      )}
    </div>
  );
}

/** @deprecated Use CountryPhoneInput */
export const EthiopianPhoneInput = CountryPhoneInput;
export type EthiopianPhoneInputProps = CountryPhoneInputProps;
