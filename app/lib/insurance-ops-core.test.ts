import { describe, expect, it } from "vitest";
import {
  addCalendarMonths,
  findCustomerDuplicates,
  hasActiveOwnerConflict,
  isActiveOwnership,
  normalizeVin,
  samePhysicalIdentity,
} from "./insurance-ops-core";
import type { Customer, Vehicle } from "./insurance-ops-types";

describe("isActiveOwnership", () => {
  const base: Vehicle = {
    id: "v1",
    customerId: "c1",
    registrationNumber: "AA-1",
    make: "Toyota",
    model: "Corolla",
    year: 2020,
    color: "White",
    vehicleType: "Private",
    ownershipStartDate: "2026-01-01",
    verificationStatus: "Verified",
    status: "Active",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };

  it("treats start inclusive and end exclusive", () => {
    expect(isActiveOwnership(base, "2026-01-01")).toBe(true);
    expect(
      isActiveOwnership(
        { ...base, ownershipEndDate: "2026-10-15" },
        "2026-10-14"
      )
    ).toBe(true);
    expect(
      isActiveOwnership(
        { ...base, ownershipEndDate: "2026-10-15" },
        "2026-10-15"
      )
    ).toBe(false);
  });

  it("requires status Active", () => {
    expect(
      isActiveOwnership({ ...base, status: "Inactive" }, "2026-06-01")
    ).toBe(false);
  });

  it("rejects ownership that has not started", () => {
    expect(
      isActiveOwnership(
        { ...base, ownershipStartDate: "2027-01-01" },
        "2026-12-01"
      )
    ).toBe(false);
  });
});

describe("findCustomerDuplicates", () => {
  it("matches normalized email phone and id number", () => {
    const customers: Customer[] = [
      {
        id: "c1",
        firstName: "A",
        lastName: "B",
        email: "a@example.com",
        phone: "0911000000",
        address: "x",
        region: "y",
        city: "z",
        identificationType: "National ID",
        identificationNumber: "ID-1",
        verificationStatus: "Unverified",
        accountStatus: "Active",
        createdAt: "",
        updatedAt: "",
      },
    ];
    expect(
      findCustomerDuplicates(customers, {
        email: " A@Example.com ",
        phone: "0911000000",
        identificationNumber: "ID-1",
      })
    ).toHaveLength(1);
  });
});

describe("hasActiveOwnerConflict", () => {
  it("ignores blank VINs for VIN matching but flags plate conflicts", () => {
    const vehicles: Vehicle[] = [
      {
        id: "v1",
        customerId: "c1",
        registrationNumber: "AA-1",
        make: "T",
        model: "C",
        year: 2020,
        color: "W",
        vehicleType: "Private",
        ownershipStartDate: "2026-01-01",
        verificationStatus: "Verified",
        status: "Active",
        createdAt: "",
        updatedAt: "",
      },
    ];
    expect(
      hasActiveOwnerConflict(vehicles, { registrationNumber: "aa-1" })
    ).toBe(true);
    expect(normalizeVin(undefined)).toBeUndefined();
    expect(normalizeVin("  ")).toBeUndefined();
  });

  it("does not conflict on blank VINs when plates differ", () => {
    const vehicles: Vehicle[] = [
      {
        id: "v1",
        customerId: "c1",
        registrationNumber: "AA-1",
        vin: "  ",
        make: "T",
        model: "C",
        year: 2020,
        color: "W",
        vehicleType: "Private",
        ownershipStartDate: "2026-01-01",
        verificationStatus: "Verified",
        status: "Active",
        createdAt: "",
        updatedAt: "",
      },
    ];

    expect(
      hasActiveOwnerConflict(vehicles, {
        registrationNumber: "BB-2",
        vin: "",
      })
    ).toBe(false);
  });

  it("conflicts on a nonblank VIN when plates differ", () => {
    const vehicles: Vehicle[] = [
      {
        id: "v1",
        customerId: "c1",
        registrationNumber: "AA-1",
        vin: "vin-123",
        make: "T",
        model: "C",
        year: 2020,
        color: "W",
        vehicleType: "Private",
        ownershipStartDate: "2026-01-01",
        verificationStatus: "Verified",
        status: "Active",
        createdAt: "",
        updatedAt: "",
      },
    ];

    expect(
      hasActiveOwnerConflict(vehicles, {
        registrationNumber: "BB-2",
        vin: " VIN-123 ",
      })
    ).toBe(true);
  });
});

describe("samePhysicalIdentity", () => {
  it("matches normalized plates even when VINs differ", () => {
    expect(
      samePhysicalIdentity(
        { registrationNumber: " aa-1 ", vin: "VIN-1" },
        { registrationNumber: "AA-1", vin: "VIN-2" }
      )
    ).toBe(true);
  });

  it("matches nonblank normalized VINs even when plates differ", () => {
    expect(
      samePhysicalIdentity(
        { registrationNumber: "AA-1", vin: " vin-1 " },
        { registrationNumber: "BB-2", vin: "VIN-1" }
      )
    ).toBe(true);
  });

  it("does not match blank VINs when plates differ", () => {
    expect(
      samePhysicalIdentity(
        { registrationNumber: "AA-1", vin: " " },
        { registrationNumber: "BB-2" }
      )
    ).toBe(false);
  });
});

describe("addCalendarMonths", () => {
  it("steps date-only months", () => {
    expect(addCalendarMonths("2026-01-31", 1)).toBe("2026-02-28");
  });
});
