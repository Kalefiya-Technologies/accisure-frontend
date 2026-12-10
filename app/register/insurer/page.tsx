"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, Mail, Phone, User } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { normalizeEthiopianPhone } from "@/app/lib/auth-core";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import { RegisterInsurerHero } from "@/app/components/auth/RegisterInsurerHero";
import {
  AlertBanner,
  Button,
  CheckboxField,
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

    const normalizedPhone = normalizeEthiopianPhone(companyPhone);
    if (!companyPhone.trim()) {
      nextErrors.companyPhone = "Company telephone is required.";
    } else if (!normalizedPhone) {
      nextErrors.companyPhone =
        "Enter a valid Ethiopian company telephone in +251 format (e.g. +251911000000).";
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
      maxWidth="lg"
      hero={<RegisterInsurerHero />}
      headerLabel="Company registration"
    >
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan">
          Start company onboarding
        </p>
        <h1 className="font-display text-3xl tracking-tight text-navy">
          Register your insurance company
        </h1>
        <p className="text-sm leading-relaxed text-navy/65">
          Create the official company account that will own your future AcciSure
          workspace. Provide the company legal identity, authorized
          representative details and a secure password. After email verification
          you will continue into licensing document submission and platform
          compliance review before operational modules are unlocked.
        </p>
        <p className="text-xs leading-relaxed text-navy/55">
          This form is for insurance companies only. It is not used for vehicle
          owner or personal customer registration.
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

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
        <section className="space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-navy">Insurance company identity</h2>
            <p className="mt-1 text-xs text-navy/60">
              Use the legal company name and official contact channels that will
              appear in onboarding review and future workspace administration.
            </p>
          </div>
          <TextInput
            label="Company legal name"
            required
            value={companyLegalName}
            onChange={(event) => setCompanyLegalName(event.target.value)}
            placeholder="Example Insurance S.C."
            leftIcon={<Building2 className="h-4 w-4" />}
            error={errors.companyLegalName}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput
              label="Official company email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="company@insurance-company.com"
              leftIcon={<Mail className="h-4 w-4" />}
              error={errors.email}
            />
            <TextInput
              label="Company telephone (+251)"
              type="tel"
              required
              autoComplete="tel"
              value={companyPhone}
              onChange={(event) => setCompanyPhone(event.target.value)}
              onBlur={() => {
                const normalized = normalizeEthiopianPhone(companyPhone);
                if (normalized) setCompanyPhone(normalized);
              }}
              placeholder="+251911000000"
              leftIcon={<Phone className="h-4 w-4" />}
              error={errors.companyPhone}
            />
          </div>
        </section>

        <section className="space-y-4 border-t border-navy/10 pt-5">
          <div>
            <h2 className="text-sm font-semibold text-navy">
              Authorized company representative
            </h2>
            <p className="mt-1 text-xs text-navy/60">
              Name the person authorized to register this insurer, receive
              verification messages and continue the onboarding application on
              behalf of the company.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput
              label="Representative full name"
              required
              value={representativeName}
              onChange={(event) => setRepresentativeName(event.target.value)}
              placeholder="Full name"
              leftIcon={<User className="h-4 w-4" />}
              error={errors.representativeName}
            />
            <TextInput
              label="Company position"
              required
              value={representativeTitle}
              onChange={(event) => setRepresentativeTitle(event.target.value)}
              placeholder="Compliance Manager"
              error={errors.representativeTitle}
            />
          </div>
        </section>

        <section className="space-y-4 border-t border-navy/10 pt-5">
          <div>
            <h2 className="text-sm font-semibold text-navy">Workspace sign-in password</h2>
            <p className="mt-1 text-xs text-navy/60">
              This password protects the company account used after verification
              and during later workspace access.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <PasswordInput
              label="Password"
              required
              showStrength
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Minimum 8 characters"
              error={errors.password}
            />
            <PasswordInput
              label="Confirm password"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Re-enter password"
              error={errors.confirmPassword}
            />
          </div>
        </section>

        <CheckboxField
          checked={agreed}
          onChange={setAgreed}
          error={errors.agreed}
          label={
            <span>
              I am authorized to register this insurance company on AcciSure and
              I agree to the{" "}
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

      <div className="mt-6 space-y-2 border-t border-navy/10 pt-5 text-center text-xs text-navy/70">
        <p>
          Already registered?{" "}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Sign in to this company's workspace
          </Link>
        </p>
        <p>
          Submitted an application already?{" "}
          <Link
            href="/insurer-apply?tab=status"
            className="font-semibold text-primary hover:underline"
          >
            Check application status
          </Link>
        </p>
      </div>
    </AuthPageShell>
  );
}
