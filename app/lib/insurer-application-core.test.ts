import { describe, expect, it } from "vitest";
import {
  REQUIRED_DOCUMENTS,
  createDraftApplication,
  expireDraftApplications,
  saveDraftApplication,
  submitInsurerApplication,
  withdrawInsurerApplication,
  type InsurerApplicationDetails,
} from "./insurer-application-core";

const verified = { id: "USR-2001", emailVerified: true };
const now = "2026-12-09T12:00:00.000Z";

function completeDetails(
  overrides: Partial<InsurerApplicationDetails> = {}
): InsurerApplicationDetails {
  return {
    legalName: "Northwind Insurance S.C.",
    registrationNumber: "REG-100",
    taxIdentificationNumber: "TIN-200",
    officialEmail: "compliance@northwind.example",
    phone: "+251111000000",
    registeredAddress: "Bole, Addis Ababa",
    representativeTitle: "Compliance Manager",
    documents: REQUIRED_DOCUMENTS.map((document) => ({
      kind: document.kind,
      fileName: `${document.kind}.pdf`,
    })),
    ...overrides,
  };
}

describe("createDraftApplication", () => {
  it("refuses to start an application before the official email is verified", () => {
    const result = createDraftApplication({
      applicant: { id: "USR-2001", emailVerified: false },
      applications: [],
      now,
      id: "app-1",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe(
        "Verify the official company email before starting the insurance company application."
      );
    }
    expect(result.applications).toEqual([]);
  });

  it("creates one draft for a verified applicant without a reference number", () => {
    const result = createDraftApplication({
      applicant: verified,
      applications: [],
      now,
      id: "app-1",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.application).toMatchObject({
      id: "app-1",
      applicantAccountId: verified.id,
      status: "Draft",
      referenceNumber: null,
      legalName: "",
    });
    expect(result.application.expiresAt).toBe("2027-01-08T12:00:00.000Z");
  });

  it("refuses a second open application for the same applicant", () => {
    const first = createDraftApplication({
      applicant: verified,
      applications: [],
      now,
      id: "app-1",
    });
    if (!first.ok) throw new Error(first.error);

    const second = createDraftApplication({
      applicant: verified,
      applications: first.applications,
      now,
      id: "app-2",
    });

    expect(second.ok).toBe(false);
    if (!second.ok) {
      expect(second.error).toBe("This insurance company already has an open application.");
    }
  });
});

describe("saveDraftApplication", () => {
  it("saves company information and moves the draft expiry forward", () => {
    const created = createDraftApplication({
      applicant: verified,
      applications: [],
      now,
      id: "app-1",
    });
    if (!created.ok) throw new Error(created.error);
    const later = "2026-12-10T12:00:00.000Z";

    const saved = saveDraftApplication({
      applicant: verified,
      applications: created.applications,
      applicationId: "app-1",
      details: completeDetails(),
      now: later,
    });

    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    expect(saved.application.legalName).toBe("Northwind Insurance S.C.");
    expect(saved.application.referenceNumber).toBeNull();
    expect(saved.application.expiresAt).toBe("2027-01-09T12:00:00.000Z");
  });
});

describe("submitInsurerApplication", () => {
  it("issues a reference number only when a complete draft is submitted", () => {
    const created = createDraftApplication({
      applicant: verified,
      applications: [],
      now,
      id: "app-1",
    });
    if (!created.ok) throw new Error(created.error);
    const saved = saveDraftApplication({
      applicant: verified,
      applications: created.applications,
      applicationId: "app-1",
      details: completeDetails(),
      now,
    });
    if (!saved.ok) throw new Error(saved.error);

    const submitted = submitInsurerApplication({
      applicant: verified,
      applications: saved.applications,
      applicationId: "app-1",
      now,
    });

    expect(submitted.ok).toBe(true);
    if (!submitted.ok) return;
    expect(submitted.application.status).toBe("Submitted");
    expect(submitted.application.referenceNumber).toBe("IAR-2026-000001");
    expect(submitted.application.expiresAt).toBeNull();
  });

  it("refuses submission when a required document is missing", () => {
    const created = createDraftApplication({
      applicant: verified,
      applications: [],
      now,
      id: "app-1",
    });
    if (!created.ok) throw new Error(created.error);
    const saved = saveDraftApplication({
      applicant: verified,
      applications: created.applications,
      applicationId: "app-1",
      details: completeDetails({
        documents: completeDetails().documents.filter(
          (document) => document.kind !== "authorization-letter"
        ),
      }),
      now,
    });
    if (!saved.ok) throw new Error(saved.error);

    const submitted = submitInsurerApplication({
      applicant: verified,
      applications: saved.applications,
      applicationId: "app-1",
      now,
    });

    expect(submitted.ok).toBe(false);
    if (!submitted.ok) {
      expect(submitted.error).toBe(
        "Upload the representative authorization letter before submitting."
      );
    }
  });

  it("blocks a submission that repeats an open application's registration number", () => {
    const existing = createDraftApplication({
      applicant: { id: "USR-9", emailVerified: true },
      applications: [],
      now,
      id: "app-existing",
    });
    if (!existing.ok) throw new Error(existing.error);
    const existingSaved = saveDraftApplication({
      applicant: { id: "USR-9", emailVerified: true },
      applications: existing.applications,
      applicationId: "app-existing",
      details: completeDetails(),
      now,
    });
    if (!existingSaved.ok) throw new Error(existingSaved.error);

    const created = createDraftApplication({
      applicant: verified,
      applications: existingSaved.applications,
      now,
      id: "app-1",
    });
    if (!created.ok) throw new Error(created.error);
    const saved = saveDraftApplication({
      applicant: verified,
      applications: created.applications,
      applicationId: "app-1",
      details: completeDetails({ officialEmail: "other@northwind.example", taxIdentificationNumber: "TIN-999" }),
      now,
    });

    expect(saved.ok).toBe(false);
    if (!saved.ok) {
      expect(saved.error).toBe(
        "An open application already uses this company registration number."
      );
    }
  });
});

describe("withdrawInsurerApplication", () => {
  it("withdraws a submitted application and allows another draft", () => {
    const created = createDraftApplication({
      applicant: verified,
      applications: [],
      now,
      id: "app-1",
    });
    if (!created.ok) throw new Error(created.error);
    const saved = saveDraftApplication({
      applicant: verified,
      applications: created.applications,
      applicationId: "app-1",
      details: completeDetails(),
      now,
    });
    if (!saved.ok) throw new Error(saved.error);
    const submitted = submitInsurerApplication({
      applicant: verified,
      applications: saved.applications,
      applicationId: "app-1",
      now,
    });
    if (!submitted.ok) throw new Error(submitted.error);

    const withdrawn = withdrawInsurerApplication({
      applicant: verified,
      applications: submitted.applications,
      applicationId: "app-1",
      now,
    });

    expect(withdrawn.ok).toBe(true);
    if (!withdrawn.ok) return;
    expect(withdrawn.application.status).toBe("Withdrawn");
    expect(withdrawn.application.referenceNumber).toBe("IAR-2026-000001");

    const next = createDraftApplication({
      applicant: verified,
      applications: withdrawn.applications,
      now,
      id: "app-2",
    });
    expect(next.ok).toBe(true);
  });

  it("refuses to withdraw an expired draft", () => {
    const created = createDraftApplication({
      applicant: verified,
      applications: [],
      now,
      id: "app-1",
    });
    if (!created.ok) throw new Error(created.error);
    const expired = expireDraftApplications(
      created.applications,
      "2027-01-08T12:00:00.000Z"
    );

    const withdrawn = withdrawInsurerApplication({
      applicant: verified,
      applications: expired,
      applicationId: "app-1",
      now: "2027-01-08T12:00:00.000Z",
    });

    expect(withdrawn.ok).toBe(false);
    if (!withdrawn.ok) {
      expect(withdrawn.error).toBe(
        "Only a draft or submitted application can be withdrawn."
      );
    }
  });
});

describe("expireDraftApplications", () => {
  it("expires a draft at the end of 30 days and leaves a submitted application open", () => {
    const created = createDraftApplication({
      applicant: verified,
      applications: [],
      now,
      id: "app-draft",
    });
    if (!created.ok) throw new Error(created.error);
    const saved = saveDraftApplication({
      applicant: verified,
      applications: created.applications,
      applicationId: "app-draft",
      details: completeDetails(),
      now,
    });
    if (!saved.ok) throw new Error(saved.error);
    const submitted = submitInsurerApplication({
      applicant: verified,
      applications: saved.applications,
      applicationId: "app-draft",
      now,
    });
    if (!submitted.ok) throw new Error(submitted.error);
    const second = createDraftApplication({
      applicant: { id: "USR-2", emailVerified: true },
      applications: submitted.applications,
      now,
      id: "app-open-draft",
    });
    if (!second.ok) throw new Error(second.error);

    const unchanged = expireDraftApplications(
      second.applications,
      "2027-01-08T11:59:59.000Z"
    );
    expect(unchanged.find((application) => application.id === "app-open-draft")?.status).toBe(
      "Draft"
    );

    const expired = expireDraftApplications(
      second.applications,
      "2027-01-08T12:00:00.000Z"
    );
    expect(expired.find((application) => application.id === "app-open-draft")?.status).toBe(
      "Expired"
    );
    expect(expired.find((application) => application.id === "app-draft")?.status).toBe(
      "Submitted"
    );
  });
});
