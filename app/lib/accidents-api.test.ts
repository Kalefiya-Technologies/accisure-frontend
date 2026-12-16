import { beforeEach, describe, expect, it, vi } from "vitest";

const nest = vi.hoisted(() => ({
  nestFetch: vi.fn(),
  nestFetchBlob: vi.fn(),
}));

vi.mock("@/app/lib/nest-fetch", () => nest);

import {
  createAccident,
  createAccidentCategory,
  downloadAccidentAttachment,
  fetchAccidentHistory,
  listAccidentCategories,
  mapAccident,
  setAccidentCategoryActive,
  setAccidentStatus,
  updateAccident,
  uploadAccidentAttachment,
  type NestAccident,
  type NestAttachment,
} from "./accidents-api";

const STAMP = "2026-12-14T09:00:00.000Z";

const attachment: NestAttachment = {
  id: "att-1",
  accidentId: "acc-1",
  category: "SCENE_PHOTO",
  fileName: "scene.jpg",
  mimeType: "image/jpeg",
  sizeBytes: 2048,
  sha256: "a".repeat(64),
  uploadedById: "u-1",
  uploadedAt: STAMP,
  downloadPath: "/api/v1/company/accident-attachments/att-1/download",
  possibleReuse: [{ accidentId: "acc-0", referenceNumber: "ACC-2026-00000" }],
};

const owned: NestAccident = {
  access: "OWNER",
  id: "acc-1",
  referenceNumber: "ACC-2026-00001",
  accidentDate: "2026-12-10",
  accidentTime: "08:30",
  location: "Bole Road",
  region: "Addis Ababa",
  city: "Addis Ababa",
  roadDescription: "",
  categoryName: "Rear-End Collision",
  description: "Rear bumper damage at the junction.",
  weatherConditions: null,
  roadConditions: "Wet",
  reportingCustomerId: "c-1",
  reportingChannel: "PHONE",
  reporterRelationship: null,
  policeReportRef: null,
  anotherPartyInvolved: true,
  latitude: null,
  longitude: null,
  status: "ADDITIONAL_INFO_REQUIRED",
  driver: { name: "Abebe Kebede", phone: "+251911000099", licenseNumber: null, notes: null },
  otherParties: [],
  witnesses: [{ name: "Sara", phone: null, licenseNumber: null, notes: null }],
  vehicles: [{ id: "av-1", registrationNumber: "AA-3-12345", vehicleId: "v-1", notes: null }],
  attachments: [attachment],
  createdById: "u-1",
  updatedById: "u-2",
  createdAt: STAMP,
  updatedAt: STAMP,
};

const linked: NestAccident = {
  access: "INVOLVED",
  id: "acc-9",
  referenceNumber: "ACC-2026-00009",
  accidentDate: "2026-12-10",
  accidentTime: "08:30",
  location: "Bole Road",
  region: "Addis Ababa",
  city: "Addis Ababa",
  categoryName: "Rear-End Collision",
  policeReportRef: "TP-77",
  status: "UNDER_REVIEW",
  createdAt: STAMP,
  driver: { name: "Insured elsewhere" },
  otherParties: [{ name: "Insured elsewhere" }],
  vehicles: [
    { registrationNumber: "Other vehicle", detailsWithheld: true },
    {
      registrationNumber: "AA-2-22222",
      vehicle: { id: "v-7", registrationNumber: "AA-2-22222", make: "Toyota", model: "Vitz" },
      customer: { id: "c-7", name: "Hanna Bekele" },
      policy: { id: "p-7", policyNumber: "POL-2026-00007" },
    },
  ],
};

function sentBody(call = 0) {
  return JSON.parse(String(nest.nestFetch.mock.calls[call][1].body));
}

beforeEach(() => {
  nest.nestFetch.mockReset();
  nest.nestFetchBlob.mockReset();
});

describe("mapAccident", () => {
  it("maps an owner report to the screen labels", () => {
    const accident = mapAccident(owned);

    expect(accident).toMatchObject({
      access: "Owner",
      status: "Additional Information Required",
      reportingChannel: "Phone",
      accidentType: "Rear-End Collision",
      roadConditions: "Wet",
      createdBy: "u-1",
      updatedBy: "u-2",
      involvedVehicles: [{ registrationNumber: "AA-3-12345", vehicleId: "v-1" }],
    });
    expect(accident.weatherConditions).toBeUndefined();
    expect(accident.latitude).toBeUndefined();
    expect(accident.driver).toEqual({ name: "Abebe Kebede", phone: "+251911000099" });
    expect(accident.attachments).toEqual([
      {
        id: "att-1",
        fileName: "scene.jpg",
        fileType: "image/jpeg",
        sizeBytes: 2048,
        category: "Accident scene photographs",
        storageRef: "/api/v1/company/accident-attachments/att-1/download",
        uploadedBy: "u-1",
        uploadedAt: STAMP,
        possibleReuse: [{ accidentId: "acc-0", referenceNumber: "ACC-2026-00000" }],
      },
    ]);
  });

  it("maps a linked report without the owner's private fields", () => {
    const accident = mapAccident(linked);

    expect(accident).toMatchObject({
      access: "Involved",
      status: "Under Review",
      reportingCustomerId: "",
      description: "",
      witnesses: [],
      attachments: [],
      anotherPartyInvolved: false,
      policeReportRef: "TP-77",
      driver: { name: "Insured elsewhere" },
    });
    expect(accident.involvedVehicles).toEqual([
      { registrationNumber: "Other vehicle", detailsWithheld: true },
      {
        registrationNumber: "AA-2-22222",
        vehicleId: "v-7",
        ownerCustomerId: "c-7",
        policyId: "p-7",
        policyNumber: "POL-2026-00007",
      },
    ]);
  });
});

