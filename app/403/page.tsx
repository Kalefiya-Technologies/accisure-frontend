"use client";

import Link from "next/link";
import { ArrowLeft, LayoutDashboard, ShieldX } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { PublicLayout } from "@/app/components/layout/PublicLayout";

export default function AccessDeniedPage() {
  const { currentUser, isHydrated } = useAuth();

  return (
    <PublicLayout>
      <section className="mx-auto flex max-w-2xl flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
        <span className="inline-flex h-16 w-16 items-center justify-center rounded-3xl bg-error/12 text-error">
          <ShieldX className="h-8 w-8" />
        </span>

        <span className="mt-5 rounded-full border border-error/30 bg-error/10 px-3 py-1 font-mono text-xs font-semibold text-error">
          HTTP 403 &middot; ACCESS DENIED
        </span>

        <h1 className="mt-4 text-3xl font-bold tracking-tight text-navy sm:text-4xl">
          You do not have permission to view this area.
        </h1>

        <p className="mt-3 max-w-lg text-sm leading-relaxed text-navy/70">
          AcciSure enforces strict role-based authorization across Vehicle
          Owners, Insurance Staff, Garage Managers, and System Administrators.
          {isHydrated && currentUser && (
            <>
              {" "}
              Your current session role is{" "}
              <strong className="text-navy">{currentUser.role}</strong>.
            </>
          )}
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {isHydrated && currentUser ? (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-card shadow-xs transition hover:bg-primary/90"
            >
              <LayoutDashboard className="h-4 w-4" />
              Return to Dashboard
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-card shadow-xs transition hover:bg-primary/90"
            >
              Sign In
            </Link>
          )}
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-navy/15 bg-card px-5 py-3 text-sm font-semibold text-navy transition hover:bg-page"
          >
            <ArrowLeft className="h-4 w-4" />
            Public Home
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
