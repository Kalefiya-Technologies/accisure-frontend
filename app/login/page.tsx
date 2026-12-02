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

  return (
    <AuthPageShell maxWidth="sm">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-navy">
          Sign in to your account
        </h1>
        <p className="text-xs text-navy/65">
          Enter your registered email address and password to continue.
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
          placeholder="you@example.com"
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
            label="Remember me"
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

      <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-navy/10 pt-5 text-xs sm:flex-row">
        <span className="text-navy/65">New to AcciSure?</span>
        <Link
          href="/register"
          className="inline-flex items-center gap-1.5 rounded-xl border border-navy/15 bg-page px-4 py-2 font-semibold text-navy transition hover:border-primary/40 hover:text-primary"
        >
          <UserPlus className="h-3.5 w-3.5 text-primary" />
          Create Account
        </Link>
      </div>
    </AuthPageShell>
  );
}