describe("accident requests", () => {
  const input = {
    reportingCustomerId: "c-1",
    accidentDate: "2026-12-10",
    accidentTime: "08:30",
    location: "Bole Road",
    region: "Addis Ababa",
    city: "Addis Ababa",
    roadDescription: " ",
    accidentType: "Rear-End Collision",
    description: "Rear bumper damage at the junction.",
    driver: { name: "Abebe Kebede", phone: "" },
    involvedVehicles: [
      { registrationNumber: "AA-3-12345", vehicleId: "v-1", ownerCustomerId: "c-1" },
    ],
    anotherPartyInvolved: false,
  };

  it("creates with server codes and without browser-only fields", async () => {
    nest.nestFetch.mockResolvedValue(owned);

    await expect(createAccident(input)).resolves.toMatchObject({ id: "acc-1", access: "Owner" });
    expect(nest.nestFetch.mock.calls[0][0]).toBe("/api/v1/company/accidents");
    expect(nest.nestFetch.mock.calls[0][1].method).toBe("POST");
    expect(sentBody()).toEqual({
      accidentDate: "2026-12-10",
      accidentTime: "08:30",
      location: "Bole Road",
      region: "Addis Ababa",
      city: "Addis Ababa",
      categoryName: "Rear-End Collision",
      description: "Rear bumper damage at the junction.",
      reportingCustomerId: "c-1",
      reportingChannel: "WALK_IN",
      anotherPartyInvolved: false,
      driver: { name: "Abebe Kebede" },
      vehicles: [{ registrationNumber: "AA-3-12345", vehicleId: "v-1" }],
    });
  });

  it("updates only the fields it was given and clears emptied ones", async () => {
    nest.nestFetch.mockResolvedValue(owned);

    await updateAccident("acc-1", {
      location: "CMC Road",
      policeReportRef: "",
      latitude: undefined,
      reportingChannel: "Email",
    });

    expect(nest.nestFetch.mock.calls[0][0]).toBe("/api/v1/company/accidents/acc-1");
    expect(nest.nestFetch.mock.calls[0][1].method).toBe("PATCH");
    expect(sentBody()).toEqual({
      location: "CMC Road",
      policeReportRef: null,
      latitude: null,
      reportingChannel: "EMAIL",
    });
  });

  it("changes status with a trimmed note", async () => {
    nest.nestFetch.mockResolvedValue(owned);

    await setAccidentStatus("acc-1", "Additional Information Required", "  Need the police report ");
    await setAccidentStatus("acc-1", "Under Review", "   ");

    expect(nest.nestFetch.mock.calls[0][0]).toBe("/api/v1/company/accidents/acc-1/status");
    expect(sentBody(0)).toEqual({
      status: "ADDITIONAL_INFO_REQUIRED",
      note: "Need the police report",
    });
    expect(sentBody(1)).toEqual({ status: "UNDER_REVIEW" });
  });

  it("uploads the picked file with the category code", async () => {
    nest.nestFetch.mockResolvedValue(attachment);
    const file = new Blob(["jpeg"], { type: "image/jpeg" });

    await expect(
      uploadAccidentAttachment("acc-1", {
        file,
        fileName: "scene.jpg",
        category: "Damage photographs",
      })
    ).resolves.toMatchObject({ id: "att-1", category: "Accident scene photographs" });

    const [path, init] = nest.nestFetch.mock.calls[0];
    expect(path).toBe("/api/v1/company/accidents/acc-1/attachments");
    expect(init.method).toBe("POST");
    const form = init.body as FormData;
    expect(form.get("category")).toBe("DAMAGE_PHOTO");
    expect((form.get("file") as File).name).toBe("scene.jpg");
  });

  it("downloads only accident attachment paths", async () => {
    const blob = new Blob(["jpeg"]);
    nest.nestFetchBlob.mockResolvedValue(blob);

    await expect(
      downloadAccidentAttachment("/api/v1/company/accident-attachments/att-1/download")
    ).resolves.toBe(blob);
    await expect(
      downloadAccidentAttachment("/api/v1/company/documents/d-1/download")
    ).rejects.toThrow("This file is not stored on the server.");
    expect(nest.nestFetchBlob).toHaveBeenCalledTimes(1);
  });

  it("reads and changes categories and history", async () => {
    nest.nestFetch.mockResolvedValue([]);

    await listAccidentCategories();
    await createAccidentCategory("Animal Collision");
    await setAccidentCategoryActive("cat-1", false);
    await fetchAccidentHistory("acc-1");

    expect(
      nest.nestFetch.mock.calls.map(([path, init]) => [path, init?.method ?? "GET"])
    ).toEqual([
      ["/api/v1/company/accident-categories", "GET"],
      ["/api/v1/company/accident-categories", "POST"],
      ["/api/v1/company/accident-categories/cat-1", "PATCH"],
      ["/api/v1/company/accidents/acc-1/history", "GET"],
    ]);
    expect(sentBody(1)).toEqual({ name: "Animal Collision" });
    expect(sentBody(2)).toEqual({ active: false });
  });
});
