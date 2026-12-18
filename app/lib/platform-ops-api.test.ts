import { beforeEach, describe, expect, it, vi } from "vitest";

const nest = vi.hoisted(() => ({
  nestFetch: vi.fn(),
}));

vi.mock("@/app/lib/nest-fetch", () => nest);

import {
  nestComplianceState,
  nestPlatformAnalytics,
  nestPlatformIntegrations,
  nestSetIssueStatus,
  nestUpdateSecuritySettings,
  nestUpsertIssue,
} from "./platform-ops-api";

beforeEach(() => {
  nest.nestFetch.mockReset();
});

describe("platform-ops-api", () => {
  it("loads analytics and live integrations", async () => {
    nest.nestFetch.mockResolvedValueOnce({ openSupportTickets: 2 });
    await expect(nestPlatformAnalytics()).resolves.toMatchObject({ openSupportTickets: 2 });
    expect(nest.nestFetch.mock.calls[0]?.[0]).toBe("/api/v1/platform/analytics");

    nest.nestFetch.mockResolvedValueOnce([{ id: "sms", status: "Not configured" }]);
    await expect(nestPlatformIntegrations()).resolves.toEqual([
      expect.objectContaining({ id: "sms" }),
    ]);
  });

  it("saves security settings and maps compliance enums", async () => {
    nest.nestFetch.mockResolvedValueOnce({
      security: { minPasswordLength: 12 },
      communication: { smsAlertsEnabled: false },
    });
    await nestUpdateSecuritySettings({ minPasswordLength: 12 });
    expect(nest.nestFetch.mock.calls[0]?.[0]).toBe("/api/v1/platform/settings/security");

    nest.nestFetch
      .mockResolvedValueOnce([
        {
          id: "i1",
          companyId: "c1",
          companyName: "Ethio Safe",
          title: "Stamp missing",
          severity: "HIGH",
          status: "OPEN",
          dueAt: "2026-12-31T00:00:00.000Z",
          owner: "Ops",
          summary: "Licence scan is incomplete.",
          openedAt: "2026-12-18T00:00:00.000Z",
        },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    await expect(nestComplianceState()).resolves.toMatchObject({
      issues: [expect.objectContaining({ severity: "High", status: "Open" })],
    });

    nest.nestFetch.mockResolvedValueOnce({
      id: "i1",
      companyId: "c1",
      companyName: "Ethio Safe",
      title: "Stamp missing",
      severity: "HIGH",
      status: "OPEN",
      dueAt: "2026-12-31T00:00:00.000Z",
      owner: "Ops",
      summary: "Licence scan is incomplete.",
      openedAt: "2026-12-18T00:00:00.000Z",
    });
    await nestUpsertIssue({
      companyId: "c1",
      title: "Stamp missing",
      severity: "High",
      dueAt: "2026-12-31T00:00:00.000Z",
      owner: "Ops",
      summary: "Licence scan is incomplete.",
    });
    expect(JSON.parse(String(nest.nestFetch.mock.calls[4]?.[1]?.body))).toMatchObject({
      severity: "HIGH",
    });

    nest.nestFetch.mockResolvedValueOnce({
      id: "i1",
      companyId: "c1",
      companyName: "Ethio Safe",
      title: "Stamp missing",
      severity: "HIGH",
      status: "IN_PROGRESS",
      dueAt: "2026-12-31T00:00:00.000Z",
      owner: "Ops",
      summary: "Licence scan is incomplete.",
      openedAt: "2026-12-18T00:00:00.000Z",
    });
    await expect(nestSetIssueStatus("i1", "In Progress")).resolves.toMatchObject({
      status: "In Progress",
    });
  });
});
