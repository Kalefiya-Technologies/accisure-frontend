"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, ClipboardList, Mail, User } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { normalizePhoneNumber } from "@/app/lib/auth-core";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import { RegisterInsurerHero } from "@/app/components/auth/RegisterInsurerHero";
import {
  AlertBanner,
  Button,
  CheckboxField,
  CountryPhoneInput,
  PasswordInput,
  TextInput,
  useToast,
} from "@/app/components/ui";

const PENDING_COMPANY_KEY = "accisure_pending_company_registration_v1";

export default function RegisterInsurerApplicantPage() {
  const router = useRouter();
  const { registerInsurerApplicant } = useAuth();
  const { showToast } = useToast();

  const [companyLegalName, setCompanyLegalName] = useState("");
  const [email, setEmail] = useState("");
  const [companyPhone, setCompanyPhone] = useState("");
  const [representativeName, setRepresentativeName] = useState("");
  const [representativeTitle, setRepresentativeTitle] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const nextErrors: Record<string, string> = {};
    if (!companyLegalName.trim()) {
      nextErrors.companyLegalName = "Company legal name is required.";
    }
    if (!email.trim()) {
      nextErrors.email = "Official company email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = "Enter a valid official company email address.";
    }

    const normalizedPhone = normalizePhoneNumber(companyPhone);
    if (!companyPhone.trim()) {
      nextErrors.companyPhone = "Company telephone is required.";
    } else if (!normalizedPhone) {
      nextErrors.companyPhone =
        "Enter a valid phone number with country code.";
    }

    const nameParts = representativeName.trim().split(/\s+/).filter(Boolean);
    if (nameParts.length < 2) {
      nextErrors.representativeName =
        "Enter the authorized representative's full name.";
    }
    if (!representativeTitle.trim()) {
      nextErrors.representativeTitle =
        "Enter the representative's company position.";
    }

    if (!password) {
      nextErrors.password = "Password is required.";
    } else if (password.length < 8) {
      nextErrors.password = "Password must be at least 8 characters.";
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = "Please confirm the password.";
    } else if (confirmPassword !== password) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }
    if (!agreed) {
      nextErrors.agreed =
        "Confirm you are authorized to register this insurance company.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const firstName = nameParts[0];
    const lastName = nameParts.slice(1).join(" ");

    const result = registerInsurerApplicant({
      firstName,
      lastName,
      email,
      phone: normalizedPhone ?? companyPhone,
      password,
      companyLegalName: companyLegalName.trim(),
    });

    if (!result.ok) {
      setFormError(result.error ?? "Unable to register the insurance company.");
      return;
    }

    if (typeof window !== "undefined") {
      window.localStorage.setItem(
        PENDING_COMPANY_KEY,
        JSON.stringify({
          email: email.trim().toLowerCase(),
          legalName: companyLegalName.trim(),
          phone: normalizedPhone ?? companyPhone,
          representativeTitle: representativeTitle.trim(),
          representativeName: representativeName.trim(),
        })
      );
    }

    showToast({
      type: "success",
      title: "Insurance company registration started",
      message: "Verify the official company email to continue the application.",
    });
    router.push(result.redirectTo ?? "/verify-otp");
  }

  return (
    <AuthPageShell
      maxWidth="md"
      hero={<RegisterInsurerHero />}
      showBrandMark
      backHref="/"
      backLabel="Back to Home"
    >
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan">
          Company
        </p>
        <h1 className="font-display text-3xl tracking-tight text-navy">
          Register company
        </h1>
        <p className="text-sm text-navy/65">
          For insurance companies. Customers use the mobile app.
        </p>
      </div>

      {formError && (
        <div className="mt-5">
          <AlertBanner
            type="error"
            title="Unable to register the insurance company"
            message={formError}
            onDismiss={() => setFormError(null)}
          />
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
        <TextInput
          label="Company legal name"
          required
          value={companyLegalName}
          onChange={(event) => setCompanyLegalName(event.target.value)}
          placeholder=""
          leftIcon={<Building2 className="h-4 w-4" />}
          error={errors.companyLegalName}
        />

        <TextInput
          label="Official company email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder=""
          leftIcon={<Mail className="h-4 w-4" />}
          error={errors.email}
        />

        <CountryPhoneInput
          label="Company telephone"
          required
          value={companyPhone}
          onChange={setCompanyPhone}
          error={errors.companyPhone}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput
            label="Authorized representative"
            required
            value={representativeName}
            onChange={(event) => setRepresentativeName(event.target.value)}
            placeholder=""
            leftIcon={<User className="h-4 w-4" />}
            error={errors.representativeName}
          />
          <TextInput
            label="Position at company"
            required
            value={representativeTitle}
            onChange={(event) => setRepresentativeTitle(event.target.value)}
            placeholder=""
            error={errors.representativeTitle}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <PasswordInput
            label="Password"
            required
            showStrength
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder=""
            error={errors.password}
          />
          <PasswordInput
            label="Confirm password"
            required
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder=""
            error={errors.confirmPassword}
          />
        </div>

        <CheckboxField
          checked={agreed}
          onChange={setAgreed}
          error={errors.agreed}
          label={
            <span>
              I am authorized to register this insurance company and agree to the{" "}
              <Link href="/terms" className="font-semibold text-primary hover:underline">
                Terms &amp; Conditions
              </Link>{" "}
              and{" "}
              <Link
                href="/privacy-policy"
                className="font-semibold text-primary hover:underline"
              >
                Privacy Policy
              </Link>
              .
            </span>
          }
        />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          rightIcon={<ArrowRight className="h-4 w-4" />}
        >
          Register insurance company
        </Button>
      </form>

      <section className="mt-4 space-y-2 border-t border-navy/10 pt-4">
        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-navy/15 bg-page px-4 py-3 text-sm font-semibold text-navy transition hover:border-primary/40 hover:text-primary"
        >
          Already registered? Sign in
        </Link>
        <Link
          href="/insurer-apply?tab=status"
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-navy/15 bg-white px-4 py-3 text-sm font-semibold text-navy transition hover:border-primary/40 hover:text-primary"
        >
          <ClipboardList className="h-4 w-4 text-primary" />
          Check application status
        </Link>
      </section>
    </AuthPageShell>
  );
}
