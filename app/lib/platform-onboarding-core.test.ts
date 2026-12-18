import { describe, expect, it } from "vitest";
import {
  acceptInvitation,
  createInvitation,
  decideInsurerApplication,
  recordLicenceVerification,
  requestAdditionalDocuments,
  resendInvitation,
  sha256HexSync,
  startApplicationReview,
  submitAdditionalDocuments,
  submitInsurerApplication,
  sweepExpiredInvitations,
} from "./platform-onboarding-core";
import {
  createPlatformOnboardingReviewFixture,
  createPlatformOnboardingSeed,
} from "./platform-onboarding-seed";
import type { LicenceVerificationMethod, PlatformActor } from "./platform-onboarding-types";

const adminActor: PlatformActor = {
  accountId: "USR-1004",
  name: "David Kerr",
  permissions: ["user:manage", "role:manage"],
};

const nonAdminActor: PlatformActor = {
  accountId: "USR-1002",
  name: "Elena Rostova",
  permissions: ["claim:review", "customer:verify"],
};

describe("ACC-PLAT-03: Insurer Application Review & Manual Licence Verification", () => {
  it("submits an insurer application with required documents and SHA-256 fingerprints", () => {
    const seed = createPlatformOnboardingSeed();
    const res = submitInsurerApplication(
      seed,
      {
        companyName: "Zemen Motor Insurance S.C.",
        registrationNumber: "MT/AA/5/0088123/2026",
        tinNumber: "0099112233",
        headOfficeAddress: "Kazanchis Business District",
        region: "Addis Ababa",
        city: "Addis Ababa",
        contactPersonName: "Abebe Bikila",
        contactEmail: "abebe@zemen-demo.et",
        contactPhone: "0911223344",
        licenceNumber: "NBE-INS-MOT-099",
        issuingAuthority: "National Bank of Ethiopia (NBE)",
        authorizedClasses: ["Third-Party Motor", "Comprehensive Motor"],
        licenceIssueDate: "2025-01-01",
        licenceExpiryDate: "2028-12-31",
        documents: [
          { docType: "Company Registration", fileName: "reg.pdf", mimeType: "application/pdf", sizeBytes: 12000 },
          { docType: "Insurance Authorization", fileName: "auth.pdf", mimeType: "application/pdf", sizeBytes: 14000 },
          { docType: "Insurance Licence", fileName: "lic.pdf", mimeType: "application/pdf", sizeBytes: 18000 },
        ],
      },
      "2026-12-09T10:00:00.000Z"
    );

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.application.status).toBe("Submitted");
    expect(res.data.application.contactPhone).toBe("+251911223344");
    const docs = res.data.state.documents.filter((d) => d.applicationId === res.data.application.id);
    expect(docs).toHaveLength(3);
    expect(docs.every((d) => d.sha256.length === 64)).toBe(true);
  });

  it("enforces manual-only verification and blocks approval without a Verified licence record and reason", () => {
    const seed = createPlatformOnboardingReviewFixture();
    const appId = "APP-ETH-2026-001";

    // Non-admin cannot verify or decide
    expect(
      recordLicenceVerification(
        seed,
        nonAdminActor,
        appId,
        {
          verificationMethod: "Manual Document Inspection",
          verificationDate: "2026-12-09",
          result: "Verified",
          notes: "Checked",
        },
        "2026-12-09T10:00:00.000Z"
      ).ok
    ).toBe(false);

    // Rejects any non-manual verification method claim
    expect(
      recordLicenceVerification(
        seed,
        adminActor,
        appId,
        {
          verificationMethod: "Automated API Check" as unknown as LicenceVerificationMethod,
          verificationDate: "2026-12-09",
          result: "Verified",
          notes: "Fake auto check",
        },
        "2026-12-09T10:00:00.000Z"
      ).ok
    ).toBe(false);

    // Cannot approve before verification is recorded
    expect(
      decideInsurerApplication(seed, adminActor, appId, "Approved", "Looks good", "2026-12-09T10:05:00.000Z").ok
    ).toBe(false);

    // Record Inconclusive -> still cannot approve
    const inconclusive = recordLicenceVerification(
      seed,
      adminActor,
      appId,
      {
        verificationMethod: "Manual Document Inspection",
        verificationDate: "2026-12-09",
        result: "Inconclusive",
        notes: "Licence stamp blurred",
      },
      "2026-12-09T10:10:00.000Z"
    );
    expect(inconclusive.ok).toBe(true);
    if (!inconclusive.ok) return;
    expect(
      decideInsurerApplication(
        inconclusive.data,
        adminActor,
        appId,
        "Approved",
        "Approve anyway",
        "2026-12-09T10:15:00.000Z"
      ).ok
    ).toBe(false);

    // Record Verified manual check -> approve without reason fails, with reason succeeds & issues invitation
    const verified = recordLicenceVerification(
      inconclusive.data,
      adminActor,
      appId,
      {
        verificationMethod: "Manual Regulator Public Register Cross-Check",
        verificationDate: "2026-12-09",
        result: "Verified",
        notes: "Verified NBE-INS-MOT-042 manually against NBE register.",
      },
      "2026-12-09T10:20:00.000Z"
    );
    expect(verified.ok).toBe(true);
    if (!verified.ok) return;

    const latestVer = verified.data.licenceVerifications[0];
    expect(latestVer.verificationMode).toBe("Manual Document Review");
    expect(latestVer.verificationDate).toBe("2026-12-09");

    expect(
      decideInsurerApplication(verified.data, adminActor, appId, "Approved", "   ", "2026-12-09T10:25:00.000Z").ok
    ).toBe(false);

    const approved = decideInsurerApplication(
      verified.data,
      adminActor,
      appId,
      "Approved",
      "Manual NBE licence and company registration confirmed.",
      "2026-12-09T10:30:00.000Z"
    );
    expect(approved.ok).toBe(true);
    if (!approved.ok) return;
    expect(approved.data.application.status).toBe("Approved");
    expect(approved.data.application.approvedInsurerId).toBeTruthy();
    expect(approved.data.invitation).toBeDefined();
    expect(
      approved.data.state.invitationEvents.some(
        (e) => e.invitationId === approved.data.invitation!.id && e.eventType === "Created"
      )
    ).toBe(true);
  });

  it("supports requesting additional documents and append-only applicant resubmission", () => {
    const seed = createPlatformOnboardingReviewFixture();
    const reqRes = requestAdditionalDocuments(
      seed,
      adminActor,
      "APP-ETH-2026-001",
      "Please attach updated board authorization.",
      ["Insurance Authorization"],
      "2026-12-09T11:00:00.000Z"
    );
    expect(reqRes.ok).toBe(true);
    if (!reqRes.ok) return;

    const appAfterReq = reqRes.data.applications.find((a) => a.id === "APP-ETH-2026-001");
    expect(appAfterReq?.status).toBe("Additional Documents Requested");

    const uploadRes = submitAdditionalDocuments(
      reqRes.data,
      "APP-ETH-2026-001",
      [
        {
          docType: "Insurance Authorization",
          fileName: "nyala-board-auth-v2.pdf",
          mimeType: "application/pdf",
          sizeBytes: 250000,
        },
      ],
      "Uploaded signed board letter.",
      "2026-12-09T11:30:00.000Z"
    );
    expect(uploadRes.ok).toBe(true);
    if (!uploadRes.ok) return;

    const authDocs = uploadRes.data.documents.filter(
      (d) => d.applicationId === "APP-ETH-2026-001" && d.docType === "Insurance Authorization"
    );
    expect(authDocs).toHaveLength(2);
    expect(authDocs.map((d) => d.version).sort()).toEqual([1, 2]);
    expect(uploadRes.data.applications.find((a) => a.id === "APP-ETH-2026-001")?.status).toBe("Under Review");
  });

  it("transitions Submitted to Under Review and rejects with mandatory reason", () => {
    const seed = createPlatformOnboardingSeed();
    const submitRes = submitInsurerApplication(
      seed,
      {
        companyName: "Test Rejection Insurer",
        registrationNumber: "REG-99",
        tinNumber: "TIN-99",
        headOfficeAddress: "Bole",
        region: "Addis Ababa",
        city: "Addis Ababa",
        contactPersonName: "Test Rep",
        contactEmail: "rep@reject-demo.et",
        contactPhone: "+251911000111",
        licenceNumber: "LIC-99",
        issuingAuthority: "NBE",
        authorizedClasses: ["Third-Party Motor"],
        licenceIssueDate: "2024-01-01",
        licenceExpiryDate: "2025-01-01",
        documents: [
          { docType: "Company Registration", fileName: "r.pdf", mimeType: "application/pdf", sizeBytes: 1000 },
          { docType: "Insurance Authorization", fileName: "a.pdf", mimeType: "application/pdf", sizeBytes: 1000 },
          { docType: "Insurance Licence", fileName: "l.pdf", mimeType: "application/pdf", sizeBytes: 1000 },
        ],
      },
      "2026-12-09T09:00:00.000Z"
    );
    expect(submitRes.ok).toBe(true);
    if (!submitRes.ok) return;

    const reviewRes = startApplicationReview(
      submitRes.data.state,
      adminActor,
      submitRes.data.application.id,
      "2026-12-09T09:10:00.000Z"
    );
    expect(reviewRes.ok).toBe(true);
    if (!reviewRes.ok) return;

    expect(
      decideInsurerApplication(
        reviewRes.data,
        adminActor,
        submitRes.data.application.id,
        "Rejected",
        "",
        "2026-12-09T09:20:00.000Z"
      ).ok
    ).toBe(false);

    const rejectRes = decideInsurerApplication(
      reviewRes.data,
      adminActor,
      submitRes.data.application.id,
      "Rejected",
      "Expired licence.",
      "2026-12-09T09:20:00.000Z"
    );
    expect(rejectRes.ok).toBe(true);
    if (!rejectRes.ok) return;
    expect(rejectRes.data.application.status).toBe("Rejected");
    expect(rejectRes.data.invitation).toBeUndefined();
  });
});

