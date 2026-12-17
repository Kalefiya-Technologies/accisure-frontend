import { PublicLayout } from "@/app/components/layout/PublicLayout";
import {
  ClaimTrackingDemo,
  DamageAssessmentDemo,
  HomeContactCta,
  HomeHero,
} from "@/app/components/home";

export default function HomePage() {
  return (
    <PublicLayout>
      <HomeHero />
      <ClaimTrackingDemo />
      <DamageAssessmentDemo />
      <HomeContactCta />
    </PublicLayout>
  );
}
