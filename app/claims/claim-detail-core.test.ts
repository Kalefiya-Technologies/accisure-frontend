import { describe, expect, it } from "vitest";
import type { ClaimDecision } from "@/app/lib/insurance-ops-types";
import {
  buildClaimTabItems,
  canShowClaimWorkflowActions,
  formatDecisionFromStatus,
  isClaimTabActive,
  latestClaimDecisions,
} from "./claim-detail-core";

describe("claim detail helpers", () => {
  it("hides workflow tabs without permission", () => {
    const tabs = buildClaimTabItems("claim-1", ["claim:view"]);
    expect(tabs.map((tab) => tab.label)).toEqual([
      "Overview",
      "Documents",
      "Appeal",
      "History",
    ]);
  });

  it("keeps the active tab from the current route", () => {
    expect(
      isClaimTabActive("/claims/c1/documents", "/claims/c1/documents", "/claims/c1")
    ).toBe(true);
    expect(
      isClaimTabActive("/claims/c1/documents", "/claims/c1", "/claims/c1")
    ).toBe(false);
  });

  it("sorts decisions newest first with a stable secondary sort", () => {
    const decisions: ClaimDecision[] = [
      {
        id: "b",
        action: "registered",
        fromStatus: null,
        toStatus: "Submitted",
        note: "",
        actorAccountId: "USR-1",
        actorName: "A",
        createdAt: "2026-11-22T10:00:00.000Z",
      },
      {
        id: "a",
        action: "registered",
        fromStatus: null,
        toStatus: "Submitted",
        note: "",
        actorAccountId: "USR-1",
        actorName: "A",
        createdAt: "2026-11-22T10:00:00.000Z",
      },
    ];
    expect(latestClaimDecisions(decisions).map((entry) => entry.id)).toEqual([
      "a",
      "b",
    ]);
    expect(formatDecisionFromStatus(null)).toBe("None");
    expect(canShowClaimWorkflowActions("Submitted")).toBe(true);
    expect(canShowClaimWorkflowActions("Closed")).toBe(false);
  });
});
