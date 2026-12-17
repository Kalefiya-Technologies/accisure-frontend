import { describe, expect, it } from "vitest";
import {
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

  it("parses optional GPS coordinates", () => {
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
});
