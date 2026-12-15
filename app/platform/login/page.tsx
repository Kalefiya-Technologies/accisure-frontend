"use client";

import { Suspense } from "react";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import { PlatformLoginHero } from "@/app/components/auth/PlatformLoginHero";
import { LoadingSpinner } from "@/app/components/ui";
import { LoginForm } from "@/app/login/page";

export default function PlatformLoginPage() {
  return (
    <AuthPageShell
      maxWidth="md"
      hero={<PlatformLoginHero />}
      showBrandMark={false}
    >
      <Suspense fallback={<LoadingSpinner label="Loading..." />}>
        <LoginForm entry="platform" />
      </Suspense>
    </AuthPageShell>
  );
}
