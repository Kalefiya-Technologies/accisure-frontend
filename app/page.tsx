import { PublicLayout } from "@/app/components/layout/PublicLayout";
import {
  ClaimTrackingDemo,
  DamageAssessmentDemo,
  HomeContactCta,
  HomeHero,
  HomeOrganizations,
  HomePricing,
} from "@/app/components/home";
import type { PublicBillingPlan } from "@/app/lib/public-api";

export const dynamic = "force-dynamic";

async function loadPublicPlans(): Promise<PublicBillingPlan[]> {
  const backend = (process.env.BACKEND_API_URL ?? "").replace(/\/$/, "");
  if (!backend) return [];
  try {
    const response = await fetch(`${backend}/api/v1/public/plans`, {
      cache: "no-store",
    });
    if (!response.ok) return [];
    const data: unknown = await response.json();
    return Array.isArray(data) ? (data as PublicBillingPlan[]) : [];
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const plans = await loadPublicPlans();
  return (
    <PublicLayout>
      <HomeHero />
      <HomeOrganizations />
      <ClaimTrackingDemo />
      <DamageAssessmentDemo />
      <HomePricing initialPlans={plans} />
      <HomeContactCta />
    </PublicLayout>
  );
}
