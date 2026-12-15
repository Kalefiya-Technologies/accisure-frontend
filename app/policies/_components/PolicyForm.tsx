"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ActionButton,
  AlertBanner,
  Button,
  DatePicker,
  SelectDropdown,
  TextArea,
  TextInput,
} from "@/app/components/ui";
import { isActiveOwnership } from "@/app/lib/insurance-ops-core";
import { useTodayDateOnly } from "@/app/lib/use-today-date-only";
import type {
  InsuranceCompany,
  InsuranceOpsState,
  OpsActionResult,
  Policy,
  ProductType,
  Vehicle,
} from "@/app/lib/insurance-ops-types";
import { listActiveOwnershipVehiclesForCustomer } from "@/app/policies/policy-list-core";

export interface PolicyFormValues {
  vehicleId: string;
  insuranceCompanyId: string;
  productType: ProductType;
  coverageDetails: string;
  sumInsured: string;
  deductible: string;
  startDate: string;
  endDate: string;
}

export interface PolicyFormPayload {
  vehicleId: string;
  insuranceCompanyId: string;
  productType: ProductType;
  coverageDetails: string;
  sumInsured: number;
  deductible: number;
  startDate: string;
  endDate: string;
}

interface PolicyFormProps {
  mode: "create" | "edit";
  customerId: string;
  policyId?: string;
  policyNumber?: string;
  state: InsuranceOpsState;
  insuranceCompanies: InsuranceCompany[];
  initialValues?: PolicyFormValues;
  cancelHref: string;
  submit: (payload: PolicyFormPayload) => OpsActionResult | Promise<OpsActionResult>;
  onSuccess: (policyId: string) => void;
}

const PRODUCT_TYPE_OPTIONS = [
  { value: "Comprehensive", label: "Comprehensive" },
  { value: "Third-party", label: "Third-party" },
];

export function emptyPolicyFormValues(
  defaults?: Partial<PolicyFormValues>
): PolicyFormValues {
  return {
    vehicleId: "",
    insuranceCompanyId: "",
    productType: "Comprehensive",
    coverageDetails: "",
    sumInsured: "",
    deductible: "",
    startDate: "",
    endDate: "",
    ...defaults,
  };
}

export function policyToFormValues(policy: Policy): PolicyFormValues {
  return {
    vehicleId: policy.vehicleId,
    insuranceCompanyId: policy.insuranceCompanyId,
    productType: policy.productType,
    coverageDetails: policy.coverageDetails,
    sumInsured: String(policy.sumInsured),
    deductible: String(policy.deductible),
    startDate: policy.startDate,
    endDate: policy.endDate,
  };
}

export function activeVehicleOptions(
  vehicles: Vehicle[],
  customerId: string,
  asOfDate: string,
  lockedVehicle?: Vehicle
): { value: string; label: string }[] {
  const active = vehicles.filter(
    (vehicle) =>
      vehicle.customerId === customerId && isActiveOwnership(vehicle, asOfDate)
  );
  const options = active.map((vehicle) => ({
    value: vehicle.id,
    label: `${vehicle.registrationNumber} · ${vehicle.make} ${vehicle.model} (${vehicle.id})`,
  }));

  if (
    lockedVehicle &&
    !options.some((option) => option.value === lockedVehicle.id)
  ) {
    options.unshift({
      value: lockedVehicle.id,
      label: `${lockedVehicle.registrationNumber} · ${lockedVehicle.make} ${lockedVehicle.model} (${lockedVehicle.id}) — current link`,
    });
  }

  return options;
}

function toPayload(values: PolicyFormValues): PolicyFormPayload | string {
  const coverageDetails = values.coverageDetails.trim();
  const sumInsured = Number(values.sumInsured);
  const deductible = Number(values.deductible);

  if (!values.vehicleId) return "Select a vehicle with active ownership.";
  if (!values.insuranceCompanyId) return "Select an insurance company.";
  if (!coverageDetails) return "Coverage details are required.";
  if (!Number.isFinite(sumInsured) || sumInsured <= 0) {
    return "Enter a valid sum insured greater than zero.";
  }
  if (!Number.isFinite(deductible) || deductible < 0) {
    return "Enter a valid deductible of zero or more.";
  }
  if (!values.endDate) return "End date is required.";
  if (values.endDate < values.startDate) {
    return "End date must be on or after the start date.";
  }

  return {
    vehicleId: values.vehicleId,
    insuranceCompanyId: values.insuranceCompanyId,
    productType: values.productType,
    coverageDetails,
    sumInsured,
    deductible,
    startDate: values.startDate,
    endDate: values.endDate,
  };
}

function resolvePolicyFormValues(
  values: PolicyFormValues,
  today: string
): PolicyFormValues {
  return {
    ...values,
    startDate: values.startDate || today,
  };
}

