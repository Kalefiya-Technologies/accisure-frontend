import { labels, type CodeOf } from "@/app/lib/api-labels";
import type * as core from "@/app/lib/insurance-ops-core";
import type {
  Accident,
  AccidentAttachment,
  AccidentInvolvedVehicle,
  AccidentPerson,
  AccidentStatus,
  ActivityEvent,
  ReportingChannel,
} from "@/app/lib/insurance-ops-types";
import { nestFetch, nestFetchBlob } from "@/app/lib/nest-fetch";

const CRM = "/api/v1/company";

const ACCIDENT_STATUS = labels({
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under Review",
  ADDITIONAL_INFO_REQUIRED: "Additional Information Required",
  REVIEWED: "Reviewed",
  CLOSED: "Closed",
} as const satisfies Record<string, AccidentStatus>);

const REPORTING_CHANNEL = labels({
  WALK_IN: "Walk-in",
  PHONE: "Phone",
  EMAIL: "Email",
  POLICE_NOTIFICATION: "Police notification",
  OTHER: "Other",
} as const satisfies Record<string, ReportingChannel>);

const ATTACHMENT_CATEGORY = labels({
  SCENE_PHOTO: "Accident scene photographs",
  DAMAGE_PHOTO: "Damage photographs",
  VIDEO: "Video",
  POLICE_REPORT: "Police reports",
  VEHICLE_REGISTRATION: "Vehicle registration",
  SUPPORTING_EVIDENCE: "Supporting evidence",
} as const);

export type AttachmentCategoryLabel = ReturnType<typeof ATTACHMENT_CATEGORY.label>;

export const ACCIDENT_ATTACHMENT_CATEGORIES: readonly AttachmentCategoryLabel[] = [
  "Accident scene photographs",
  "Damage photographs",
  "Video",
  "Police reports",
  "Vehicle registration",
  "Supporting evidence",
];

export function isAccidentAttachmentCategory(
  value: string
): value is AttachmentCategoryLabel {
  return (ACCIDENT_ATTACHMENT_CATEGORIES as readonly string[]).includes(value);
}

type NestPerson = {
  name: string;
  phone: string | null;
  licenseNumber: string | null;
  notes: string | null;
};

export type NestAttachment = {
  id: string;
  accidentId: string;
  category: CodeOf<typeof ATTACHMENT_CATEGORY>;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  uploadedById: string;
  uploadedAt: string;
  downloadPath: string;
  possibleReuse: { accidentId: string; referenceNumber: string }[];
};

type NestOwnedAccident = {
  access: "OWNER";
  id: string;
  referenceNumber: string;
  accidentDate: string;
  accidentTime: string;
  location: string;
  region: string;
  city: string;
  roadDescription: string;
  categoryName: string;
  description: string;
  weatherConditions: string | null;
  roadConditions: string | null;
  reportingCustomerId: string;
  reportingChannel: CodeOf<typeof REPORTING_CHANNEL>;
  reporterRelationship: string | null;
  policeReportRef: string | null;
  anotherPartyInvolved: boolean;
  latitude: number | null;
  longitude: number | null;
  status: CodeOf<typeof ACCIDENT_STATUS>;
  driver: NestPerson;
  otherParties: NestPerson[];
  witnesses: NestPerson[];
  vehicles: {
    id: string;
    registrationNumber: string;
    vehicleId: string | null;
    notes: string | null;
  }[];
  attachments: NestAttachment[];
  createdById: string;
  updatedById: string;
  createdAt: string;
  updatedAt: string;
};

type NestLinkedVehicle =
  | { registrationNumber: string; detailsWithheld: true }
  | {
      registrationNumber: string;
      vehicle: { id: string; registrationNumber: string; make: string; model: string };
      customer: { id: string; name: string };
      policy: { id: string; policyNumber: string };
    };

type NestLinkedAccident = {
  access: "INVOLVED";
  id: string;
  referenceNumber: string;
  accidentDate: string;
  accidentTime: string;
  location: string;
  region: string;
  city: string;
  categoryName: string;
  policeReportRef: string | null;
  status: CodeOf<typeof ACCIDENT_STATUS>;
  createdAt: string;
  driver: { name: string };
  otherParties: { name: string }[];
  vehicles: NestLinkedVehicle[];
};

export type NestAccident = NestOwnedAccident | NestLinkedAccident;

export type AccidentCategoryRow = { id: string; name: string; active: boolean };