describe("Invitation Lifecycle Recording (Created, Resent, Accepted, Expired)", () => {
  it("records creation, resending (invalidating old token), and acceptance", () => {
    const seed = createPlatformOnboardingSeed();
    const created = createInvitation(
      seed,
      adminActor,
      {
        insurerId: "insurer-demo-001",
        insurerName: "AcciSure Mutual",
        recipientName: "Mekdes Hailu",
        email: "mekdes@accisure-demo.et",
        phone: "0911654321",
        role: "Insurance Officer",
        ttlHours: 24,
      },
      "2026-12-09T08:00:00.000Z"
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const firstToken = created.data.rawToken;
    expect(created.data.invitation.tokenHash).toBe(sha256HexSync(firstToken));
    expect(created.data.invitation.tokenHash).not.toBe(firstToken);

    const resent = resendInvitation(
      created.data.state,
      adminActor,
      created.data.invitation.id,
      "2026-12-09T10:00:00.000Z",
      48
    );
    expect(resent.ok).toBe(true);
    if (!resent.ok) return;

    const secondToken = resent.data.rawToken;
    expect(secondToken).not.toBe(firstToken);
    expect(resent.data.invitation.resendCount).toBe(1);
    expect(resent.data.invitation.status).toBe("Resent");

    // Old token must fail after resend
    expect(
      acceptInvitation(resent.data.state, firstToken, "USR-NEW-1", "Mekdes Hailu", "2026-12-09T11:00:00.000Z").ok
    ).toBe(false);

    // New token succeeds and records Accepted
    const accepted = acceptInvitation(
      resent.data.state,
      secondToken,
      "USR-NEW-1",
      "Mekdes Hailu",
      "2026-12-09T11:05:00.000Z"
    );
    expect(accepted.ok).toBe(true);
    if (!accepted.ok) return;
    expect(accepted.data.invitation.status).toBe("Accepted");
    expect(accepted.data.invitation.acceptedUserId).toBe("USR-NEW-1");

    const events = accepted.data.state.invitationEvents
      .filter((e) => e.invitationId === created.data.invitation.id)
      .map((e) => e.eventType);
    expect(events).toContain("Created");
    expect(events).toContain("Resent");
    expect(events).toContain("Accepted");

    // Reusing accepted token fails
    expect(
      acceptInvitation(accepted.data.state, secondToken, "USR-NEW-2", "Other", "2026-12-09T11:10:00.000Z").ok
    ).toBe(false);
  });

  it("records expiry via sweep and rejects acceptance of expired invitations", () => {
    const seed = createPlatformOnboardingSeed();
    const created = createInvitation(
      seed,
      adminActor,
      {
        insurerId: "insurer-demo-001",
        insurerName: "AcciSure Mutual",
        recipientName: "Tewodros Kassahun",
        email: "ted@accisure-demo.et",
        phone: "+251911332211",
        role: "Surveyor",
        ttlHours: 1,
      },
      "2026-12-09T08:00:00.000Z"
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const swept = sweepExpiredInvitations(created.data.state, "2026-12-09T09:30:00.000Z");
    expect(swept.expiredCount).toBe(1);
    const updated = swept.state.invitations.find((i) => i.id === created.data.invitation.id);
    expect(updated?.status).toBe("Expired");
    expect(updated?.expiredAt).toBe("2026-12-09T09:30:00.000Z");

    const events = swept.state.invitationEvents
      .filter((e) => e.invitationId === created.data.invitation.id)
      .map((e) => e.eventType);
    expect(events).toEqual(["Expired", "Created"]);

    expect(
      acceptInvitation(swept.state, created.data.rawToken, "USR-X", "Tewodros", "2026-12-09T09:35:00.000Z").ok
    ).toBe(false);
  });
});
