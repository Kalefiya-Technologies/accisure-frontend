"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ActionButton,
  AlertBanner,
  Button,
  DatePicker,
  SelectDropdown,
  TextInput,
} from "@/app/components/ui";
import type {
  OpsActionResult,
  Vehicle,
  VehicleStatus,
  VehicleType,
  VehicleVerificationStatus,
} from "@/app/lib/insurance-ops-types";

export interface VehicleFormValues {
  registrationNumber: string;
  make: string;
  model: string;
  year: string;
  color: string;
  vin: string;
  vehicleType: VehicleType;
  ownershipStartDate: string;
  status: VehicleStatus;
  verificationStatus: VehicleVerificationStatus;
}

export interface VehicleFormPayload {
  registrationNumber: string;
  make: string;
  model: string;
  year: number;
  color: string;
  vin?: string;
  vehicleType: VehicleType;
  ownershipStartDate: string;
  status: VehicleStatus;
  verificationStatus: VehicleVerificationStatus;
}

interface VehicleFormProps {
  mode: "create" | "edit";
  vehicleId?: string;
  customerId: string;
  initialValues?: VehicleFormValues;
  cancelHref: string;
  canVerify: boolean;
  submit: (payload: VehicleFormPayload) => OpsActionResult | Promise<OpsActionResult>;
  onSuccess: (vehicleId: string) => void;
}

const VEHICLE_TYPE_OPTIONS = [
  { value: "Private", label: "Private" },
  { value: "Commercial", label: "Commercial" },
  { value: "Motorcycle", label: "Motorcycle" },
  { value: "Other", label: "Other" },
];

const VEHICLE_STATUS_OPTIONS = [
  { value: "Active", label: "Active" },
  { value: "Inactive", label: "Inactive" },
  { value: "Disposed", label: "Disposed" },
];

const VERIFICATION_OPTIONS = [
  { value: "Pending", label: "Pending" },
  { value: "Verified", label: "Verified" },
  { value: "Rejected", label: "Rejected" },
];

export function emptyVehicleFormValues(
  ownershipStartDate = ""
): VehicleFormValues {
  return {
    registrationNumber: "",
    make: "",
    model: "",
    year: "",
    color: "",
    vin: "",
    vehicleType: "Private",
    ownershipStartDate,
    status: "Active",
    verificationStatus: "Pending",
  };
}

export function vehicleToFormValues(vehicle: Vehicle): VehicleFormValues {
  return {
    registrationNumber: vehicle.registrationNumber,
    make: vehicle.make,
    model: vehicle.model,
    year: String(vehicle.year),
    color: vehicle.color,
    vin: vehicle.vin ?? "",
    vehicleType: vehicle.vehicleType,
    ownershipStartDate: vehicle.ownershipStartDate,
    status: vehicle.status,
    verificationStatus: vehicle.verificationStatus,
  };
}

function toPayload(values: VehicleFormValues): VehicleFormPayload | string {
  const registrationNumber = values.registrationNumber.trim();
  const make = values.make.trim();
  const model = values.model.trim();
  const color = values.color.trim();
  const vin = values.vin.trim();
  const year = Number(values.year);

  if (!registrationNumber) return "Registration number is required.";
  if (!make) return "Make is required.";
  if (!model) return "Model is required.";
  if (!Number.isInteger(year) || year < 1900 || year > 2100) {
    return "Enter a valid model year.";
  }
  if (!color) return "Color is required.";
  if (!values.ownershipStartDate) return "Ownership start date is required.";

  return {
    registrationNumber,
    make,
    model,
    year,
    color,
    vin: vin || undefined,
    vehicleType: values.vehicleType,
    ownershipStartDate: values.ownershipStartDate,
    status: values.status,
    verificationStatus: values.verificationStatus,
  };
}

