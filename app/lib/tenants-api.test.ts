import { describe, expect, it } from "vitest";
import {
  mapNestApplication,
  mapNestInvitation,
  pendingCompanyTrackHref,
  resolveTrackStatusLookup,
} from "./tenants-api";

describe("pendingCompanyTrackHref", () => {
  it("encodes Nest reference and exact email on the Track Status URL", () => {
    expect(
      pendingCompanyTrackHref({
        reference: "APP-ETH-2026-013",
        email: "biliisebulto.1@gmail.com",
      })
    ).toBe(
      "/insurer-apply?tab=status&reference=APP-ETH-2026-013&email=biliisebulto.1%40gmail.com"
    );
  });

  it("keeps tab=status only when pending company storage is empty", () => {
    expect(pendingCompanyTrackHref(null)).toBe("/insurer-apply?tab=status");
    expect(pendingCompanyTrackHref({})).toBe("/insurer-apply?tab=status");
  });
});

describe("resolveTrackStatusLookup", () => {
  it("prefers query params over pending storage", () => {
    expect(
      resolveTrackStatusLookup({
        queryReference: "APP-ETH-2026-001",
        queryEmail: "from-query@example.com",
        pending: {
          reference: "APP-ETH-2026-013",
          email: "biliisebulto.1@gmail.com",
        },
      })
    ).toEqual({
      reference: "APP-ETH-2026-001",
      email: "from-query@example.com",
    });
  });

  it("fills empty query fields from pending company storage", () => {
    expect(
      resolveTrackStatusLookup({
        queryReference: "",
        queryEmail: null,
        pending: {
          reference: "APP-ETH-2026-013",
          email: "biliisebulto.1@gmail.com",
        },
      })
    ).toEqual({
      reference: "APP-ETH-2026-013",
      email: "biliisebulto.1@gmail.com",
    });
  });
});

describe("mapNestInvitation", () => {
  it("keeps Nest invitation identity and emailed lifecycle fields", () => {
    expect(
      mapNestInvitation({
        id: "invite-1",
        email: "hanna@ethiosafe.et",
        recipientName: "Hanna Bekele",
        companyId: "comp-1",
        companyName: "Ethio Safe Insurance",
        applicationReference: "APP-ETH-2026-001",
        role: "COMPANY_ADMIN",
        status: "Pending",
        createdAt: "2026-12-17T10:00:00.000Z",
        expiresAt: "2026-12-19T10:00:00.000Z",
        consumedAt: null,
      })
    ).toEqual({
      id: "invite-1",
      email: "hanna@ethiosafe.et",
      recipientName: "Hanna Bekele",
      companyId: "comp-1",
      companyName: "Ethio Safe Insurance",
      applicationReference: "APP-ETH-2026-001",
      role: "Company Administrator",
      status: "Pending",
      createdAt: "2026-12-17T10:00:00.000Z",
      expiresAt: "2026-12-19T10:00:00.000Z",
      consumedAt: null,
    });
  });
});

describe("mapNestApplication", () => {
  it("keeps the preferred subscription plan from the Nest application", () => {
    const mapped = mapNestApplication({
      reference: "APP-ETH-2026-001",
      companyName: "Ethio Safe Insurance",
      preferredPlanCode: "business",
      expectedEmployees: 12,
      expectedBranches: 2,
      requiredModules: ["crm", "claims", "finance"],
      additionalRequirements: "Need garage module later",
    });
    expect(mapped.application.preferredPlanCode).toBe("business");
    expect(mapped.application.expectedEmployees).toBe(12);
    expect(mapped.application.requiredModules).toEqual(["crm", "claims", "finance"]);
  });

  it("keeps the representative position from the Nest application", () => {
    const mapped = mapNestApplication({
      reference: "APP-ETH-2026-001",
      companyName: "Ethio Safe Insurance",
      contactPersonName: "Hanna Bekele",
      contactPosition: "Compliance Manager",
    });
    expect(mapped.application.contactPersonName).toBe("Hanna Bekele");
    expect(mapped.application.contactPosition).toBe("Compliance Manager");
  });
});
