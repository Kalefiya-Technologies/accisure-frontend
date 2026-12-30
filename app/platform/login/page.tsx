"use client";

import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import { PlatformLoginHero } from "@/app/components/auth/PlatformLoginHero";
import { LoginForm } from "@/app/login/page";

export default function PlatformLoginPage() {
  return (
    <AuthPageShell
      maxWidth="md"
      hero={<PlatformLoginHero />}
      showBrandMark={false}
    >
      <LoginForm entry="platform" />
    </AuthPageShell>
  );
}
