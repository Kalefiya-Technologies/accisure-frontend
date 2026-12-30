"use client";

export type PlanBillingPeriod = "Monthly" | "Yearly";

export interface PlatformSubscriptionPlan {
  id: string;
  code: string;
  name: string;
  description: string;
  monthlyPriceEtb: number;
  yearlyPriceEtb: number;
  companyLimit: number | null;
  maxUsers?: number | null;
  maxCustomers?: number | null;
  maxClaimsPerMonth?: number | null;
  maxBranches?: number | null;
  maxStorageMb?: number | null;
  modules?: string[];
  supportLevel?: string;
  trialEligible?: boolean;
  publicCatalog?: boolean;
  features: string[];
  active: boolean;
  updatedAt: string;
}

const STORAGE_KEY = "accisure.platformSubscriptionPlans.v2";

function writeAll(rows: PlatformSubscriptionPlan[]) {
  if (typeof window === "undefined" || !window.localStorage) return rows;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
  } catch {
    // ignore
  }
  return rows;
}

export function readSubscriptionPlans(): PlatformSubscriptionPlan[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return writeAll([]);
    const parsed = JSON.parse(raw) as PlatformSubscriptionPlan[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function upsertSubscriptionPlan(
  input: Omit<PlatformSubscriptionPlan, "id" | "updatedAt"> & { id?: string }
): PlatformSubscriptionPlan[] {
  const rows = readSubscriptionPlans();
  const code = input.code.trim();
  const name = input.name.trim();
  if (!code || !name) return rows;

  const now = new Date().toISOString();
  const features = input.features.map((feature) => feature.trim()).filter(Boolean);

  if (input.id) {
    return writeAll(
      rows.map((plan) =>
        plan.id === input.id
          ? {
              ...plan,
              code,
              name,
              description: input.description.trim(),
              monthlyPriceEtb: Math.max(0, Number(input.monthlyPriceEtb) || 0),
              yearlyPriceEtb: Math.max(0, Number(input.yearlyPriceEtb) || 0),
              companyLimit: input.companyLimit,
              features,
              active: input.active,
              updatedAt: now,
            }
          : plan
      )
    );
  }

  const id = `PLAN-${Date.now().toString(36).toUpperCase()}`;
  return writeAll([
    {
      id,
      code,
      name,
      description: input.description.trim(),
      monthlyPriceEtb: Math.max(0, Number(input.monthlyPriceEtb) || 0),
      yearlyPriceEtb: Math.max(0, Number(input.yearlyPriceEtb) || 0),
      companyLimit: input.companyLimit,
      features,
      active: input.active,
      updatedAt: now,
    },
    ...rows,
  ]);
}

export function setSubscriptionPlanActive(
  id: string,
  active: boolean
): PlatformSubscriptionPlan[] {
  return writeAll(
    readSubscriptionPlans().map((plan) =>
      plan.id === id
        ? { ...plan, active, updatedAt: new Date().toISOString() }
        : plan
    )
  );
}

export function deleteSubscriptionPlan(id: string): PlatformSubscriptionPlan[] {
  return writeAll(readSubscriptionPlans().filter((plan) => plan.id !== id));
}
