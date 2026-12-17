import type { AccidentCreateInput } from "@/app/lib/insurance-ops-core";
import type {
  Accident,
  AccidentType,
  InsuranceOpsState,
} from "@/app/lib/insurance-ops-types";
import { ACCIDENT_TYPE_OPTIONS } from "@/app/accidents/accident-list-core";

export type AccidentFormValues = {
  reportingCustomerId: string;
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

export function emptyAccidentFormValues(
  defaults?: Partial<AccidentFormValues>
): AccidentFormValues {
  return {
    reportingCustomerId: "",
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

export function toAccidentCreatePayload(
  values: AccidentFormValues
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
  const longitude = parseOptionalCoord(values.longitude);
  if (longitude === "invalid") return "Longitude must be a number.";

  return {
    reportingCustomerId: values.reportingCustomerId,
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
    },
    involvedVehicles: [
      {
        registrationNumber: registration,
        vehicleId: values.vehicleId || undefined,
      },
    ],
    policeReportRef: values.policeReportRef.trim() || undefined,
    anotherPartyInvolved: values.anotherPartyInvolved,
    latitude,
    longitude,
  };
}

export function accidentTypeSelectOptions() {
  return [
    { value: "", label: "Select accident type" },
    ...ACCIDENT_TYPE_OPTIONS,
  ];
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
