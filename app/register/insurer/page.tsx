"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, ClipboardList, Mail, User } from "lucide-react";
import { normalizeEthiopianPhone } from "@/app/lib/auth-core";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import {
  nestRegisterCompany,
  PENDING_APPLICATION_REFERENCE_KEY,
  tenantErrorMessage,
} from "@/app/lib/tenants-api";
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
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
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

    const digitsOnly = companyPhone.replace(/\D/g, "");
    const hasLocalNumber = digitsOnly.replace(/^251/, "").length >= 9;
    const normalizedPhone = normalizeEthiopianPhone(companyPhone);
    if (!hasLocalNumber) {
      nextErrors.companyPhone = "Company telephone is required.";
    } else if (!normalizedPhone) {
      nextErrors.companyPhone =
        "Enter a valid Ethiopian mobile number, for example 911555010.";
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

    if (!isBackendAuthConfigured()) {
      setFormError("The AcciSure API is not configured. Registration cannot start.");
      return;
    }

    setSubmitting(true);
    try {
      const bundle = await nestRegisterCompany({
        companyLegalName: companyLegalName.trim(),
        contactEmail: email.trim().toLowerCase(),
        contactPhone: normalizedPhone ?? companyPhone,
        contactPersonName: representativeName.trim(),
        contactPosition: representativeTitle.trim(),
      });
      const reference = bundle.application.id;

      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(PENDING_APPLICATION_REFERENCE_KEY, reference);
        window.localStorage.setItem(
          PENDING_COMPANY_KEY,
          JSON.stringify({
            email: email.trim().toLowerCase(),
            legalName: companyLegalName.trim(),
            phone: normalizedPhone ?? companyPhone,
            representativeTitle: representativeTitle.trim(),
            representativeName: representativeName.trim(),
            reference,
          })
        );
      }

      showToast({
        type: "success",
        title: "Check Gmail for your code",
        message: `A 6-digit OTP was sent to ${email.trim()}. The system assigned application ${reference}.`,
      });
      router.push(
        `/verify-otp?identifier=${encodeURIComponent(email.trim().toLowerCase())}&purpose=verification`
      );
    } catch (error) {
      setFormError(
        tenantErrorMessage(error, "Unable to register the insurance company.")
      );
    } finally {
      setSubmitting(false);
    }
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
          For insurance companies. After you register, AcciSure emails a 6-digit
          code to this address and assigns an application reference. You do not
          type the reference yourself.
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
          disabled={submitting}
          rightIcon={<ArrowRight className="h-4 w-4" />}
        >
          {submitting ? "Registering…" : "Register insurance company"}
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
