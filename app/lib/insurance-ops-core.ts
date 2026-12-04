import type { Customer, Vehicle } from "./insurance-ops-types";

type CustomerDuplicateFields = Pick<
  Customer,
  "email" | "phone" | "identificationNumber"
>;

type VehicleIdentity = Pick<Vehicle, "registrationNumber" | "vin">;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "");
}

export function normalizePlate(plate: string): string {
  return plate.trim().toUpperCase();
}

export function normalizeVin(vin: string | undefined): string | undefined {
  const normalized = vin?.trim().toUpperCase();
  return normalized || undefined;
}

export function todayDateOnly(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addCalendarMonths(date: string, months: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const target = new Date(year, month - 1 + months, 1);
  const targetYear = target.getFullYear();
  const targetMonth = target.getMonth();
  const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();

  return [
    targetYear,
    String(targetMonth + 1).padStart(2, "0"),
    String(Math.min(day, lastDay)).padStart(2, "0"),
  ].join("-");
}

export function createId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function findCustomerDuplicates(
  customers: Customer[],
  fields: CustomerDuplicateFields,
  excludeId?: string
): Customer[] {
  const email = normalizeEmail(fields.email);
  const phone = normalizePhone(fields.phone);
  const identificationNumber = fields.identificationNumber.trim().toUpperCase();

  return customers.filter(
    (customer) =>
      customer.id !== excludeId &&
      (normalizeEmail(customer.email) === email ||
        normalizePhone(customer.phone) === phone ||
        customer.identificationNumber.trim().toUpperCase() ===
          identificationNumber)
  );
}

export function isActiveOwnership(
  vehicle: Vehicle,
  asOfDate: string
): boolean {
  return (
    vehicle.status === "Active" &&
    vehicle.ownershipStartDate <= asOfDate &&
    (!vehicle.ownershipEndDate || asOfDate < vehicle.ownershipEndDate)
  );
}

export function hasActiveOwnerConflict(
  vehicles: Vehicle[],
  identity: VehicleIdentity,
  excludeVehicleId?: string,
  asOfDate: string = todayDateOnly()
): boolean {
  return vehicles.some((vehicle) => {
    if (
      vehicle.id === excludeVehicleId ||
      !isActiveOwnership(vehicle, asOfDate)
    ) {
      return false;
    }

    return samePhysicalIdentity(vehicle, identity);
  });
}

export function samePhysicalIdentity(
  a: VehicleIdentity,
  b: VehicleIdentity
): boolean {
  const aVin = normalizeVin(a.vin);
  const bVin = normalizeVin(b.vin);

  return (
    normalizePlate(a.registrationNumber) ===
      normalizePlate(b.registrationNumber) ||
    (aVin !== undefined && bVin !== undefined && aVin === bVin)
  );
}

// Use samePhysicalIdentity for equality; this key is display/listing metadata only.
export function physicalIdentityKey(vehicle: VehicleIdentity): string {
  const plate = normalizePlate(vehicle.registrationNumber);
  const vin = normalizeVin(vehicle.vin);
  return `plate:${plate}|vin:${vin ?? ""}`;
}