function optional<T>(value: T | null): T | undefined {
  return value ?? undefined;
}

const text = (value?: string) => value?.trim() || undefined;

function mapPerson(person: NestPerson): AccidentPerson {
  return {
    name: person.name,
    phone: optional(person.phone),
    licenseNumber: optional(person.licenseNumber),
    notes: optional(person.notes),
  };
}

export function mapAttachment(row: NestAttachment): AccidentAttachment {
  return {
    id: row.id,
    fileName: row.fileName,
    fileType: row.mimeType,
    sizeBytes: row.sizeBytes,
    category: ATTACHMENT_CATEGORY.label(row.category),
    storageRef: row.downloadPath,
    uploadedBy: row.uploadedById,
    uploadedAt: row.uploadedAt,
    possibleReuse: row.possibleReuse,
  };
}

function mapLinkedVehicle(vehicle: NestLinkedVehicle): AccidentInvolvedVehicle {
  if ("detailsWithheld" in vehicle) {
    return { registrationNumber: vehicle.registrationNumber, detailsWithheld: true };
  }
  return {
    registrationNumber: vehicle.registrationNumber,
    vehicleId: vehicle.vehicle.id,
    ownerCustomerId: vehicle.customer.id,
    policyId: vehicle.policy.id,
    policyNumber: vehicle.policy.policyNumber,
  };
}

export function mapAccident(row: NestAccident): Accident {
  const shared = {
    id: row.id,
    referenceNumber: row.referenceNumber,
    accidentDate: row.accidentDate,
    accidentTime: row.accidentTime,
    location: row.location,
    region: row.region,
    city: row.city,
    accidentType: row.categoryName,
    policeReportRef: optional(row.policeReportRef),
    status: ACCIDENT_STATUS.label(row.status),
  };
  if (row.access === "INVOLVED") {
    return {
      ...shared,
      roadDescription: "",
      description: "",
      reportingCustomerId: "",
      driver: { name: row.driver.name },
      otherParties: row.otherParties.map((person) => ({ name: person.name })),
      witnesses: [],
      involvedVehicles: row.vehicles.map(mapLinkedVehicle),
      anotherPartyInvolved: false,
      attachments: [],
      createdBy: "",
      updatedBy: "",
      createdAt: row.createdAt,
      updatedAt: row.createdAt,
      access: "Involved",
    };
  }
  return {
    ...shared,
    roadDescription: row.roadDescription,
    description: row.description,
    weatherConditions: optional(row.weatherConditions),
    roadConditions: optional(row.roadConditions),
    reportingCustomerId: row.reportingCustomerId,
    reportingChannel: REPORTING_CHANNEL.label(row.reportingChannel),
    reporterRelationship: optional(row.reporterRelationship),
    driver: mapPerson(row.driver),
    otherParties: row.otherParties.map(mapPerson),
    witnesses: row.witnesses.map(mapPerson),
    involvedVehicles: row.vehicles.map((vehicle) => ({
      registrationNumber: vehicle.registrationNumber,
      vehicleId: optional(vehicle.vehicleId),
      notes: optional(vehicle.notes),
    })),
    anotherPartyInvolved: row.anotherPartyInvolved,
    latitude: optional(row.latitude),
    longitude: optional(row.longitude),
    attachments: row.attachments.map(mapAttachment),
    createdBy: row.createdById,
    updatedBy: row.updatedById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    access: "Owner",
  };
}

function send<T>(method: "POST" | "PATCH", path: string, body: unknown) {
  return nestFetch<T>(`${CRM}${path}`, { method, body: JSON.stringify(body) });
}

type AccidentInput = Parameters<typeof core.createAccident>[2];
type AccidentUpdate = Parameters<typeof core.updateAccident>[3];
type ClearableText =
  | "roadDescription"
  | "weatherConditions"
  | "roadConditions"
  | "policeReportRef";

function personBody(person: AccidentPerson) {
  return {
    name: person.name.trim(),
    phone: text(person.phone),
    licenseNumber: text(person.licenseNumber),
    notes: text(person.notes),
  };
}

function vehicleBody(vehicle: AccidentInvolvedVehicle) {
  return {
    registrationNumber: vehicle.registrationNumber.trim(),
    vehicleId: vehicle.vehicleId || undefined,
    notes: text(vehicle.notes),
  };
}

