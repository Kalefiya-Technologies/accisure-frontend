import { describe, expect, test, beforeEach, afterEach, vi } from "vitest";
import {
  PLATFORM_WORKSPACE_STORAGE_KEY,
  syncWorkspacesFromApprovedApplications,
  upsertApprovedCompanyWorkspace,
  readPlatformWorkspaces,
} from "./platform-workspace";

describe("approved company workspace propagation", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
      },
      dispatchEvent: () => true,
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    window.localStorage.removeItem(PLATFORM_WORKSPACE_STORAGE_KEY);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("creates company, pending subscription, and compliance profile once", () => {
    const first = upsertApprovedCompanyWorkspace({
      id: "insurer-demo-co",
      name: "Demo Co",
      applicationId: "APP-ETH-2026-001",
      administratorName: "Ada Admin",
      nowIso: "2026-12-11T10:00:00.000Z",
      licenseVerification: "Verified",
    });
    expect(first.subscriptionStatus).toBe("Pending");
    expect(first.compliance.licenseVerification).toBe("Verified");
    expect(first.compliance.documentReview).toBe("In Review");
    expect(first.applicationId).toBe("APP-ETH-2026-001");

    upsertApprovedCompanyWorkspace({
      id: "insurer-demo-co",
      name: "Demo Co Updated",
      applicationId: "APP-ETH-2026-001",
      administratorName: "Ada Admin",
      nowIso: "2026-12-11T11:00:00.000Z",
    });

    const all = readPlatformWorkspaces();
    expect(all).toHaveLength(1);
    expect(all[0].name).toBe("Demo Co Updated");
  });

  test("syncs approved applications into workspaces without duplicates", () => {
    syncWorkspacesFromApprovedApplications([
      {
        id: "APP-1",
        status: "Approved",
        companyName: "Nyala",
        contactPersonName: "Netsanet",
        approvedInsurerId: "insurer-nyala",
      },
      {
        id: "APP-1",
        status: "Approved",
        companyName: "Nyala",
        contactPersonName: "Netsanet",
        approvedInsurerId: "insurer-nyala",
      },
      {
        id: "APP-2",
        status: "Submitted",
        companyName: "Pending Co",
        contactPersonName: "Pat",
      },
    ]);
    const all = readPlatformWorkspaces();
    expect(all).toHaveLength(1);
    expect(all[0].id).toBe("insurer-nyala");
  });
});
