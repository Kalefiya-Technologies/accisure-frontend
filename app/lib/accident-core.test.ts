import { describe, expect, it } from "vitest";
import {
  addAccidentAttachment,
  createAccident,
  listReviewedAccidents,
  updateAccident,
  type AccidentCreateInput,
} from "./insurance-ops-core";
import { createInsuranceOpsSeed } from "./insurance-ops-seed";
import type { Customer, OpsActor } from "./insurance-ops-types";

const actor: OpsActor = {
  accountId: "staff-1",
  name: "Staff User",
  permissions: ["accident:create", "accident:edit"],
};

const reporter: Customer = {
  id: "c1",
  firstName: "Hanna",
  lastName: "Bekele",
  email: "hanna@example.com",
  phone: "+251911000001",
  address: "Bole",
  region: "Addis Ababa",
  city: "Addis Ababa",
  identificationType: "National ID",
  identificationNumber: "FAN-1",
  verificationStatus: "Verified",
  accountStatus: "Active",
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

const input: AccidentCreateInput = {
  reportingCustomerId: "c1",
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
};

function withReporter() {
  return { ...createInsuranceOpsSeed(), customers: [reporter] };
}

describe("browser accident records", () => {
  it("stores the reporting channel and keeps it on edits that leave it out", () => {
    const created = createAccident(withReporter(), actor, {
      ...input,
      reportingChannel: "Phone",
    });
    expect(created.result.ok).toBe(true);
    expect(created.state.accidents[0].reportingChannel).toBe("Phone");

    const updated = updateAccident(
      created.state,
      actor,
      created.state.accidents[0].id,
      { location: "CMC Road" }
    );
    expect(updated.result.ok).toBe(true);
    expect(updated.state.accidents[0]).toMatchObject({
      location: "CMC Road",
      reportingChannel: "Phone",
    });
  });

  it("keeps the picked file out of stored attachment metadata", () => {
    const created = createAccident(withReporter(), actor, input);
    const added = addAccidentAttachment(
      created.state,
      actor,
      created.state.accidents[0].id,
      {
        fileName: "scene.jpg",
        fileType: "image/jpeg",
        sizeBytes: 4,
        category: "Accident scene photographs",
        storageRef: "file-1",
        file: new Blob(["jpeg"]),
      }
    );

    expect(added.result.ok).toBe(true);
    expect(added.state.accidents[0].attachments[0]).not.toHaveProperty("file");
  });

  it("offers only the company's own reviewed reports for claims", () => {
    const created = createAccident(withReporter(), actor, input);
    const own = { ...created.state.accidents[0], status: "Reviewed" as const };
    const shared = { ...own, id: "accident-shared", access: "Involved" as const };

    expect(
      listReviewedAccidents({ ...created.state, accidents: [own, shared] }).map(
        (accident) => accident.id
      )
    ).toEqual([own.id]);
  });
});
