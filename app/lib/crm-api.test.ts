import { beforeEach, describe, expect, it, vi } from "vitest";

const nest = vi.hoisted(() => ({
  nestFetch: vi.fn(),
  nestFetchBlob: vi.fn(),
}));

vi.mock("@/app/lib/nest-fetch", () => nest);

import {
  activatePolicy,
  createCustomer,
  createPolicy,
  createPremiumRule,
  downloadCustomerDocument,
  fetchCrmSnapshot,
  renewPolicy,
  uploadCustomerDocument,
} from "./crm-api";

const STAMP = "2026-12-01T00:00:00.000Z";

const nestCustomer = {
  id: "c-1",
  insurerId: "co-1",
  firstName: "Abel",
  lastName: "Kebede",
  email: "abel@example.com",
  phone: "+251911000001",
  address: "Bole",
  region: "Addis Ababa",
  city: "Addis Ababa",
  identificationType: "DRIVER_LICENSE",
  identificationNumber: "DL-1",
  verificationStatus: "MORE_INFO_REQUESTED",
  accountStatus: "SUSPENDED",
  createdAt: STAMP,
  updatedAt: STAMP,
};

const nestPolicy = {
  id: "p-1",
  policyNumber: "POL-2026-00001",
  customerId: "c-1",
  vehicleId: "v-1",
  insuranceCompanyId: "co-1",
  productType: "THIRD_PARTY",
  coverageDetails: "Third party liability",
  sumInsured: 100000,
  deductible: 0,
  currency: "ETB",
  startDate: "2026-01-01",
  endDate: "2026-12-31",
  status: "PENDING",
  createdAt: STAMP,
  updatedAt: STAMP,
};

const nestDocument = {
  id: "d-1",
  customerId: "c-1",
  fileName: "id.pdf",
  fileType: "application/pdf",
  sizeBytes: 8,
  sha256: "a".repeat(64),
  purpose: "National ID",
  downloadPath: "/api/v1/company/documents/d-1/download",
  uploadedBy: "officer@example.com",
  uploadedAt: STAMP,
};

function sentBody(call = 0) {
  return JSON.parse(String(nest.nestFetch.mock.calls[call][1].body));
}

beforeEach(() => {
  nest.nestFetch.mockReset();
  nest.nestFetchBlob.mockReset();
});

describe("fetchCrmSnapshot", () => {
  it("maps server enums and list names to the frontend state", async () => {
    nest.nestFetch.mockResolvedValue({
      company: { id: "co-1", name: "Nile Insurance" },
      customers: [nestCustomer],
      vehicles: [
        {
          id: "v-1",
          insurerId: "co-1",
          customerId: "c-1",
          registrationNumber: "AA-3-12345",
          make: "Toyota",
          model: "Vitz",
          year: 2018,
          color: "White",
          vehicleType: "COMMERCIAL",
          ownershipStartDate: "2026-01-01",
          verificationStatus: "VERIFIED",
          status: "DISPOSED",
          createdAt: STAMP,
          updatedAt: STAMP,
        },
      ],
      policies: [nestPolicy],
      premiums: [
        {
          id: "pr-1",
          policyId: "p-1",
          customerId: "c-1",
          invoiceNumber: "POL-2026-00001-INV-001",
          dueDate: "2026-01-31",
          amount: 1200,
          currency: "ETB",
          periodLabel: "Year 1",
          status: "OVERDUE",
          createdAt: STAMP,
          updatedAt: STAMP,
        },
      ],
      payments: [
        {
          id: "pay-1",
          premiumId: "pr-1",
          amount: 200,
          currency: "ETB",
          paymentReference: "TT-1",
          paidDate: "2026-01-15",
          recordedBy: "u-1",
          createdAt: STAMP,
        },
      ],
      documents: [nestDocument],
      verifications: [
        {
          id: "ver-1",
          customerId: "c-1",
          decision: "REQUEST_MORE_INFO",
          note: "Scan is blurry",
          staffAccountId: "u-1",
          staffName: "officer@example.com",
          createdAt: STAMP,
        },
      ],
      activityEvents: [
        {
          id: "a-1",
          entityType: "premium-rule",
          entityId: "r-1",
          action: "created",
          summary: "Rule created",
          actorAccountId: "u-1",
          actorName: "underwriter@example.com",
          createdAt: STAMP,
        },
      ],
      accidents: [],
      claims: [],
    });

    const crm = await fetchCrmSnapshot();

    expect(nest.nestFetch).toHaveBeenCalledWith("/api/v1/company/crm-snapshot");
    expect(crm.company).toEqual({ id: "co-1", name: "Nile Insurance" });
    expect(crm.customers[0]).toMatchObject({
      identificationType: "Driver License",
      verificationStatus: "More info requested",
      accountStatus: "Suspended",
    });
    expect(crm.vehicles[0]).toMatchObject({
      vehicleType: "Commercial",
      verificationStatus: "Verified",
      status: "Disposed",
    });
    expect(crm.policies[0]).toMatchObject({
      productType: "Third-party",
      status: "Pending",
      currency: "ETB",
      insuranceCompanyId: "co-1",
    });
    expect(crm.premiums[0].status).toBe("Overdue");
    expect(crm.accidents).toEqual([]);
    expect(crm.claims).toEqual([]);
    expect(crm.paymentTransactions.map((payment) => payment.id)).toEqual(["pay-1"]);
    expect(crm.documents[0].storageRef).toBe(nestDocument.downloadPath);
    expect(crm.verificationHistory[0].decision).toBe("Request more info");
    expect(crm.activityEvents[0].meta).toEqual({ insurerId: "co-1" });
  });
});

