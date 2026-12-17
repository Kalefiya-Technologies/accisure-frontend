"use client";

import Link from "next/link";
import { ArrowLeft, LayoutDashboard, ShieldX } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { homePathForRoles } from "@/app/lib/auth-core";
import { PublicLayout } from "@/app/components/layout/PublicLayout";

export default function AccessDeniedPage() {
  const { currentUser, isHydrated } = useAuth();

  return (
    <PublicLayout>
      <section className="mx-auto flex max-w-2xl flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
        <span className="inline-flex h-16 w-16 items-center justify-center rounded-xl bg-error/10 text-error">
          <ShieldX className="h-8 w-8" />
        </span>

        <span className="mt-5 rounded-md border border-error/25 bg-error/8 px-2.5 py-1 font-mono text-xs font-medium text-error">
          Error 403 &middot; Access denied
        </span>

        <h1 className="mt-4 font-display text-4xl tracking-tight text-navy sm:text-5xl">
          You don&apos;t have access to this page
        </h1>

        <p className="mt-3 max-w-lg text-sm leading-relaxed text-navy/70">
          Pages in AcciSure depend on your role: vehicle owner, insurer staff,
          or platform administrator.
          {isHydrated && currentUser && (
            <>
              {" "}
              Your current session role is{" "}
              <strong className="text-navy">
                {currentUser.roles?.length ? currentUser.roles.join(" · ") : currentUser.role}
              </strong>
              .
            </>
          )}
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {isHydrated && currentUser ? (
            <Link
              href={homePathForRoles(currentUser.roles)}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-card shadow-xs transition hover:bg-primary/90"
            >
              <LayoutDashboard className="h-4 w-4" />
              {homePathForRoles(currentUser.roles) === "/platform"
                ? "Back to system control"
                : homePathForRoles(currentUser.roles) === "/insurer-application"
                  ? "Back to application"
                  : "Back to your workspace"}
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-card shadow-xs transition hover:bg-primary/90"
            >
              Sign in
            </Link>
          )}
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-navy/15 bg-card px-5 py-3 text-sm font-semibold text-navy transition hover:bg-page"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to home
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
