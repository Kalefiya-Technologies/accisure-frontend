import { beforeEach, describe, expect, it, vi } from "vitest";

const nest = vi.hoisted(() => ({
  nestFetch: vi.fn(),
  nestFetchBlob: vi.fn(),
}));

vi.mock("@/app/lib/nest-fetch", () => nest);

import {
  appealRejectedClaim,
  assignClaimOfficer,
  createClaim,
  downloadClaimAttachment,
  fetchClaimHistory,
  listClaimAssignees,
  listClaims,
  mapClaim,
  recordClaimDecision,
  recordClaimEvaluation,
  recordClaimReview,
  uploadClaimAttachment,
  type NestClaim,
} from "./claims-api";

const STAMP = "2026-12-16T09:00:00.000Z";

const nestClaim: NestClaim = {
  id: "clm-1",
  referenceNumber: "CLM-2026-00001",
  accidentId: "acc-1",
  policyId: "pol-1",
  vehicleId: "veh-1",
  customerId: "cust-1",
  accidentDate: "2026-06-01",
  submittedAt: "2026-06-02",
  description: "Rear bumper damage after a reviewed accident.",
  damageType: "Rear-End Collision",
  requestedCompensation: 12000.5,
  currency: "ETB",
  status: "SUBMITTED",
  appealCount: 0,
  accidentReference: "ACC-2026-00042",
  customerName: "Hanna Bekele",
  assignedOfficer: { id: "u-2", name: "surveyor@c1.et" },
  coverageSnapshot: {
    policyNumber: "POL-2026-00001",
    productType: "COMPREHENSIVE",
    coverageDetails: "Own damage",
    sumInsured: 500000,
    deductible: 5000,
    currency: "ETB",
    startDate: "2026-01-01",
    endDate: "2026-12-31",
    policyStatus: "ACTIVE",
    insurerName: "Nile Insurance",
    vehicleRegistration: "AA-11111",
    vehicleMake: "Toyota",
    vehicleModel: "Vitz",
    vehicleYear: 2019,
    capturedAt: STAMP,
  },
  decisions: [
    {
      id: "d1",
      action: "REGISTERED",
      fromStatus: null,
      toStatus: "SUBMITTED",
      note: "",
      reasonCode: null,
      approvedAmount: null,
      currency: null,
      previousOfficerId: null,
      nextOfficerId: null,
      actorId: "u-1",
      actorName: "officer@c1.et",
      createdAt: STAMP,
    },
  ],
  attachments: [
    {
      id: "att-1",
      claimId: "clm-1",
      category: "DAMAGE_PHOTO",
      fileName: "bumper.jpg",
      contentType: "image/jpeg",
      sizeBytes: 2048,
      sha256: "ab",
      uploadedById: "u-1",
      createdAt: STAMP,
      downloadPath: "/api/v1/company/claim-attachments/att-1/download",
    },
  ],
  createdById: "u-1",
  updatedById: "u-1",
  createdAt: STAMP,
  updatedAt: STAMP,
};

describe("mapClaim", () => {
  it("maps enums to the existing Claim labels and keeps downloadPath in storageRef", () => {
    const claim = mapClaim(nestClaim);
    expect(claim).toMatchObject({
      id: "clm-1",
      referenceNumber: "CLM-2026-00001",
      status: "Submitted",
      currency: "ETB",
      requestedCompensation: 12000.5,
      assignedOfficerAccountId: "u-2",
      assignedOfficerName: "surveyor@c1.et",
      accidentReference: "ACC-2026-00042",
      customerName: "Hanna Bekele",
    });
    expect(claim.coverageSnapshot).toMatchObject({
      productType: "Comprehensive",
      policyStatus: "Active",
      currency: "ETB",
      vehicleRegistration: "AA-11111",
    });
    expect(claim.decisions[0]).toMatchObject({
      action: "registered",
      fromStatus: null,
      toStatus: "Submitted",
      actorAccountId: "u-1",
    });
    expect(claim.attachments[0]).toMatchObject({
      category: "Damage photographs",
      fileType: "image/jpeg",
      storageRef: "/api/v1/company/claim-attachments/att-1/download",
    });
  });
});

