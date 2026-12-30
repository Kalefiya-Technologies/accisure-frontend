import { describe, expect, it } from "vitest";
import {
  COMPANY_POSITIONS,
  OTHER_COMPANY_POSITION,
  companyPositionError,
  companyPositionOptions,
  isOtherCompanyPosition,
  resolveCompanyPosition,
} from "./company-positions";

describe("company positions", () => {
  it("publishes a stable catalog including Other", () => {
    expect(COMPANY_POSITIONS).toContain("Chief Executive Officer");
    expect(COMPANY_POSITIONS).toContain("Compliance Manager");
    expect(COMPANY_POSITIONS.at(-1)).toBe(OTHER_COMPANY_POSITION);
    expect(companyPositionOptions()).toEqual(
      COMPANY_POSITIONS.map((position) => ({
        value: position,
        label: position,
      }))
    );
  });

  it("stores catalog titles as written and Other as the typed title", () => {
    expect(resolveCompanyPosition("Operations Director")).toBe(
      "Operations Director"
    );
    expect(
      resolveCompanyPosition(OTHER_COMPANY_POSITION, " Head of Reinsurance ")
    ).toBe("Head of Reinsurance");
    expect(isOtherCompanyPosition(OTHER_COMPANY_POSITION)).toBe(true);
    expect(isOtherCompanyPosition("Claims Manager")).toBe(false);
  });

  it("requires a catalog choice and a custom title only for Other", () => {
    expect(companyPositionError("")).toBe(
      "Select the representative's company position."
    );
    expect(companyPositionError(OTHER_COMPANY_POSITION, "  ")).toBe(
      "Enter the representative's company position."
    );
    expect(companyPositionError("Legal Counsel")).toBeUndefined();
    expect(
      companyPositionError(OTHER_COMPANY_POSITION, "Branch Manager")
    ).toBeUndefined();
  });
});
