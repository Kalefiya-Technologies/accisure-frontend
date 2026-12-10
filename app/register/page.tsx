"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Mail, Phone, User } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { normalizeEthiopianPhone } from "@/app/lib/auth-core";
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

    const normalizedPhone = normalizeEthiopianPhone(phone);
    if (!phone.trim()) {
      nextErrors.phone = "Phone number is required.";
    } else if (!normalizedPhone) {
      nextErrors.phone =
        "Enter a valid Ethiopian phone number in +251 format (e.g. +251911000000 or 0911000000).";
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
      phone: normalizedPhone ?? phone,
      password,
    });

    if (!result.ok) {
      setFormError(result.error ?? "Unable to register account.");
      return;
    }

    showToast({
      type: "success",
      title: "Account created",
      message: result.info ?? "Verify your OTP to activate access.",
    });
    router.push(result.redirectTo ?? "/verify-otp");
  }

  return (
    <AuthPageShell maxWidth="md">
      <div className="space-y-1">
        <h1 className="font-display text-3xl tracking-tight text-navy">
          Create your account
        </h1>
        <p className="text-sm text-navy/65">
          Register as a vehicle owner to manage policies, file claims, and
          follow repairs.
        </p>
      </div>

      {formError && (
        <div className="mt-5">
          <AlertBanner
            type="error"
            title="Unable to create account"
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
            placeholder="First name"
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
            placeholder="Last name"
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
            placeholder="you@example.com"
            leftIcon={<Mail className="h-4 w-4" />}
            error={errors.email}
          />
          <TextInput
            label="Phone Number (+251)"
            type="tel"
            required
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            onBlur={() => {
              const normalized = normalizeEthiopianPhone(phone);
              if (normalized) setPhone(normalized);
            }}
            placeholder="+251911000000"
            helperText={
              normalizeEthiopianPhone(phone)
                ? `Normalized: ${normalizeEthiopianPhone(phone)}`
                : "Ethiopian numbers (09XXXXXXXX / 07XXXXXXXX) normalize to +251."
            }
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
          Create Account
        </Button>
      </form>

      <div className="mt-6 space-y-2 border-t border-navy/10 pt-5 text-center text-xs text-navy/70">
        <p>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Sign In
          </Link>
        </p>
        <p>
          Representing an insurance company?{" "}
          <Link href="/register/insurer" className="font-semibold text-primary hover:underline">
            Register an insurance company
          </Link>
          {" "}or{" "}
          <Link href="/insurer-apply" className="font-semibold text-primary hover:underline">
            apply for onboarding
          </Link>
          .
        </p>
        <p>
          Have a staff invitation?{" "}
          <Link href="/invite/accept" className="font-semibold text-primary hover:underline">
            Accept an invitation
          </Link>
        </p>
      </div>
    </AuthPageShell>
  );
}
