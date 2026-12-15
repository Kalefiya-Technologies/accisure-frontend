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
  expect(isCrmAction("createAccident")).toBe(false);
  expect(isCrmAction("syncInsuranceCompanies")).toBe(false);
});
