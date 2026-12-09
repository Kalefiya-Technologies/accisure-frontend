import { describe, expect, it } from "vitest";
import { recordVisibleToStaff, staffInsurerId } from "./insurer-scope";

describe("insurer workspace separation", () => {
  it("keeps each insurer workspace on its own records", () => {
    const harbor = {
      accountId: "officer",
      insurerId: "insurer-demo-001",
      roles: ["Insurance Officer"],
    };
    expect(recordVisibleToStaff(harbor, "insurer-demo-001")).toBe(true);
    expect(recordVisibleToStaff(harbor, "insurer-demo-002")).toBe(false);
  });

  it("does not let a workspace see every insurer when no workspace is assigned", () => {
    const unassigned = {
      accountId: "officer",
      roles: ["Insurance Officer"],
    };
    expect(staffInsurerId(unassigned)).not.toBeUndefined();
    expect(recordVisibleToStaff(unassigned, "insurer-demo-001")).toBe(false);
    expect(recordVisibleToStaff(unassigned, "insurer-demo-002")).toBe(false);
  });

  it("does not give the platform a tenant that can read insurer records", () => {
    const platform = {
      accountId: "USR-1004",
      insurerId: "ALL_INSURERS",
      roles: ["Platform Administrator"],
    };
    expect(recordVisibleToStaff(platform, "insurer-demo-001")).toBe(false);
    expect(recordVisibleToStaff(platform, "insurer-demo-002")).toBe(false);
  });
});
