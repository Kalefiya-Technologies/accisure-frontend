import type { PublicBillingPlan } from "@/app/lib/public-api";

export type CompanyOnboardingChoice = "trial" | "selected_plan";

export type PlanOptionItem = {
  code: string;
  name: string;
  monthlyPriceEtb: number;
  yearlyPriceEtb: number;
  trialEligible: boolean;
  trialDays: number;
};

export const DEFAULT_PLAN_OPTIONS: PlanOptionItem[] = [
  {
    code: "starter",
    name: "Starter / Essential",
    monthlyPriceEtb: 0,
    yearlyPriceEtb: 0,
    trialEligible: true,
    trialDays: 14,
  },
  {
    code: "business",
    name: "Professional",
    monthlyPriceEtb: 0,
    yearlyPriceEtb: 0,
    trialEligible: true,
    trialDays: 14,
  },
  {
    code: "enterprise",
    name: "Enterprise",
    monthlyPriceEtb: 0,
    yearlyPriceEtb: 0,
    trialEligible: true,
    trialDays: 14,
  },
  {
    code: "custom",
    name: "Custom proposal",
    monthlyPriceEtb: 0,
    yearlyPriceEtb: 0,
    trialEligible: false,
    trialDays: 0,
  },
];

export function mapPlanQueryToCode(raw: string | null | undefined): string {
  const plan = raw?.trim().toLowerCase() ?? "";
  if (!plan) return "starter";
  if (plan === "essential" || plan === "starter") return "starter";
  if (plan === "professional" || plan === "business") return "business";
  if (plan === "enterprise") return "enterprise";
  if (plan === "custom") return "custom";
  return plan;
}

export function mapModeQueryToChoice(
  raw: string | null | undefined,
  planCode?: string
): CompanyOnboardingChoice {
  const mode = raw?.trim().toLowerCase() ?? "";
  if (mode === "trial" || mode === "free_trial" || mode === "free-trial") {
    return "trial";
  }
  if (
    mode === "plan" ||
    mode === "selected_plan" ||
    mode === "selected-plan" ||
    mode === "paid"
  ) {
    return "selected_plan";
  }
  if (planCode && mapPlanQueryToCode(planCode) === "custom") {
    return "selected_plan";
  }
  return "trial";
}

export function toPlanOptionItems(
  plans: PublicBillingPlan[] | null | undefined
): PlanOptionItem[] {
  if (!plans || plans.length === 0) return DEFAULT_PLAN_OPTIONS;
  return plans.map((plan) => ({
    code: plan.code.trim().toLowerCase(),
    name: plan.name,
    monthlyPriceEtb: plan.monthlyPriceEtb ?? 0,
    yearlyPriceEtb: plan.yearlyPriceEtb ?? 0,
    trialEligible: plan.trialEligible !== false && (plan.trialDays ?? 0) > 0,
    trialDays: plan.trialDays ?? 0,
  }));
}

export function findPlanOption(
  plans: PlanOptionItem[],
  code: string
): PlanOptionItem | undefined {
  const normalized = mapPlanQueryToCode(code);
  return plans.find((plan) => mapPlanQueryToCode(plan.code) === normalized);
}

export function firstTrialEligiblePlanCode(plans: PlanOptionItem[]): string {
  return plans.find((plan) => plan.trialEligible)?.code ?? "starter";
}

export function formatPlanOptionLabel(plan: PlanOptionItem): string {
  if (plan.code === "custom") return `${plan.name} (Negotiated)`;
  if (plan.monthlyPriceEtb > 0) {
    return `${plan.name} — ${plan.monthlyPriceEtb.toLocaleString("en-US")} ETB/mo`;
  }
  return plan.name;
}

export function buildOnboardingRequirementNote(input: {
  choice: CompanyOnboardingChoice;
  planCode: string;
  plans?: PlanOptionItem[];
  extraNote?: string;
}): string {
  const catalog =
    input.plans && input.plans.length > 0 ? input.plans : DEFAULT_PLAN_OPTIONS;
  const resolvedCode = mapPlanQueryToCode(input.planCode);
  const selected = findPlanOption(catalog, resolvedCode);
  const planLabel = selected?.name ?? resolvedCode;

  const prefix =
    input.choice === "trial"
      ? selected?.trialEligible && selected.trialDays > 0
        ? `Onboarding choice: Start Free Trial (${planLabel}, ${selected.trialDays}-day trial)`
        : `Onboarding choice: Start Free Trial (${planLabel})`
      : `Onboarding choice: Continue with Selected Plan (${planLabel})`;

  const extra = input.extraNote?.trim();
  return extra ? `${prefix}\n${extra}` : prefix;
}
