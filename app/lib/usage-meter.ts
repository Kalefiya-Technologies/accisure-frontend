export type UsageWarning = "ok" | "approaching" | "reached" | "unlimited";

export type UsageMeter = {
  used: number;
  limit: number | null;
  remaining: number | null;
  percent: number | null;
  warning: UsageWarning;
  overage: boolean;
};

export function usageMeter(
  used: number,
  limit: number | null | undefined
): UsageMeter {
  if (limit == null) {
    return {
      used,
      limit: null,
      remaining: null,
      percent: null,
      warning: "unlimited",
      overage: false,
    };
  }
  const remaining = Math.max(0, limit - used);
  const percent =
    limit === 0 ? (used > 0 ? 100 : 0) : Math.min(100, Math.round((used / limit) * 100));
  const overage = used > limit;
  const warning: UsageWarning =
    used >= limit ? "reached" : used / limit >= 0.8 ? "approaching" : "ok";
  return { used, limit, remaining, percent, overage, warning };
}

export type UsageCounts = {
  users: number;
  customers: number;
  vehicles: number;
  policies: number;
  claimsThisMonth: number;
};

export type UsageLimits = {
  maxUsers?: number | null;
  maxCustomers?: number | null;
  maxVehicles?: number | null;
  maxPolicies?: number | null;
  maxClaimsPerMonth?: number | null;
};

export type UsageMeters = {
  users: UsageMeter;
  customers: UsageMeter;
  vehicles: UsageMeter;
  policies: UsageMeter;
  claims: UsageMeter;
  branches?: UsageMeter;
};

const EMPTY_COUNTS: UsageCounts = {
  users: 0,
  customers: 0,
  vehicles: 0,
  policies: 0,
  claimsThisMonth: 0,
};

export function metersFromUsage(usage: {
  meters?: Partial<UsageMeters> | null;
  counts?: Partial<UsageCounts> | null;
  limits?: UsageLimits | null;
} = {}): UsageMeters {
  const supplied = usage.meters;
  if (
    supplied?.users &&
    supplied.customers &&
    supplied.vehicles &&
    supplied.policies &&
    supplied.claims
  ) {
    return {
      users: supplied.users,
      customers: supplied.customers,
      vehicles: supplied.vehicles,
      policies: supplied.policies,
      claims: supplied.claims,
    };
  }
  const counts = { ...EMPTY_COUNTS, ...usage.counts };
  const limits = usage.limits ?? {};
  return {
    users: usageMeter(counts.users, limits.maxUsers ?? null),
    customers: usageMeter(counts.customers, limits.maxCustomers ?? null),
    vehicles: usageMeter(counts.vehicles, limits.maxVehicles ?? null),
    policies: usageMeter(counts.policies, limits.maxPolicies ?? null),
    claims: usageMeter(counts.claimsThisMonth, limits.maxClaimsPerMonth ?? null),
  };
}

export function meterCopy(meter: UsageMeter): string {
  if (meter.warning === "unlimited") return `${meter.used} used · unlimited`;
  if (meter.warning === "reached") {
    return meter.overage
      ? `${meter.used} / ${meter.limit} · over limit`
      : `${meter.used} / ${meter.limit} · at limit`;
  }
  if (meter.warning === "approaching") {
    return `${meter.used} / ${meter.limit} · ${meter.percent}% used`;
  }
  return `${meter.used} / ${meter.limit} · ${meter.remaining} remaining`;
}
