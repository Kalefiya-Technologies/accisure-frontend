import { describe, expect, it } from "vitest";
import {
  accidentStatusNeedsNote,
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
