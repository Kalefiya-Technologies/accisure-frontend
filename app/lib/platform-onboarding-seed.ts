import { sha256HexSync } from "./platform-onboarding-core";
import type { PlatformOnboardingState } from "./platform-onboarding-types";

/** Empty baseline for the live app and tests that submit their own application. */
export function createPlatformOnboardingSeed(): PlatformOnboardingState {
  return {
    version: 1,
    applications: [],
    documents: [],
    licenceVerifications: [],
    reviewHistory: [],
    invitations: [],
    invitationEvents: [],
  };
}

/** In-memory review snapshot for unit tests. Not loaded into the live app. */
export function createPlatformOnboardingReviewFixture(): PlatformOnboardingState {
  return {
    version: 1,
    applications: [
      {
        id: "APP-ETH-2026-001",
        companyName: "Nyala Motor & General Assurance S.C.",
        registrationNumber: "MT/AA/2/0014829/2018",
        tinNumber: "0004829104",
        headOfficeAddress: "Bole Sub-City, Woreda 03, Mickey Leland St",
        region: "Addis Ababa",
        city: "Addis Ababa",
        contactPersonName: "Selamawit Bekele",
        contactEmail: "onboarding@nyala-demo.et",
        contactPhone: "+251911402100",
        licenceNumber: "NBE-INS-MOT-042",
        issuingAuthority: "National Bank of Ethiopia (NBE)",
        authorizedClasses: ["Third-Party Motor", "Comprehensive Motor"],
        licenceIssueDate: "2024-07-01",
        licenceExpiryDate: "2027-06-30",
        status: "Under Review",
        submittedAt: "2026-12-06T09:15:00.000Z",
        updatedAt: "2026-12-07T11:20:00.000Z",
      },
    ],
    documents: [
      {
        id: "APPDOC-001",
        applicationId: "APP-ETH-2026-001",
        docType: "Company Registration",
        version: 1,
        fileName: "nyala-commercial-registration-2026.pdf",
        mimeType: "application/pdf",
        sizeBytes: 412800,
        sha256: sha256HexSync("APPDOC-001:nyala-commercial-registration-2026.pdf"),
        uploadedByRole: "Applicant",
        uploadedAt: "2026-12-06T09:15:00.000Z",
        verificationStatus: "Pending Review",
      },
      {
        id: "APPDOC-002",
        applicationId: "APP-ETH-2026-001",
        docType: "Insurance Authorization",
        version: 1,
        fileName: "nyala-board-authorization-letter.pdf",
        mimeType: "application/pdf",
        sizeBytes: 289400,
        sha256: sha256HexSync("APPDOC-002:nyala-board-authorization-letter.pdf"),
        uploadedByRole: "Applicant",
        uploadedAt: "2026-12-06T09:15:00.000Z",
        verificationStatus: "Pending Review",
      },
      {
        id: "APPDOC-003",
        applicationId: "APP-ETH-2026-001",
        docType: "Insurance Licence",
        version: 1,
        fileName: "nyala-nbe-motor-licence-042.pdf",
        mimeType: "application/pdf",
        sizeBytes: 534120,
        sha256: sha256HexSync("APPDOC-003:nyala-nbe-motor-licence-042.pdf"),
        uploadedByRole: "Applicant",
        uploadedAt: "2026-12-06T09:15:00.000Z",
        verificationStatus: "Pending Review",
      },
    ],
    licenceVerifications: [],
    reviewHistory: [
      {
        id: "APPREV-001",
        applicationId: "APP-ETH-2026-001",
        action: "Review Started",
        note: "Assigned for company registration and manual licence inspection.",
        actorId: "USR-1004",
        actorName: "David Kerr",
        occurredAt: "2026-12-07T11:20:00.000Z",
      },
    ],
    invitations: [],
    invitationEvents: [],
  };
}