describe("CRM mutations", () => {
  it("sends server enum codes and the duplicate review, never the insurer", async () => {
    nest.nestFetch.mockResolvedValue(nestCustomer);

    const created = await createCustomer(
      {
        insurerId: "co-9",
        firstName: "Abel",
        lastName: "Kebede",
        email: "abel@example.com",
        phone: "+251911000001",
        address: "Bole",
        region: "Addis Ababa",
        city: "Addis Ababa",
        identificationType: "Driver License",
        identificationNumber: "DL-1",
      },
      { acknowledgeDuplicates: true, reviewedDuplicateIds: ["c-0"] }
    );

    expect(created.identificationType).toBe("Driver License");
    expect(nest.nestFetch.mock.calls[0][0]).toBe("/api/v1/company/customers");
    expect(nest.nestFetch.mock.calls[0][1].method).toBe("POST");
    expect(sentBody()).toEqual({
      firstName: "Abel",
      lastName: "Kebede",
      email: "abel@example.com",
      phone: "+251911000001",
      address: "Bole",
      region: "Addis Ababa",
      city: "Addis Ababa",
      identificationType: "DRIVER_LICENSE",
      identificationNumber: "DL-1",
      acknowledgeDuplicates: true,
      reviewedDuplicateIds: ["c-0"],
    });
  });

  it("leaves the policy number and insurer to the server", async () => {
    nest.nestFetch.mockResolvedValue(nestPolicy);

    await createPolicy({
      policyNumber: "LOCAL-1",
      customerId: "c-1",
      vehicleId: "v-1",
      insuranceCompanyId: "co-1",
      productType: "Comprehensive",
      coverageDetails: "Own damage and third party",
      sumInsured: 500000,
      deductible: 5000,
      startDate: "2026-02-01",
      endDate: "2027-01-31",
    });

    expect(sentBody()).toEqual({
      customerId: "c-1",
      vehicleId: "v-1",
      productType: "COMPREHENSIVE",
      coverageDetails: "Own damage and third party",
      sumInsured: 500000,
      deductible: 5000,
      startDate: "2026-02-01",
      endDate: "2027-01-31",
    });
  });

  it("returns the activated policy and the new invoice ids", async () => {
    nest.nestFetch.mockResolvedValue({
      policy: { ...nestPolicy, status: "ACTIVE" },
      premiumIds: ["pr-1", "pr-2"],
    });

    const activated = await activatePolicy("p-1", {
      totalPremium: 2400,
      currency: "ETB",
      installmentCount: 2,
      firstDueDate: "2026-02-01",
      periodLabel: "Year 1",
    });

    expect(nest.nestFetch.mock.calls[0][0]).toBe("/api/v1/company/policies/p-1/activate");
    expect(activated.policy.status).toBe("Active");
    expect(activated.premiumIds).toEqual(["pr-1", "pr-2"]);
  });

  it("posts a policy renewal and maps the new draft", async () => {
    nest.nestFetch.mockResolvedValue({
      ...nestPolicy,
      id: "p-2",
      policyNumber: "POL-2026-00002",
      status: "DRAFT",
      startDate: "2027-01-01",
      endDate: "2027-12-31",
      renewedFromPolicyId: "p-1",
    });

    const renewed = await renewPolicy("p-1");

    expect(nest.nestFetch.mock.calls[0][0]).toBe("/api/v1/company/policies/p-1/renew");
    expect(renewed).toMatchObject({
      id: "p-2",
      status: "Draft",
      renewedFromPolicyId: "p-1",
    });
  });

  it("converts premium rule text fields to numbers and codes", async () => {
    nest.nestFetch.mockResolvedValue({
      id: "r-1",
      insurerId: "co-1",
      name: "Private comprehensive",
      productType: "Motor",
      coverageType: "Comprehensive",
      vehicleCategory: "Private",
      vehicleUsage: "",
      version: "1",
      effectiveDate: "2026-01-01",
      effectiveEndDate: "",
      baseRate: "2.5",
      rateType: "PERCENTAGE",
      deductible: "5000",
      deductibleType: "FIXED_AMOUNT",
      riskLoading: "",
      discountConditions: "",
      minimumPremium: "",
      maximumPremium: "",
      description: "",
      status: "PENDING_APPROVAL",
      approvedBy: "",
      approvedAt: "",
      createdBy: "u-1",
      createdAt: STAMP,
      updatedAt: STAMP,
    });

    const rule = await createPremiumRule({
      name: " Private comprehensive ",
      productType: "Motor",
      coverageType: "Comprehensive",
      vehicleCategory: "Private",
      vehicleUsage: "",
      effectiveDate: "2026-01-01",
      effectiveEndDate: "",
      baseRate: "2.5",
      rateType: "Percentage",
      deductible: "5,000",
      deductibleType: "Fixed amount",
      riskLoading: "",
      discountConditions: "",
      minimumPremium: "",
      maximumPremium: "",
      description: "",
    });

    expect(sentBody()).toEqual({
      name: "Private comprehensive",
      productType: "Motor",
      coverageType: "Comprehensive",
      vehicleCategory: "Private",
      effectiveDate: "2026-01-01",
      baseRate: 2.5,
      rateType: "PERCENTAGE",
      deductible: 5000,
      deductibleType: "FIXED_AMOUNT",
    });
    expect(rule).toMatchObject({
      status: "Pending Approval",
      rateType: "Percentage",
      deductibleType: "Fixed amount",
    });
  });

  it("uploads the file as multipart form data", async () => {
    nest.nestFetch.mockResolvedValue(nestDocument);
    const file = new Blob(["%PDF-1.4"], { type: "application/pdf" });

    const document = await uploadCustomerDocument("c-1", {
      file,
      fileName: "id.pdf",
      purpose: "National ID",
      vehicleId: "v-1",
    });

    const [path, init] = nest.nestFetch.mock.calls[0];
    expect(path).toBe("/api/v1/company/customers/c-1/documents");
    const form = init.body as FormData;
    expect(form.get("purpose")).toBe("National ID");
    expect(form.get("vehicleId")).toBe("v-1");
    expect(form.has("policyId")).toBe(false);
    expect((form.get("file") as File).name).toBe("id.pdf");
    expect(document.storageRef).toBe(nestDocument.downloadPath);
  });

  it("downloads only stored company documents", async () => {
    nest.nestFetchBlob.mockResolvedValue(new Blob(["x"]));

    await downloadCustomerDocument(nestDocument.downloadPath);
    expect(nest.nestFetchBlob).toHaveBeenCalledWith(nestDocument.downloadPath);
    await expect(downloadCustomerDocument("local://identification/id.pdf")).rejects.toThrow(
      "This document is not stored on the server."
    );
  });
});
