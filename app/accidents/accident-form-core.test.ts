import { describe, expect, it } from "vitest";
import type { Accident } from "@/app/lib/insurance-ops-types";
import {
  accidentToFormValues,
  accidentTypeSelectOptions,
  emptyAccidentFormValues,
  parseOptionalCoord,
  toAccidentCreatePayload,
} from "./accident-form-core";

describe("accident form payload", () => {
  it("rejects a short description and missing vehicle", () => {
    expect(
      toAccidentCreatePayload(
        emptyAccidentFormValues({
          reportingCustomerId: "c1",
          accidentDate: "2026-12-01",
          accidentTime: "09:30",
          location: "Bole Road",
          region: "Addis Ababa",
          city: "Addis Ababa",
          accidentType: "Rear-End Collision",
          description: "too short",
          driverName: "Ada",
        })
      )
    ).toBe("Description must be at least 15 characters.");

    expect(
      toAccidentCreatePayload(
        emptyAccidentFormValues({
          reportingCustomerId: "c1",
          accidentDate: "2026-12-01",
          accidentTime: "09:30",
          location: "Bole Road",
          region: "Addis Ababa",
          city: "Addis Ababa",
          accidentType: "Rear-End Collision",
          description: "Rear bumper damage after a stop at the junction.",
          driverName: "Ada",
        })
      )
    ).toBe("At least one vehicle registration number is required.");
  });

  it("requires pinned GPS coordinates with the accident location", () => {
    expect(
      toAccidentCreatePayload(
        emptyAccidentFormValues({
          reportingCustomerId: "c1",
          accidentDate: "2026-12-01",
          accidentTime: "09:30",
          location: "Bole Road",
          region: "Addis Ababa",
          city: "Addis Ababa",
          accidentType: "Rear-End Collision",
          description: "Rear bumper damage after a stop at the junction.",
          driverName: "Ada Lemma",
          vehicleRegistration: "AA-1234",
        })
      )
    ).toBe(
      "Pin the accident location on the map so latitude and longitude are saved."
    );
  });

  it("saves pinned GPS coordinates with the accident location", () => {
    expect(parseOptionalCoord("")).toBeUndefined();
    expect(parseOptionalCoord("9.03")).toBe(9.03);
    expect(parseOptionalCoord("east")).toBe("invalid");

    const payload = toAccidentCreatePayload(
      emptyAccidentFormValues({
        reportingCustomerId: "c1",
        accidentDate: "2026-12-01",
        accidentTime: "09:30",
        location: "Bole Road",
        region: "Addis Ababa",
        city: "Addis Ababa",
        accidentType: "Rear-End Collision",
        description: "Rear bumper damage after a stop at the junction.",
        driverName: "Ada Lemma",
        vehicleRegistration: "AA-1234",
        latitude: "9.03",
        longitude: "38.74",
      })
    );
    expect(payload).toMatchObject({
      reportingCustomerId: "c1",
      latitude: 9.03,
      longitude: 38.74,
    });
  });

  it("rejects out-of-range GPS", () => {
    expect(
      toAccidentCreatePayload(
        emptyAccidentFormValues({
          reportingCustomerId: "c1",
          accidentDate: "2026-12-01",
          accidentTime: "09:30",
          location: "Bole Road",
          region: "Addis Ababa",
          city: "Addis Ababa",
          accidentType: "Rear-End Collision",
          description: "Rear bumper damage after a stop at the junction.",
          driverName: "Ada Lemma",
          vehicleRegistration: "AA-1234",
          latitude: "95",
          longitude: "38.74",
        })
      )
    ).toBe("Latitude must be between -90 and 90.");
  });
});

describe("accident form edits and categories", () => {
  const saved: Accident = {
    id: "accident-1",
    referenceNumber: "ACC-2026-00001",
    accidentDate: "2026-12-10",
    accidentTime: "08:30",
    location: "Bole Road",
    region: "Addis Ababa",
    city: "Addis Ababa",
    roadDescription: "",
    accidentType: "Rear-End Collision",
    description: "Rear bumper damage at the junction.",
    reportingCustomerId: "c1",
    reportingChannel: "Phone",
    driver: { name: "Abebe Kebede", notes: "Shaken but unhurt" },
    otherParties: [],
    witnesses: [],
    involvedVehicles: [
      { registrationNumber: "AA-3-12345", vehicleId: "v1", notes: "Front bumper" },
      { registrationNumber: "AA-2-22222", notes: "Rear door" },
    ],
    anotherPartyInvolved: true,
    latitude: 9.03,
    longitude: 38.74,
    status: "Submitted",
    attachments: [],
    createdBy: "u-1",
    updatedBy: "u-1",
    createdAt: "2026-12-14T09:00:00.000Z",
    updatedAt: "2026-12-14T09:00:00.000Z",
  };

  it("keeps the channel, extra vehicles and notes when a report is edited", () => {
    expect(emptyAccidentFormValues().reportingChannel).toBe("Walk-in");
    const values = accidentToFormValues(saved);
    expect(values.reportingChannel).toBe("Phone");

    expect(
      toAccidentCreatePayload({ ...values, location: "CMC Road" }, saved)
    ).toMatchObject({
      reportingChannel: "Phone",
      location: "CMC Road",
      driver: { name: "Abebe Kebede", notes: "Shaken but unhurt" },
      involvedVehicles: [
        { registrationNumber: "AA-3-12345", vehicleId: "v1", notes: "Front bumper" },
        { registrationNumber: "AA-2-22222", notes: "Rear door" },
      ],
    });
  });

  it("offers active categories and keeps the one a report was saved with", () => {
    const categories = [
      { name: "Rear-End Collision", active: true },
      { name: "Animal Collision", active: false },
    ];

    expect(accidentTypeSelectOptions(categories, "Animal Collision")).toEqual([
      { value: "", label: "Select accident type" },
      { value: "Rear-End Collision", label: "Rear-End Collision" },
      { value: "Animal Collision", label: "Animal Collision" },
    ]);
    expect(accidentTypeSelectOptions(categories)).toHaveLength(2);
  });
});
