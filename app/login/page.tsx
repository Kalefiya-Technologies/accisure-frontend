"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, Mail, UserPlus } from "lucide-react";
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

const DEMO_ACCOUNTS = [
  { label: "Vehicle Owner", email: "owner@accisure.com", tone: "bg-primary/10 text-primary" },
  { label: "Insurance Staff", email: "staff@accisure.com", tone: "bg-accent/15 text-navy" },
  { label: "Garage Manager", email: "garage@accisure.com", tone: "bg-success/12 text-success" },
  { label: "System Admin", email: "admin@accisure.com", tone: "bg-navy/10 text-navy" },
  { label: "Pending User", email: "pending@accisure.com", tone: "bg-warning/20 text-navy" },
  { label: "Suspended User", email: "suspended@accisure.com", tone: "bg-error/12 text-error" },
] as const;

export default function LoginPage() {
  const router = useRouter();
  const { login, rememberedEmail } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState(rememberedEmail ?? "");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(Boolean(rememberedEmail));
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const nextFieldErrors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      nextFieldErrors.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextFieldErrors.email = "Please enter a valid email address.";
    }

    if (!password) {
      nextFieldErrors.password = "Password is required.";
    }

    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0) return;

    const result = login(trimmedEmail, password, rememberMe);
    if (!result.ok) {
      setFormError(result.error ?? "Unable to sign in.");
      if (result.redirectTo) {
        router.push(result.redirectTo);
      }
      return;
    }

    showToast({
      type: "success",
      title: "Signed in to AcciSure",
      message: "Welcome back to your assurance workspace.",
    });
    router.push(result.redirectTo ?? "/dashboard");
  }

  function fillDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword("Password123!");
    setFormError(null);
    setFieldErrors({});
  }

  return (
    <AuthPageShell
      badge="Module 2 &middot; Secure Sign In"
      title="Welcome back to AcciSure Assurance."
      subtitle="Sign in with your verified account to file claims, review AI damage assessments, manage garage repairs, or administer system users."
    >
      <div className="space-y-1">
        <h2 className="text-2xl font-bold tracking-tight text-navy">
          Sign in to your account
        </h2>
        <p className="text-xs text-navy/65">
          Enter your registered email address and password below.
        </p>
      </div>

      {formError && (
        <div className="mt-5">
          <AlertBanner
            type="error"
            title="Authentication Notice"
            message={formError}
            onDismiss={() => setFormError(null)}
          />
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <TextInput
          label="Email Address"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@accisure.com"
          leftIcon={<Mail className="h-4 w-4" />}
          error={fieldErrors.email}
        />

        <PasswordInput
          label="Password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter your password"
          error={fieldErrors.password}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <CheckboxField
            checked={rememberMe}
            onChange={setRememberMe}
            label="Remember me on this device"
          />
          <Link
            href="/forgot-password"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Forgot Password?
          </Link>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          rightIcon={<ArrowRight className="h-4 w-4" />}
        >
          Sign In
        </Button>
      </form>

      {/* Secondary Action: Create Account */}
      <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-navy/10 pt-5 text-xs sm:flex-row">
        <span className="text-navy/65">New vehicle owner on AcciSure?</span>
        <Link
          href="/register"
          className="inline-flex items-center gap-1.5 rounded-xl border border-navy/15 bg-page px-4 py-2 font-semibold text-navy transition hover:border-primary/40 hover:text-primary"
        >
          <UserPlus className="h-3.5 w-3.5 text-primary" />
          Create Account
        </Link>
      </div>

      {/* Interactive Role Testing Helper */}
      <div className="mt-6 rounded-2xl border border-navy/10 bg-page p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-navy">
            Quick Demo Accounts (Password:{" "}
            <code className="rounded bg-card px-1.5 py-0.5 font-mono text-primary">
              Password123!
            </code>
            )
          </p>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {DEMO_ACCOUNTS.map((acct) => (
            <button
              key={acct.email}
              type="button"
              onClick={() => fillDemo(acct.email)}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition hover:opacity-85 ${acct.tone}`}
            >
              {acct.label}
            </button>
          ))}
        </div>
      </div>
    </AuthPageShell>
  );
}