export async function createAccident(input: AccidentInput): Promise<Accident> {
  const saved = await send<NestAccident>("POST", "/accidents", {
    accidentDate: input.accidentDate,
    accidentTime: input.accidentTime,
    location: input.location.trim(),
    region: input.region.trim(),
    city: input.city.trim(),
    roadDescription: text(input.roadDescription),
    categoryName: input.accidentType,
    description: input.description.trim(),
    weatherConditions: text(input.weatherConditions),
    roadConditions: text(input.roadConditions),
    reportingCustomerId: input.reportingCustomerId,
    reportingChannel: REPORTING_CHANNEL.code(input.reportingChannel ?? "Walk-in"),
    policeReportRef: text(input.policeReportRef),
    anotherPartyInvolved: input.anotherPartyInvolved,
    latitude: input.latitude,
    longitude: input.longitude,
    driver: personBody(input.driver),
    otherParties: input.otherParties?.map(personBody),
    witnesses: input.witnesses?.map(personBody),
    vehicles: input.involvedVehicles.map(vehicleBody),
  });
  return mapAccident(saved);
}

/** Sends only the keys present in `updates`; a present but empty optional field is cleared. */
export async function updateAccident(
  accidentId: string,
  updates: AccidentUpdate
): Promise<Accident> {
  const has = (key: keyof AccidentUpdate) => key in updates;
  const clearable = (key: ClearableText) =>
    has(key) ? (text(updates[key]) ?? null) : undefined;
  const saved = await send<NestAccident>("PATCH", `/accidents/${accidentId}`, {
    accidentDate: updates.accidentDate,
    accidentTime: updates.accidentTime,
    location: updates.location?.trim(),
    region: updates.region?.trim(),
    city: updates.city?.trim(),
    roadDescription: clearable("roadDescription"),
    categoryName: updates.accidentType,
    description: updates.description?.trim(),
    weatherConditions: clearable("weatherConditions"),
    roadConditions: clearable("roadConditions"),
    reportingCustomerId: updates.reportingCustomerId,
    reportingChannel: updates.reportingChannel
      ? REPORTING_CHANNEL.code(updates.reportingChannel)
      : undefined,
    policeReportRef: clearable("policeReportRef"),
    anotherPartyInvolved: updates.anotherPartyInvolved,
    latitude: has("latitude") ? (updates.latitude ?? null) : undefined,
    longitude: has("longitude") ? (updates.longitude ?? null) : undefined,
    driver: updates.driver ? personBody(updates.driver) : undefined,
    otherParties: updates.otherParties?.map(personBody),
    witnesses: updates.witnesses?.map(personBody),
    vehicles: updates.involvedVehicles?.map(vehicleBody),
  });
  return mapAccident(saved);
}

export async function setAccidentStatus(
  accidentId: string,
  status: AccidentStatus,
  note?: string
): Promise<Accident> {
  const saved = await send<NestAccident>("POST", `/accidents/${accidentId}/status`, {
    status: ACCIDENT_STATUS.code(status),
    note: text(note),
  });
  return mapAccident(saved);
}

export async function uploadAccidentAttachment(
  accidentId: string,
  input: { file: Blob; fileName: string; category: AttachmentCategoryLabel }
): Promise<AccidentAttachment> {
  const form = new FormData();
  form.append("file", input.file, input.fileName);
  form.append("category", ATTACHMENT_CATEGORY.code(input.category));
  const saved = await nestFetch<NestAttachment>(
    `${CRM}/accidents/${accidentId}/attachments`,
    { method: "POST", body: form }
  );
  return mapAttachment(saved);
}

export async function downloadAccidentAttachment(downloadPath: string): Promise<Blob> {
  if (!downloadPath.startsWith(`${CRM}/accident-attachments/`)) {
    throw new Error("This file is not stored on the server.");
  }
  return nestFetchBlob(downloadPath);
}

export function listAccidentCategories() {
  return nestFetch<AccidentCategoryRow[]>(`${CRM}/accident-categories`);
}

export function createAccidentCategory(name: string) {
  return send<AccidentCategoryRow>("POST", "/accident-categories", { name });
}

export function setAccidentCategoryActive(categoryId: string, active: boolean) {
  return send<AccidentCategoryRow>("PATCH", `/accident-categories/${categoryId}`, { active });
}

export function fetchAccidentHistory(accidentId: string) {
  return nestFetch<ActivityEvent[]>(`${CRM}/accidents/${accidentId}/history`);
}
