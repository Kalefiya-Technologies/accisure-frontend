import { beforeEach, expect, test, vi } from "vitest";
import type { PremiumScheduleInput } from "@/app/lib/insurance-ops-types";

const api = vi.hoisted(() => ({
  createCustomer: vi.fn(),
  setCustomerAccountStatus: vi.fn(),
  uploadCustomerDocument: vi.fn(),
  transferVehicle: vi.fn(),
  activatePolicy: vi.fn(),
  mapCustomer: vi.fn((row: { id: string }) => ({ ...row, mapped: true })),
}));

vi.mock("@/app/lib/crm-api", () => api);

const accidentsApi = vi.hoisted(() => ({
  createAccident: vi.fn(),
  uploadAccidentAttachment: vi.fn(),
}));

vi.mock("@/app/lib/accidents-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/lib/accidents-api")>()),
  ...accidentsApi,
}));

const claimsApi = vi.hoisted(() => ({
  createClaim: vi.fn(),
  uploadClaimAttachment: vi.fn(),
  recordClaimEvaluation: vi.fn(),
  recordClaimReview: vi.fn(),
  assignClaimOfficer: vi.fn(),
  recordClaimDecision: vi.fn(),
  appealRejectedClaim: vi.fn(),
}));

vi.mock("@/app/lib/claims-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/lib/claims-api")>()),
  ...claimsApi,
}));

import { NestApiError } from "@/app/lib/nest-fetch";
import { crmApiActions, isCrmAction } from "./crm-api-actions";

const customerInput = {
  firstName: "Abebe",
  lastName: "Kebede",
  email: "abebe@example.com",
  phone: "+251911000000",
  address: "Bole Road",
  region: "Addis Ababa",
  city: "Addis Ababa",
  identificationType: "National ID" as const,
  identificationNumber: "FAN-1",
};

const scanMeta = {
  fileName: "id.pdf",
  fileType: "application/pdf",
  sizeBytes: 3,
  purpose: "National ID scan",
  storageRef: "local://identification/id.pdf",
};

beforeEach(() => vi.clearAllMocks());

test("returns server duplicates the way the local reducer does", async () => {
  api.createCustomer.mockRejectedValue(
    new NestApiError({
      code: "CRM_DUPLICATE_CUSTOMER",
      message: "Possible duplicate customer",
      status: 409,
      details: { duplicates: [{ id: "customer-0" }] },
    })
  );

  await expect(crmApiActions.createCustomer(customerInput, {})).resolves.toEqual({
    ok: false,
    error: "Possible duplicate customer",
    duplicates: [{ id: "customer-0", mapped: true }],
  });
});

test("reports transfer and activation ids like the local reducers", async () => {
  api.transferVehicle.mockResolvedValue({
    sourceVehicleId: "vehicle-1",
    vehicle: { id: "vehicle-2" },
  });
  api.activatePolicy.mockResolvedValue({
    policy: { id: "policy-1" },
    premiumIds: ["premium-1", "premium-2"],
  });
  const schedule: PremiumScheduleInput = {
    totalPremium: 1200,
    currency: "ETB",
    installmentCount: 2,
    firstDueDate: "2026-12-20",
    periodLabel: "Annual",
  };

  await expect(
    crmApiActions.transferVehicle("vehicle-1", {
      toCustomerId: "customer-2",
      transferDate: "2026-12-14",
    })
  ).resolves.toEqual({ ok: true, id: "vehicle-2", ids: ["vehicle-1", "vehicle-2"] });
  await expect(crmApiActions.activatePolicy("policy-1", schedule)).resolves.toEqual({
    ok: true,
    id: "policy-1",
    ids: ["premium-1", "premium-2"],
  });
});

test("uploads a document only when the picked file is present", async () => {
  await expect(crmApiActions.addCustomerDocument("customer-1", scanMeta)).resolves.toEqual({
    ok: false,
    error: "Choose the file again so it can be uploaded.",
  });
  expect(api.uploadCustomerDocument).not.toHaveBeenCalled();

  const file = new Blob(["pdf"]);
  api.uploadCustomerDocument.mockResolvedValue({ id: "document-1" });

  await expect(
    crmApiActions.addCustomerDocument("customer-1", { ...scanMeta, file })
  ).resolves.toEqual({ ok: true, id: "document-1" });
  expect(api.uploadCustomerDocument).toHaveBeenCalledWith("customer-1", {
    file,
    fileName: "id.pdf",
    purpose: "National ID scan",
  });
});

