import type { AccidentCreateInput } from "@/app/lib/insurance-ops-core";
import type {
  Accident,
  AccidentType,
  InsuranceOpsState,
  ReportingChannel,
} from "@/app/lib/insurance-ops-types";
import {
  accidentCategoryOptions,
  type AccidentCategory,
} from "@/app/accidents/accident-categories";

export type AccidentFormValues = {
  reportingCustomerId: string;
  reportingChannel: ReportingChannel;
  accidentDate: string;
  accidentTime: string;
  location: string;
  region: string;
  city: string;
  roadDescription: string;
  accidentType: AccidentType | "";
  description: string;
  weatherConditions: string;
  roadConditions: string;
  driverName: string;
  driverPhone: string;
  driverLicense: string;
  vehicleRegistration: string;
  vehicleId: string;
  policeReportRef: string;
  anotherPartyInvolved: boolean;
  latitude: string;
  longitude: string;
};

export const REPORTING_CHANNEL_OPTIONS: { value: ReportingChannel; label: string }[] = [
  { value: "Walk-in", label: "Walk-in" },
  { value: "Phone", label: "Phone" },
  { value: "Email", label: "Email" },
  { value: "Police notification", label: "Police notification" },
  { value: "Other", label: "Other" },
];

export function emptyAccidentFormValues(
  defaults?: Partial<AccidentFormValues>
): AccidentFormValues {
  return {
    reportingCustomerId: "",
    reportingChannel: "Walk-in",
    accidentDate: "",
    accidentTime: "",
    location: "",
    region: "",
    city: "",
    roadDescription: "",
    accidentType: "",
    description: "",
    weatherConditions: "",
    roadConditions: "",
    driverName: "",
    driverPhone: "",
    driverLicense: "",
    vehicleRegistration: "",
    vehicleId: "",
    policeReportRef: "",
    anotherPartyInvolved: false,
    latitude: "",
    longitude: "",
    ...defaults,
  };
}

export function accidentToFormValues(accident: Accident): AccidentFormValues {
  return emptyAccidentFormValues({
    reportingCustomerId: accident.reportingCustomerId,
    reportingChannel: accident.reportingChannel ?? "Walk-in",
    accidentDate: accident.accidentDate,
    accidentTime: accident.accidentTime,
    location: accident.location,
    region: accident.region,
    city: accident.city,
    roadDescription: accident.roadDescription,
    accidentType: accident.accidentType,
    description: accident.description,
    weatherConditions: accident.weatherConditions ?? "",
    roadConditions: accident.roadConditions ?? "",
    driverName: accident.driver.name,
    driverPhone: accident.driver.phone ?? "",
    driverLicense: accident.driver.licenseNumber ?? "",
    vehicleRegistration: accident.involvedVehicles[0]?.registrationNumber ?? "",
    vehicleId: accident.involvedVehicles[0]?.vehicleId ?? "",
    policeReportRef: accident.policeReportRef ?? "",
    anotherPartyInvolved: accident.anotherPartyInvolved,
    latitude: accident.latitude != null ? String(accident.latitude) : "",
    longitude: accident.longitude != null ? String(accident.longitude) : "",
  });
}

export function parseOptionalCoord(raw: string): number | undefined | "invalid" {
  const text = raw.trim();
  if (!text) return undefined;
  const value = Number(text);
  if (!Number.isFinite(value)) return "invalid";
  return value;
}

/** The form edits the first vehicle and the driver; anything else on `initialAccident` is kept. */
export function toAccidentCreatePayload(
  values: AccidentFormValues,
  initialAccident?: Accident
): AccidentCreateInput | string {
  if (!values.reportingCustomerId) return "Select the reporting customer.";
  if (!values.accidentDate.trim()) return "Accident date is required.";
  if (!values.accidentTime.trim()) return "Accident time is required.";
  if (!values.location.trim()) return "Accident location is required.";
  if (!values.region.trim()) return "Region is required.";
  if (!values.city.trim()) return "City is required.";
  if (!values.accidentType) return "Accident type is required.";
  if (!values.description.trim() || values.description.trim().length < 15) {
    return "Description must be at least 15 characters.";
  }
  if (!values.driverName.trim()) return "Driver name is required.";
  const registration = values.vehicleRegistration.trim();
  if (!registration) return "At least one vehicle registration number is required.";

  const latitude = parseOptionalCoord(values.latitude);
  if (latitude === "invalid") return "Latitude must be a number.";
  if (typeof latitude === "number" && (latitude < -90 || latitude > 90)) {
    return "Latitude must be between -90 and 90.";
  }
  const longitude = parseOptionalCoord(values.longitude);
  if (longitude === "invalid") return "Longitude must be a number.";
  if (typeof longitude === "number" && (longitude < -180 || longitude > 180)) {
    return "Longitude must be between -180 and 180.";
  }
  if (typeof latitude !== "number" || typeof longitude !== "number") {
    return "Pin the accident location on the map so latitude and longitude are saved.";
  }

  return {
    reportingCustomerId: values.reportingCustomerId,
    reportingChannel: values.reportingChannel,
    accidentDate: values.accidentDate.trim(),
    accidentTime: values.accidentTime.trim(),
    location: values.location.trim(),
    region: values.region.trim(),
    city: values.city.trim(),
    roadDescription: values.roadDescription.trim(),
    accidentType: values.accidentType,
    description: values.description.trim(),
    weatherConditions: values.weatherConditions.trim() || undefined,
    roadConditions: values.roadConditions.trim() || undefined,
    driver: {
      name: values.driverName.trim(),
      phone: values.driverPhone.trim() || undefined,
      licenseNumber: values.driverLicense.trim() || undefined,
      notes: initialAccident?.driver.notes,
    },
    involvedVehicles: [
      {
        registrationNumber: registration,
        vehicleId: values.vehicleId || undefined,
        notes: initialAccident?.involvedVehicles[0]?.notes,
      },
      ...(initialAccident?.involvedVehicles.slice(1) ?? []),
    ],
    policeReportRef: values.policeReportRef.trim() || undefined,
    anotherPartyInvolved: values.anotherPartyInvolved,
    latitude,
    longitude,
  };
}

export function accidentTypeSelectOptions(
  categories: AccidentCategory[],
  current = ""
) {
  const options = accidentCategoryOptions(categories);
  const kept =
    current && !options.some((option) => option.value === current)
      ? [{ value: current, label: current }]
      : [];
  return [{ value: "", label: "Select accident type" }, ...options, ...kept];
}

export function customerSelectOptions(state: InsuranceOpsState) {
  return [
    { value: "", label: "Select reporting customer" },
    ...state.customers.map((customer) => ({
      value: customer.id,
      label: `${customer.firstName} ${customer.lastName} · ${customer.phone}`,
    })),
  ];
}

export function vehicleSelectOptions(
  state: InsuranceOpsState,
  customerId: string
) {
  return [
    { value: "", label: "Optional registered vehicle" },
    ...state.vehicles
      .filter((vehicle) => !customerId || vehicle.customerId === customerId)
      .map((vehicle) => ({
        value: vehicle.id,
        label: `${vehicle.registrationNumber} · ${vehicle.make} ${vehicle.model}`,
      })),
  ];
}
