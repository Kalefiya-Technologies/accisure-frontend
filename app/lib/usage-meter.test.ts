import { describe, expect, it } from "vitest";
import { meterCopy, metersFromUsage, usageMeter } from "./usage-meter";

describe("usageMeter", () => {
  it("warns at 80% and 100% and describes unlimited caps", () => {
    expect(usageMeter(8, 10).warning).toBe("approaching");
    expect(usageMeter(10, 10).warning).toBe("reached");
    expect(meterCopy(usageMeter(10, 10))).toContain("at limit");
    expect(meterCopy(usageMeter(3, null))).toContain("unlimited");
  });

  it("builds meters from counts and limits when the API omits meters", () => {
    const meters = metersFromUsage({
      counts: {
        users: 9,
        customers: 12,
        vehicles: 10,
        policies: 8,
        claimsThisMonth: 3,
      },
      limits: {
        maxUsers: 8,
        maxCustomers: 200,
        maxClaimsPerMonth: 40,
      },
    });
    expect(meters.users.used).toBe(9);
    expect(meters.users.warning).toBe("reached");
    expect(meters.vehicles.warning).toBe("unlimited");
    expect(meters.claims.remaining).toBe(37);
  });

  it("never throws when usage omits meters, counts, and limits", () => {
    const meters = metersFromUsage({});
    expect(meters.users.used).toBe(0);
    expect(meters.users.warning).toBe("unlimited");
    expect(meters.customers.warning).toBe("unlimited");
    expect(meters.vehicles.warning).toBe("unlimited");
    expect(meters.policies.warning).toBe("unlimited");
    expect(meters.claims.warning).toBe("unlimited");
  });
});