test("turns refusals and network failures into messages", async () => {
  api.setCustomerAccountStatus.mockRejectedValueOnce(
    new NestApiError({
      code: "AUTH_FORBIDDEN_PERMISSION",
      message: "Missing permission: customer:manage-status",
      status: 403,
    })
  );
  api.setCustomerAccountStatus.mockRejectedValueOnce(new TypeError("fetch failed"));

  await expect(
    crmApiActions.setCustomerAccountStatus("customer-1", "Suspended")
  ).resolves.toEqual({ ok: false, error: "Missing permission: customer:manage-status" });
  await expect(
    crmApiActions.setCustomerAccountStatus("customer-1", "Suspended")
  ).resolves.toEqual({
    ok: false,
    error: "Cannot reach the AcciSure server. Check the connection and try again.",
  });
});

test("knows which context actions are CRM actions", () => {
  expect(isCrmAction("activatePolicy")).toBe(true);
  expect(isCrmAction("renewPolicy")).toBe(true);
  expect(isCrmAction("createAccident")).toBe(true);
  expect(isCrmAction("addAccidentAttachment")).toBe(true);
  expect(isCrmAction("createClaim")).toBe(true);
  expect(isCrmAction("addClaimAttachment")).toBe(true);
  expect(isCrmAction("recordClaimEvaluation")).toBe(true);
  expect(isCrmAction("recordClaimReview")).toBe(true);
  expect(isCrmAction("assignClaimOfficer")).toBe(true);
  expect(isCrmAction("recordClaimDecision")).toBe(true);
  expect(isCrmAction("appealRejectedClaim")).toBe(true);
  expect(isCrmAction("syncInsuranceCompanies")).toBe(false);
});

test("registers accidents and uploads evidence only with a file and a known category", async () => {
  accidentsApi.createAccident.mockResolvedValue({ id: "accident-1" });
  await expect(
    crmApiActions.createAccident({
      reportingCustomerId: "customer-1",
      accidentDate: "2026-12-10",
      accidentTime: "08:30",
      location: "Bole Road",
      region: "Addis Ababa",
      city: "Addis Ababa",
      roadDescription: "",
      accidentType: "Rear-End Collision",
      description: "Rear bumper damage at the junction.",
      driver: { name: "Abebe Kebede" },
      involvedVehicles: [{ registrationNumber: "AA-3-12345" }],
      anotherPartyInvolved: false,
    })
  ).resolves.toEqual({ ok: true, id: "accident-1" });

  const evidence = {
    fileName: "scene.jpg",
    fileType: "image/jpeg",
    sizeBytes: 4,
    category: "Damage photographs",
    storageRef: "file-1",
  };
  const file = new Blob(["jpeg"]);
  await expect(crmApiActions.addAccidentAttachment("accident-1", evidence)).resolves.toEqual({
    ok: false,
    error: "Choose the file again so it can be uploaded.",
  });
  await expect(
    crmApiActions.addAccidentAttachment("accident-1", { ...evidence, file, category: "Receipts" })
  ).resolves.toEqual({ ok: false, error: "Choose a document category." });
  expect(accidentsApi.uploadAccidentAttachment).not.toHaveBeenCalled();

  accidentsApi.uploadAccidentAttachment.mockResolvedValue({ id: "attachment-1" });
  await expect(
    crmApiActions.addAccidentAttachment("accident-1", { ...evidence, file })
  ).resolves.toEqual({ ok: true, id: "attachment-1" });
  expect(accidentsApi.uploadAccidentAttachment).toHaveBeenCalledWith("accident-1", {
    file,
    fileName: "scene.jpg",
    category: "Damage photographs",
  });
});

test("registers a claim and uploads a document only with a file and a known category", async () => {
  claimsApi.createClaim.mockResolvedValue({ id: "clm-1" });
  await expect(
    crmApiActions.createClaim({
      accidentId: "acc-1",
      policyId: "pol-1",
      vehicleId: "veh-1",
      submittedAt: "2026-06-02",
      description: "Rear bumper damage after a reviewed accident.",
      damageType: "Rear-End Collision",
    })
  ).resolves.toEqual({ ok: true, id: "clm-1" });

  await expect(
    crmApiActions.addClaimAttachment("clm-1", {
      fileName: "bumper.jpg",
      fileType: "image/jpeg",
      sizeBytes: 3,
      category: "Damage photographs",
      storageRef: "local://x",
    })
  ).resolves.toEqual({ ok: false, error: "Choose the file again so it can be uploaded." });

  const file = new Blob(["jpeg"]);
  claimsApi.uploadClaimAttachment.mockResolvedValue({ id: "att-1" });
  await expect(
    crmApiActions.addClaimAttachment("clm-1", {
      fileName: "bumper.jpg",
      fileType: "image/jpeg",
      sizeBytes: 3,
      category: "Damage photographs",
      storageRef: "local://x",
      file,
    })
  ).resolves.toEqual({ ok: true, id: "att-1" });
});
