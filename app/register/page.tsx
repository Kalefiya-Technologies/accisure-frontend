"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Mail, Phone, ShieldCheck, User } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import {
  AlertBanner,
  Button,
  CheckboxField,
  PasswordInput,
  TextInput,
  useToast,
} from "@/app/components/ui";

export default function RegisterPage() {
  const router = useRouter();
  const { registerCustomer } = useAuth();
  const { showToast } = useToast();

  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreed, setAgreed] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const nextErrors: Record<string, string> = {};

    if (!firstName.trim()) nextErrors.firstName = "First name is required.";
    if (!lastName.trim()) nextErrors.lastName = "Last name is required.";

    if (!email.trim()) {
      nextErrors.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (!phone.trim()) {
      nextErrors.phone = "Phone number is required.";
    } else if (phone.replace(/\D/g, "").length < 7) {
      nextErrors.phone = "Enter a valid phone number.";
    }

    if (!password) {
      nextErrors.password = "Password is required.";
    } else if (password.length < 8) {
      nextErrors.password = "Password must be at least 8 characters.";
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = "Please confirm your password.";
    } else if (confirmPassword !== password) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    if (!agreed) {
      nextErrors.agreed =
        "You must agree to the Terms & Conditions and Privacy Policy.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const result = registerCustomer({
      firstName,
      middleName,
      lastName,
      email,
      phone,
      password,
    });

    if (!result.ok) {
      setFormError(result.error ?? "Unable to register account.");
      return;
    }

    showToast({
      type: "success",
      title: "Customer account created",
      message: result.info ?? "Proceed to verify your email address.",
    });
    router.push(result.redirectTo ?? "/verify-email");
  }

  return (
    <AuthPageShell
      badge="Customer Registration"
      title="Create your AcciSure Vehicle Owner account."
      subtitle="Register once to manage motor policies, submit accident claims in minutes, and monitor certified repair progress."
      highlights={[
        "Every registration requires a unique, verified email address",
        "Public registration creates a Vehicle Owner account only",
        "Staff and Partner Garage accounts are provisioned by System Administrators",
      ]}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-navy">
            Customer Registration
          </h2>
          <p className="mt-0.5 text-xs text-navy/65">
            Complete your personal contact details to activate coverage access.
          </p>
        </div>

        {/* Role Governance Indicator (ACC-AUTH-FR-008) */}
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/8 px-3 py-1 text-xs font-semibold text-primary">
          <ShieldCheck className="h-3.5 w-3.5" />
          Role: Vehicle Owner
        </span>
      </div>

      {formError && (
        <div className="mt-5">
          <AlertBanner
            type="error"
            title="Registration Error"
            message={formError}
            onDismiss={() => setFormError(null)}
          />
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <TextInput
            label="First Name"
            required
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="Maya"
            leftIcon={<User className="h-4 w-4" />}
            error={errors.firstName}
          />
          <TextInput
            label="Middle Name"
            value={middleName}
            onChange={(e) => setMiddleName(e.target.value)}
            placeholder="Optional"
          />
          <TextInput
            label="Last Name"
            required
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="Lin"
            error={errors.lastName}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput
            label="Email Address"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="maya.lin@example.com"
            leftIcon={<Mail className="h-4 w-4" />}
            error={errors.email}
          />
          <TextInput
            label="Phone Number"
            type="tel"
            required
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+1 (555) 201-4401"
            leftIcon={<Phone className="h-4 w-4" />}
            error={errors.phone}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <PasswordInput
            label="Password"
            required
            showStrength
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 8 characters"
            error={errors.password}
          />
          <PasswordInput
            label="Confirm Password"
            required
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter password"
            error={errors.confirmPassword}
          />
        </div>

        <div className="rounded-xl border border-navy/10 bg-page px-3.5 py-2.5 text-[11px] text-navy/70">
          Public sign-up is restricted to <strong>Vehicle Owner</strong>{" "}
          accounts. Insurance Staff and Garage Managers are invited directly by
          authorized System Administrators.
        </div>

        <CheckboxField
          checked={agreed}
          onChange={setAgreed}
          error={errors.agreed}
          label={
            <span>
              I agree to the AcciSure{" "}
              <Link
                href="/terms"
                className="font-semibold text-primary hover:underline"
              >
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
          Create Vehicle Owner Account
        </Button>
      </form>

      <div className="mt-6 border-t border-navy/10 pt-5 text-center text-xs text-navy/70">
        Already registered?{" "}
        <Link
          href="/login"
          className="font-semibold text-primary hover:underline"
        >
          Sign In instead
        </Link>
      </div>
    </AuthPageShell>
  );
}