export function VehicleForm({
  mode,
  vehicleId,
  customerId,
  initialValues,
  cancelHref,
  canVerify,
  submit,
  onSuccess,
}: VehicleFormProps) {
  const [values, setValues] = useState<VehicleFormValues>(
    initialValues ?? emptyVehicleFormValues()
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function setField<Key extends keyof VehicleFormValues>(
    key: Key,
    value: VehicleFormValues[Key]
  ) {
    setValues((current) => ({ ...current, [key]: value }));
    setError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const payload = toPayload(values);
    if (typeof payload === "string") {
      setError(payload);
      return;
    }

    setSubmitting(true);
    try {
      const result = await submit(payload);
      if (result.ok) {
        onSuccess(result.id ?? vehicleId ?? "");
        return;
      }
      setError(result.error);
    } finally {
      setSubmitting(false);
    }
  }

  const actionLabel =
    mode === "create" ? "Register Vehicle" : "Save Vehicle";

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-lg border border-border bg-card p-5 sm:p-6"
    >
      {error && (
        <AlertBanner
          type="error"
          title="Unable to save vehicle"
          message={error}
        />
      )}

      {mode === "edit" && vehicleId && (
        <TextInput
          label="Vehicle ID"
          value={vehicleId}
          readOnly
          disabled
          helperText="Vehicle IDs identify an ownership record and cannot be changed."
        />
      )}

      <TextInput
        label="Owner customer ID"
        value={customerId}
        readOnly
        disabled
        helperText="Ownership changes use the transfer workflow."
      />

      <section className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-midnight">
            Vehicle identity
          </h2>
          <p className="text-sm text-navy/65">
            Registration number is required. VIN is optional; blank VIN values
            are excluded from uniqueness checks.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <TextInput
            label="Registration number"
            required
            value={values.registrationNumber}
            onChange={(event) =>
              setField("registrationNumber", event.target.value)
            }
          />
          <TextInput
            label="VIN / chassis number"
            value={values.vin}
            helperText="Optional. Leave blank when no VIN is available."
            onChange={(event) => setField("vin", event.target.value)}
          />
          <SelectDropdown
            label="Vehicle type"
            required
            value={values.vehicleType}
            options={VEHICLE_TYPE_OPTIONS}
            onChange={(event) =>
              setField("vehicleType", event.target.value as VehicleType)
            }
          />
          <DatePicker
            label="Ownership start date"
            required
            value={values.ownershipStartDate}
            onChange={(event) =>
              setField("ownershipStartDate", event.target.value)
            }
          />
        </div>
      </section>

      <section className="space-y-4 border-t border-border pt-5">
        <div>
          <h2 className="text-base font-semibold text-midnight">
            Make and model
          </h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <TextInput
            label="Make"
            required
            value={values.make}
            onChange={(event) => setField("make", event.target.value)}
          />
          <TextInput
            label="Model"
            required
            value={values.model}
            onChange={(event) => setField("model", event.target.value)}
          />
          <TextInput
            label="Year"
            required
            inputMode="numeric"
            value={values.year}
            onChange={(event) => setField("year", event.target.value)}
          />
          <TextInput
            label="Color"
            required
            value={values.color}
            onChange={(event) => setField("color", event.target.value)}
          />
        </div>
      </section>

      {mode === "edit" && (
        <section className="space-y-4 border-t border-border pt-5">
          <div>
            <h2 className="text-base font-semibold text-midnight">
              Status controls
            </h2>
            <p className="text-sm text-navy/65">
              Vehicle status and ownership verification are independent.
              Verification changes require the vehicle verify permission.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <SelectDropdown
              label="Vehicle status"
              required
              value={values.status}
              options={VEHICLE_STATUS_OPTIONS}
              onChange={(event) =>
                setField("status", event.target.value as VehicleStatus)
              }
            />
            {canVerify ? (
              <SelectDropdown
                label="Verification status"
                required
                value={values.verificationStatus}
                options={VERIFICATION_OPTIONS}
                onChange={(event) =>
                  setField(
                    "verificationStatus",
                    event.target.value as VehicleVerificationStatus
                  )
                }
              />
            ) : (
              <TextInput
                label="Verification status"
                value={values.verificationStatus}
                readOnly
                disabled
                helperText="Requires vehicle:verify to change."
              />
            )}
          </div>
        </section>
      )}

      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-5">
        <Link href={cancelHref}>
          <ActionButton intent="cancel" />
        </Link>
        <Button type="submit" variant="primary" loading={submitting}>
          {actionLabel}
        </Button>
      </div>
    </form>
  );
}