export function PolicyForm({
  mode,
  customerId,
  policyId,
  policyNumber,
  state,
  insuranceCompanies,
  initialValues,
  cancelHref,
  submit,
  onSuccess,
}: PolicyFormProps) {
  const today = useTodayDateOnly();
  const [values, setValues] = useState<PolicyFormValues>(
    initialValues ?? emptyPolicyFormValues()
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const startDate = values.startDate || today;
  const asOfDate = startDate;

  const lockedVehicle = state.vehicles.find(
    (vehicle) => vehicle.id === values.vehicleId
  );

  const vehicleOptions = useMemo(() => {
    if (mode === "edit") {
      return activeVehicleOptions(
        state.vehicles,
        customerId,
        asOfDate,
        lockedVehicle
      );
    }

    return listActiveOwnershipVehiclesForCustomer(
      state,
      customerId,
      asOfDate
    ).map((vehicle) => ({
      value: vehicle.id,
      label: `${vehicle.registrationNumber} · ${vehicle.make} ${vehicle.model} (${vehicle.id})`,
    }));
  }, [mode, state, customerId, asOfDate, lockedVehicle]);

  const companyOptions = insuranceCompanies.map((company) => ({
    value: company.id,
    label: company.name,
  }));

  function setField<Key extends keyof PolicyFormValues>(
    key: Key,
    value: PolicyFormValues[Key]
  ) {
    setValues((current) => ({ ...current, [key]: value }));
    setError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const payload = toPayload(resolvePolicyFormValues(values, today));
    if (typeof payload === "string") {
      setError(payload);
      return;
    }

    setSubmitting(true);
    try {
      const result = await submit(payload);
      if (result.ok) {
        onSuccess(result.id ?? policyId ?? "");
        return;
      }
      setError(result.error);
    } finally {
      setSubmitting(false);
    }
  }

  const actionLabel = mode === "create" ? "Create Policy" : "Save Policy";

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-lg border border-slate-300 bg-white p-5 shadow-sm sm:p-6"
    >
      {error && (
        <AlertBanner
          type="error"
          title="Unable to save policy"
          message={error}
        />
      )}

      {mode === "edit" && policyId && (
        <div className="grid gap-4 md:grid-cols-2">
          <TextInput
            label="Policy ID"
            value={policyId}
            readOnly
            disabled
            helperText="Internal IDs are immutable."
          />
          <TextInput
            label="Policy number"
            value={policyNumber ?? ""}
            readOnly
            disabled
            helperText="Policy numbers are system-generated and immutable."
          />
        </div>
      )}

      {mode === "create" && (
        <AlertBanner
          type="info"
          title="Draft policy"
          message="Policies are created as Draft with no premium invoices. Activation on the policy detail page requires a verified customer, verified vehicle, and an explicit premium schedule."
        />
      )}

      <TextInput
        label="Customer ID"
        value={customerId}
        readOnly
        disabled
      />

      <section className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Coverage identity
          </h2>
          <p className="text-sm text-slate-600">
            {mode === "create"
              ? "Vehicle choices are limited to active ownership records for this customer on the policy start date."
              : "Vehicle ownership cannot be changed after create. Transfer workflows stay on the vehicle module."}
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <SelectDropdown
            label="Vehicle"
            required
            value={values.vehicleId}
            options={[
              { value: "", label: "Select an active ownership vehicle" },
              ...vehicleOptions,
            ]}
            disabled={mode === "edit"}
            onChange={(event) => setField("vehicleId", event.target.value)}
          />
          <SelectDropdown
            label="Insurance company"
            required
            value={values.insuranceCompanyId}
            options={[
              { value: "", label: "Select insurer" },
              ...companyOptions,
            ]}
            onChange={(event) =>
              setField("insuranceCompanyId", event.target.value)
            }
          />
          <SelectDropdown
            label="Product type"
            required
            value={values.productType}
            options={PRODUCT_TYPE_OPTIONS}
            onChange={(event) =>
              setField("productType", event.target.value as ProductType)
            }
          />
          <TextArea
            className="md:col-span-2"
            label="Coverage details"
            required
            rows={3}
            value={values.coverageDetails}
            onChange={(event) =>
              setField("coverageDetails", event.target.value)
            }
          />
        </div>
      </section>

      <section className="space-y-4 border-t border-slate-200 pt-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Limits and term
          </h2>
          <p className="text-sm text-slate-600">
            Sum insured is the coverage limit, not the premium. Premiums are
            scheduled only when the policy is activated.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <TextInput
            label="Sum insured"
            required
            inputMode="decimal"
            value={values.sumInsured}
            onChange={(event) => setField("sumInsured", event.target.value)}
          />
          <TextInput
            label="Deductible"
            required
            inputMode="decimal"
            value={values.deductible}
            onChange={(event) => setField("deductible", event.target.value)}
          />
          <DatePicker
            label="Start date"
            required
            value={startDate}
            onChange={(event) => setField("startDate", event.target.value)}
          />
          <DatePicker
            label="End date"
            required
            value={values.endDate}
            onChange={(event) => setField("endDate", event.target.value)}
          />
        </div>
      </section>

      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-5">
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
