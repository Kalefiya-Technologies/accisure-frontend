"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import {
  AlertBanner,
  Button,
  PasswordInput,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { registerCustomerPortal } from "@/app/lib/portal-api";

export default function CustomerPortalRegisterPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      await registerCustomerPortal({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: normalizedEmail,
        phone: phone.trim(),
        password,
      });
      showToast({
        type: "success",
        title: "Verification codes sent",
        message: "Confirm both your email and phone codes to activate your portal account.",
      });
      router.push(`/portal/verify?email=${encodeURIComponent(normalizedEmail)}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not register account.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthPageShell maxWidth="sm" backHref="/portal/login" backLabel="Back to Sign In">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Vehicle Owner Portal
          </p>
          <h1 className="font-display text-2xl text-navy">Register Customer Account</h1>
          <p className="text-sm text-navy/65">
            Both email and phone OTP verification are required before activation.
          </p>
        </div>

        {error ? <AlertBanner type="error" message={error} /> : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <TextInput
            label="First name"
            required
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
          />
          <TextInput
            label="Last name"
            required
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
          />
        </div>
        <TextInput
          label="Email"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <TextInput
          label="Phone (+251...)"
          required
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
        />
        <PasswordInput
          label="Password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />

        <Button type="submit" variant="primary" className="w-full" loading={submitting}>
          Register & Send Verification Codes
        </Button>

        <p className="text-center text-xs text-navy/65">
          Already registered?{" "}
          <Link href="/portal/login" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthPageShell>
  );
}
