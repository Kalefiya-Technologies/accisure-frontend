import { describe, expect, it } from "vitest";
import { createInsuranceOpsSeed } from "@/app/lib/insurance-ops-seed";
import type { Accident } from "@/app/lib/insurance-ops-types";
import {
  accidentStatusNeedsNote,
  buildAccidentListRows,
  canEditAccidentFacts,
  isLinkedAccident,
} from "./accident-list-core";

describe("accident rules shared with the server", () => {
  it("asks for a note exactly when the server does", () => {
    expect(accidentStatusNeedsNote("Submitted", "Additional Information Required")).toBe(true);
    expect(accidentStatusNeedsNote("Under Review", "Closed")).toBe(true);
    expect(accidentStatusNeedsNote("Reviewed", "Under Review")).toBe(true);
    expect(accidentStatusNeedsNote("Submitted", "Under Review")).toBe(false);
    expect(accidentStatusNeedsNote("Under Review", "Reviewed")).toBe(false);
  });

  it("locks the facts once a report is reviewed or closed", () => {
    expect(canEditAccidentFacts("Submitted")).toBe(true);
    expect(canEditAccidentFacts("Under Review")).toBe(true);
    expect(canEditAccidentFacts("Additional Information Required")).toBe(true);
    expect(canEditAccidentFacts("Reviewed")).toBe(false);
    expect(canEditAccidentFacts("Closed")).toBe(false);
  });

  it("recognises reports shared by another insurer", () => {
    expect(isLinkedAccident({ access: "Involved" })).toBe(true);
    expect(isLinkedAccident({ access: "Owner" })).toBe(false);
    expect(isLinkedAccident({})).toBe(false);
  });
});

describe("accident list rows", () => {
  it("names the reporter of a shared report without guessing", () => {
    const shared: Accident = {
      id: "accident-2",
      referenceNumber: "ACC-2026-00002",
      accidentDate: "2026-12-10",
      accidentTime: "08:30",
      location: "Bole Road",
      region: "Addis Ababa",
      city: "Addis Ababa",
      roadDescription: "",
      accidentType: "Rear-End Collision",
      description: "",
      reportingCustomerId: "",
      driver: { name: "Insured elsewhere" },
      otherParties: [],
      witnesses: [],
      involvedVehicles: [{ registrationNumber: "Other vehicle", detailsWithheld: true }],
      anotherPartyInvolved: false,
      status: "Under Review",
      attachments: [],
      createdBy: "",
      updatedBy: "",
      createdAt: "2026-12-14T09:00:00.000Z",
      updatedAt: "2026-12-14T09:00:00.000Z",
      access: "Involved",
    };

    const rows = buildAccidentListRows(
      { ...createInsuranceOpsSeed(), accidents: [shared] },
      "company-b"
    );

    expect(rows.map((row) => row.customerName)).toEqual(["Reported by another insurer"]);
  });
});
