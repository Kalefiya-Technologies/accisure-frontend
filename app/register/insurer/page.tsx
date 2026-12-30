"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, ClipboardList, Mail, User } from "lucide-react";
import { normalizeEthiopianPhone } from "@/app/lib/auth-core";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import {
  nestRegisterCompany,
  pendingCompanyTrackHref,
  readPendingCompanyRegistration,
  tenantErrorMessage,
  writePendingCompanyRegistration,
} from "@/app/lib/tenants-api";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import { CompanyPlanChoice } from "@/app/components/auth/CompanyPlanChoice";
import {
  buildOnboardingRequirementNote,
  DEFAULT_PLAN_OPTIONS,
  mapModeQueryToChoice,
  mapPlanQueryToCode,
  toPlanOptionItems,
  type CompanyOnboardingChoice,
  type PlanOptionItem,
} from "@/app/components/auth/company-plan-option";
import { RegisterInsurerHero } from "@/app/components/auth/RegisterInsurerHero";
import { nestListPublicPlans } from "@/app/lib/public-api";
import {
  companyPositionError,
  companyPositionOptions,
  isOtherCompanyPosition,
  resolveCompanyPosition,
} from "@/app/lib/company-positions";
import {
  AlertBanner,
  Button,
  CheckboxField,
  CountryPhoneInput,
  SelectDropdown,
  TextInput,
  useToast,
} from "@/app/components/ui";

export default function RegisterInsurerApplicantPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [statusHref, setStatusHref] = useState("/insurer-apply?tab=status");

  const [companyLegalName, setCompanyLegalName] = useState("");
  const [email, setEmail] = useState("");
  const [companyPhone, setCompanyPhone] = useState("");
  const [representativeName, setRepresentativeName] = useState("");
  const [representativeTitle, setRepresentativeTitle] = useState("");
  const [otherPosition, setOtherPosition] = useState("");
  const [onboardingChoice, setOnboardingChoice] =
    useState<CompanyOnboardingChoice>("trial");
  const [preferredPlanCode, setPreferredPlanCode] = useState("starter");
  const [planOptions, setPlanOptions] =
    useState<PlanOptionItem[]>(DEFAULT_PLAN_OPTIONS);
  const [agreed, setAgreed] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setStatusHref(pendingCompanyTrackHref(readPendingCompanyRegistration()));
    const searchParams = new URLSearchParams(window.location.search);
    const planParam = searchParams.get("plan");
    const modeParam = searchParams.get("mode");
    const mappedPlan = mapPlanQueryToCode(planParam);
    if (planParam) {
      setPreferredPlanCode(mappedPlan);
    }
    if (modeParam || planParam) {
      setOnboardingChoice(mapModeQueryToChoice(modeParam, mappedPlan));
    }

    let cancelled = false;
    void nestListPublicPlans()
      .then((rows) => {
        if (!cancelled && rows.length > 0) {
          setPlanOptions(toPlanOptionItems(rows));
        }
      })
      .catch(() => {
        // Keep default plan options when the catalog endpoint is unavailable.
      });
    return () => {
      cancelled = true;
    };
  }, []);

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
    const positionError = companyPositionError(
      representativeTitle,
      otherPosition
    );
    if (positionError) {
      if (isOtherCompanyPosition(representativeTitle)) {
        nextErrors.otherPosition = positionError;
      } else {
        nextErrors.representativeTitle = positionError;
      }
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

    const contactPosition = resolveCompanyPosition(
      representativeTitle,
      otherPosition
    );

    setSubmitting(true);
    try {
      const onboardingNote = buildOnboardingRequirementNote({
        choice: onboardingChoice,
        planCode: preferredPlanCode,
        plans: planOptions,
      });
      const bundle = await nestRegisterCompany({
        companyLegalName: companyLegalName.trim(),
        contactEmail: email.trim().toLowerCase(),
        contactPhone: normalizedPhone ?? companyPhone,
        contactPersonName: representativeName.trim(),
        contactPosition,
        preferredPlanCode,
        additionalRequirements: onboardingNote,
      });
      const reference = bundle.application.id;
      const contactEmail = email.trim().toLowerCase();

      writePendingCompanyRegistration({
        email: contactEmail,
        legalName: companyLegalName.trim(),
        phone: normalizedPhone ?? companyPhone,
        representativeTitle: contactPosition,
        representativeName: representativeName.trim(),
        reference,
        preferredPlanCode,
        onboardingChoice,
      });
      setStatusHref(pendingCompanyTrackHref({ reference, email: contactEmail }));

      showToast({
        type: "success",
        title: "Check Gmail for your code",
        message: `A 6-digit OTP was sent to ${email.trim()}. The system assigned application ${reference}.`,
      });
      const otpParams = new URLSearchParams({
        identifier: contactEmail,
        purpose: "verification",
        reference,
      });
      router.push(`/verify-otp?${otpParams.toString()}`);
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
          <SelectDropdown
            label="Position at company"
            required
            value={representativeTitle}
            onChange={(event) => setRepresentativeTitle(event.target.value)}
            placeholder="Select position"
            options={companyPositionOptions()}
            error={errors.representativeTitle}
          />
        </div>
        {isOtherCompanyPosition(representativeTitle) ? (
          <TextInput
            label="Other position"
            required
            value={otherPosition}
            onChange={(event) => setOtherPosition(event.target.value)}
            placeholder=""
            error={errors.otherPosition}
          />
        ) : null}

        <CompanyPlanChoice
          choice={onboardingChoice}
          onChoiceChange={setOnboardingChoice}
          selectedPlanCode={preferredPlanCode}
          onPlanCodeChange={setPreferredPlanCode}
          plans={planOptions}
        />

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
          Already activated? Sign in
        </Link>
        <Link
          href={statusHref}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-navy/15 bg-white px-4 py-3 text-sm font-semibold text-navy transition hover:border-primary/40 hover:text-primary"
        >
          <ClipboardList className="h-4 w-4 text-primary" />
          Check application status
        </Link>
      </section>
    </AuthPageShell>
  );
}