describe("claims API", () => {
  beforeEach(() => {
    nest.nestFetch.mockReset();
    nest.nestFetchBlob.mockReset();
  });

  it("creates a claim without a currency field", async () => {
    nest.nestFetch.mockResolvedValue(nestClaim);
    await createClaim({
      accidentId: "acc-1",
      policyId: "pol-1",
      vehicleId: "veh-1",
      submittedAt: "2026-06-02",
      description: "Rear bumper damage after a reviewed accident.",
      damageType: "Rear-End Collision",
      requestedCompensation: 12000,
    });
    expect(nest.nestFetch).toHaveBeenCalledWith("/api/v1/company/claims", {
      method: "POST",
      body: JSON.stringify({
        accidentId: "acc-1",
        policyId: "pol-1",
        vehicleId: "veh-1",
        submittedAt: "2026-06-02",
        description: "Rear bumper damage after a reviewed accident.",
        damageType: "Rear-End Collision",
        requestedCompensation: 12000,
      }),
    });
  });

  it("lists company claims for the Surveyor assessment form", async () => {
    nest.nestFetch.mockResolvedValueOnce([nestClaim]);
    const rows = await listClaims();
    expect(nest.nestFetch).toHaveBeenCalledWith("/api/v1/company/claims?take=200");
    expect(rows[0]?.id).toBe("clm-1");
    expect(rows[0]?.description).toContain("Rear bumper");
  });

  it("sends workflow actions, assignees, history, upload and download", async () => {
    nest.nestFetch.mockResolvedValue(nestClaim);
    await recordClaimEvaluation("clm-1", "evaluation_under_review", "note", STAMP);
    await recordClaimReview("clm-1", "review_accepted", "note", STAMP);
    await assignClaimOfficer("clm-1", "u-2", "note", STAMP);
    await recordClaimDecision("clm-1", {
      action: "decision_rejected",
      note: "no",
      expectedUpdatedAt: STAMP,
      reasonCode: "Fraud concern after investigation",
    });
    await appealRejectedClaim("clm-1", "Customer disputes the finding.", STAMP);
    expect(nest.nestFetch.mock.calls.map((call) => call[0])).toEqual([
      "/api/v1/company/claims/clm-1/evaluate",
      "/api/v1/company/claims/clm-1/review",
      "/api/v1/company/claims/clm-1/assign",
      "/api/v1/company/claims/clm-1/decide",
      "/api/v1/company/claims/clm-1/appeal",
    ]);
    const decideBody = JSON.parse(nest.nestFetch.mock.calls[3][1].body as string);
    expect(decideBody).toMatchObject({
      action: "decision_rejected",
      reasonCode: "FRAUD_AFTER_INVESTIGATION",
    });
    expect(decideBody.currency).toBeUndefined();

    nest.nestFetch.mockResolvedValue([{ id: "u-2", name: "surveyor@c1.et", roles: ["Surveyor"] }]);
    await expect(listClaimAssignees()).resolves.toEqual([
      { id: "u-2", name: "surveyor@c1.et", roles: ["Surveyor"] },
    ]);
    nest.nestFetch.mockResolvedValue([]);
    await fetchClaimHistory("clm-1");
    expect(nest.nestFetch).toHaveBeenCalledWith("/api/v1/company/claims/clm-1/history");

    const blob = new Blob(["jpeg"]);
    nest.nestFetch.mockResolvedValue(nestClaim.attachments[0]);
    await uploadClaimAttachment("clm-1", {
      file: blob,
      fileName: "bumper.jpg",
      category: "Damage photographs",
    });
    nest.nestFetchBlob.mockResolvedValue(blob);
    await downloadClaimAttachment("/api/v1/company/claim-attachments/att-1/download");
    expect(nest.nestFetchBlob).toHaveBeenCalledWith(
      "/api/v1/company/claim-attachments/att-1/download"
    );
  });
});
