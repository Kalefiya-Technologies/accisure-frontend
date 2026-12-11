"use client";

import { Suspense } from "react";
import Link from "next/link";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import { PlatformLoginHero } from "@/app/components/auth/PlatformLoginHero";
import { LoadingSpinner } from "@/app/components/ui";
import { LoginForm } from "@/app/login/page";

export default function PlatformLoginPage() {
  return (
    <AuthPageShell
      maxWidth="md"
      hero={<PlatformLoginHero />}
      headerLabel="Platform login"
      showBrandMark={false}
    >
      <Suspense fallback={<LoadingSpinner label="Loading..." />}>
        <LoginForm entry="platform" />
      </Suspense>
      <p className="mt-5 border-t border-navy/10 pt-4 text-center text-xs text-navy/60">
        Looking for an insurance company workspace?{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Company login
        </Link>
      </p>
    </AuthPageShell>
  );
}
