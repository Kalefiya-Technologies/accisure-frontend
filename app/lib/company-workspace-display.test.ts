import { describe, expect, it } from "vitest";
import {
  applyCompanyAccessClaims,
  companyWelcomeTitle,
  companyWorkspaceTitle,
  namesFromContactPerson,
  sessionPersonName,
  signedInDisplayName,
} from "./company-workspace-display";

describe("company workspace display", () => {
  it("uses the company legal name for the workspace chrome", () => {
    expect(companyWorkspaceTitle("kalfiya techinologu")).toBe(
      "kalfiya techinologu"
    );
    expect(companyWorkspaceTitle("  ")).toBe("Insurer workspace");
  });

  it("welcomes each signed-in person, otherwise the company", () => {
    expect(
      companyWelcomeTitle({
        firstName: "kalkidan",
        lastName: "fisha",
        companyLegalName: "kalfiya techinologu",
      })
    ).toBe("Welcome back, kalkidan fisha");
    expect(
      companyWelcomeTitle({
        firstName: "Split",
        lastName: "Phone",
        companyLegalName: "kalfiya techinologu",
      })
    ).toBe("Welcome back, Split Phone");
    expect(
      companyWelcomeTitle({
        firstName: "Company",
        companyLegalName: "kalfiya techinologu",
      })
    ).toBe("Welcome back, kalfiya techinologu");
  });

  it("splits the company contact person into first and last name", () => {
    expect(namesFromContactPerson("Male Fiya")).toEqual({
      firstName: "Male",
      lastName: "Fiya",
    });
  });

  it("shows the signed-in person, then email, then company", () => {
    expect(
      signedInDisplayName({
        firstName: "Liya",
        lastName: "Bekele",
        email: "liya@example.test",
        companyLegalName: "kalfiya techinologu",
      })
    ).toBe("Liya Bekele");
    expect(
      signedInDisplayName({
        firstName: "",
        lastName: "",
        email: "e2e-company@accisure.local",
        companyLegalName: "kalfiya techinologu",
      })
    ).toBe("e2e-company@accisure.local");
    expect(
      signedInDisplayName({
        firstName: "Company",
        lastName: "Admin",
        companyLegalName: "kalfiya techinologu",
      })
    ).toBe("kalfiya techinologu");
  });

  it("never copies the company contact person onto a placeholder Company session", () => {
    expect(
      applyCompanyAccessClaims(
        {
          id: "user-1",
          firstName: "Company",
          lastName: "Admin",
          companyLegalName: undefined,
        },
        {
          sub: "user-1",
          companyName: "kalfiya techinologu",
          contactPersonName: "malefiya abebawu",
        }
      )
    ).toEqual({
      id: "user-1",
      firstName: "",
      lastName: "",
      companyLegalName: "kalfiya techinologu",
    });
  });

  it("keeps a staff member's own name and only overlays the company legal name", () => {
    expect(
      applyCompanyAccessClaims(
        {
          id: "user-2",
          firstName: "kalkidan",
          lastName: "fisha",
          companyLegalName: undefined,
        },
        {
          sub: "user-2",
          companyName: "kalfiya techinologu",
          contactPersonName: "malefiya abebawu",
        }
      )
    ).toEqual({
      id: "user-2",
      firstName: "kalkidan",
      lastName: "fisha",
      companyLegalName: "kalfiya techinologu",
    });
  });

  it("uses the signed-in person's name from the token on every company workspace", () => {
    expect(
      applyCompanyAccessClaims(
        {
          id: "user-2",
          firstName: "malefiya",
          lastName: "abebawu",
          companyLegalName: "kalfiya techinologu",
        },
        {
          sub: "user-2",
          firstName: "kalkidan",
          lastName: "fisha",
          companyName: "kalfiya techinologu",
          contactPersonName: "malefiya abebawu",
        }
      )
    ).toEqual({
      id: "user-2",
      firstName: "kalkidan",
      lastName: "fisha",
      companyLegalName: "kalfiya techinologu",
    });
    expect(
      applyCompanyAccessClaims(
        {
          id: "user-3",
          firstName: "malefiya",
          lastName: "abebawu",
          companyLegalName: "kalfiya techinologu",
        },
        {
          sub: "user-3",
          firstName: "Split",
          lastName: "Phone",
          companyName: "kalfiya techinologu",
          contactPersonName: "malefiya abebawu",
        }
      )
    ).toEqual({
      id: "user-3",
      firstName: "Split",
      lastName: "Phone",
      companyLegalName: "kalfiya techinologu",
    });
  });

  it("clears a stored contact-person overlay when the token has no employee name", () => {
    expect(
      sessionPersonName(
        { firstName: "malefiya", lastName: "abebawu" },
        { contactPersonName: "malefiya abebawu" }
      )
    ).toEqual({ firstName: "", lastName: "" });
  });
});
