import { describe, expect, test, beforeEach, afterEach, vi } from "vitest";
import {
  PLATFORM_WORKSPACE_STORAGE_KEY,
  replacePlatformWorkspaces,
  syncWorkspacesFromApprovedApplications,
  upsertApprovedCompanyWorkspace,
  readPlatformWorkspaces,
  platformWorkspacesEqual,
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

describe("platform workspace snapshot identity", () => {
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

  test("returns the same snapshot until local storage actually changes", () => {
    const emptyFirst = readPlatformWorkspaces();
    const emptySecond = readPlatformWorkspaces();
    expect(emptyFirst).toBe(emptySecond);

    replacePlatformWorkspaces([
      {
        id: "insurer-demo-co",
        name: "Demo Co",
        status: "Active",
        health: "Active",
        subscriptionStatus: "Current",
        administratorStatus: "Active",
        administratorName: "Ada Admin",
        branches: ["Head office"],
        branchCount: 1,
        employeeCount: 0,
        plan: "Professional",
        renewalDate: "2027-03-01",
        billingHistory: [],
        createdAt: "2026-12-11T10:00:00.000Z",
        updatedAt: "2026-12-11T10:00:00.000Z",
        compliance: {
          licenseVerification: "Verified",
          documentReview: "Verified",
          regulatoryStatus: "Verified",
        },
      },
    ]);

    const afterWrite = readPlatformWorkspaces();
    expect(afterWrite).not.toBe(emptyFirst);
    expect(afterWrite).toBe(readPlatformWorkspaces());
    expect(afterWrite).toHaveLength(1);
    expect(afterWrite[0]?.id).toBe("insurer-demo-co");
  });

  test("keeps incomplete Nest-mapped records identical across cache misses", () => {
    const incomplete = [
      {
        id: "insurer-nest-co",
        name: "Nest Co",
        status: "Active" as const,
        health: "Invitation Pending" as const,
        subscriptionStatus: "Current" as const,
        administratorStatus: "Invitation Pending" as const,
        administratorName: "Nest Admin",
        branches: ["Head office"],
        branchCount: 1,
        employeeCount: 0,
        plan: "Professional" as const,
        renewalDate: "",
        billingHistory: undefined as unknown as [],
        createdAt: undefined as unknown as string,
        updatedAt: undefined as unknown as string,
        compliance: {
          licenseVerification: "Verified" as const,
          documentReview: "In Review" as const,
          regulatoryStatus: "Not Started" as const,
        },
      },
    ];
    replacePlatformWorkspaces(incomplete);
    const first = readPlatformWorkspaces();
    const raw = window.localStorage.getItem(PLATFORM_WORKSPACE_STORAGE_KEY);
    window.localStorage.setItem(PLATFORM_WORKSPACE_STORAGE_KEY, "[]");
    readPlatformWorkspaces();
    window.localStorage.setItem(PLATFORM_WORKSPACE_STORAGE_KEY, raw ?? "[]");
    const second = readPlatformWorkspaces();

    expect(first[0]?.id).toBe("insurer-nest-co");
    expect(second[0]?.createdAt).toBe(first[0]?.createdAt);
    expect(second[0]?.updatedAt).toBe(first[0]?.updatedAt);
    expect(second[0]?.billingHistory[0]?.at).toBe(first[0]?.billingHistory[0]?.at);
    expect(readPlatformWorkspaces()).toBe(second);
  });

  test("does not notify subscribers when replacing with the same workspace payload", () => {
    const dispatch = vi.fn(() => true);
    window.dispatchEvent = dispatch;
    const rows = [
      {
        id: "insurer-demo-co",
        name: "Demo Co",
        status: "Active" as const,
        health: "Active" as const,
        subscriptionStatus: "Current" as const,
        administratorStatus: "Active" as const,
        administratorName: "Ada Admin",
        branches: ["Head office"],
        branchCount: 1,
        employeeCount: 0,
        plan: "Professional" as const,
        renewalDate: "2027-03-01",
        billingHistory: [],
        createdAt: "2026-12-11T10:00:00.000Z",
        updatedAt: "2026-12-11T10:00:00.000Z",
        compliance: {
          licenseVerification: "Verified" as const,
          documentReview: "Verified" as const,
          regulatoryStatus: "Verified" as const,
        },
      },
    ];

    replacePlatformWorkspaces(rows);
    const afterFirst = readPlatformWorkspaces();
    replacePlatformWorkspaces(rows);
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(readPlatformWorkspaces()).toBe(afterFirst);
  });

  test("treats Nest-mapped rows as unchanged after storage normalizes them", () => {
    const nestMapped = [
      {
        id: "insurer-nest-co",
        name: "Nest Co",
        status: "Active" as const,
        health: "Invitation Pending" as const,
        subscriptionStatus: "Current" as const,
        administratorStatus: "Invitation Pending" as const,
        administratorName: "Nest Admin",
        branches: ["Head office"],
        branchCount: 1,
        employeeCount: 0,
        plan: "Professional" as const,
        renewalDate: "",
        billingHistory: [] as [],
        createdAt: "2026-12-11T10:00:00.000Z",
        updatedAt: "2026-12-11T10:00:00.000Z",
        compliance: {
          licenseVerification: "Verified" as const,
          documentReview: "In Review" as const,
          regulatoryStatus: "Not Started" as const,
        },
      },
    ];
    replacePlatformWorkspaces(nestMapped);
    expect(platformWorkspacesEqual(readPlatformWorkspaces(), nestMapped)).toBe(true);
  });
});
