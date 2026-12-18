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
import { ACCIDENT_TYPE_OPTIONS } from "@/app/accidents/accident-list-core";
import {
  listEligiblePoliciesForClaim,
  listEligibleVehiclesForClaim,
  listReviewedAccidents,
} from "@/app/lib/insurance-ops-core";
import type { InsuranceOpsState, OpsActionResult } from "@/app/lib/insurance-ops-types";
import { useTodayDateOnly } from "@/app/lib/use-today-date-only";
import { customerDisplayName } from "@/app/vehicles/vehicle-list-core";
import {
  accidentPrefillMessage,
  defaultPolicyForAccident,
  defaultVehicleForPolicy,
  emptyClaimFormValues,
  toClaimCreatePayload,
  type ClaimFormValues,
} from "../claim-form-core";

export function ClaimForm({
  state,
  initialAccidentId,
  cancelHref,
  submit,
  onSuccess,
}: {
  state: InsuranceOpsState;
  initialAccidentId?: string | null;
  cancelHref: string;
  submit: (
    payload: Exclude<ReturnType<typeof toClaimCreatePayload>, string>
  ) => OpsActionResult | Promise<OpsActionResult>;
  onSuccess: (claimId: string) => void;
}) {
  const today = useTodayDateOnly();
  const prefillError = accidentPrefillMessage(state, initialAccidentId ?? null);
  const lockedAccidentId = initialAccidentId
    ? state.accidents.find(
        (entry) =>
          entry.id === initialAccidentId && entry.status === "Reviewed"
      )?.id ?? ""
    : "";

  const [values, setValues] = useState<ClaimFormValues>(() => {
    const accidentId = lockedAccidentId;
    const policyId = accidentId
      ? defaultPolicyForAccident(state, accidentId)
      : "";
    return emptyClaimFormValues({
      accidentId,
      policyId,
      vehicleId: policyId
        ? defaultVehicleForPolicy(state, accidentId, policyId)
        : "",
      submittedAt: today,
      damageType:
        state.accidents.find((entry) => entry.id === accidentId)?.accidentType ??
        "",
    });
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const reviewedAccidents = listReviewedAccidents(state);
  const policies = listEligiblePoliciesForClaim(state, values.accidentId);
  const vehicles = listEligibleVehiclesForClaim(
    state,
    values.accidentId,
    values.policyId
  );
  const accident = state.accidents.find((entry) => entry.id === values.accidentId);
  const customer = state.customers.find(
    (entry) => entry.id === accident?.reportingCustomerId
  );
  function setField<Key extends keyof ClaimFormValues>(
    key: Key,
    value: ClaimFormValues[Key]
  ) {
    setValues((current) => {
      const next = { ...current, [key]: value };
      if (key === "accidentId") {
        const policyId = defaultPolicyForAccident(state, String(value));
        next.policyId = policyId;
        next.vehicleId = defaultVehicleForPolicy(state, String(value), policyId);
        next.damageType =
          state.accidents.find((entry) => entry.id === value)?.accidentType ??
          current.damageType;
        next.duplicateAcknowledged = false;
      }
      if (key === "policyId") {
        next.vehicleId = defaultVehicleForPolicy(
          state,
          current.accidentId,
          String(value)
        );
        next.duplicateAcknowledged = false;
      }
      if (
        key === "vehicleId" ||
        key === "accidentId" ||
        key === "policyId"
      ) {
        next.duplicateAcknowledged = key === "duplicateAcknowledged"
          ? Boolean(value)
          : false;
      }
      return next;
    });
    setError(null);
  }

  const accidentOptions = useMemo(
    () => [
      { value: "", label: "Select a Reviewed accident" },
      ...reviewedAccidents.map((entry) => ({
        value: entry.id,
        label: `${entry.referenceNumber} · ${entry.accidentType}`,
      })),
    ],
    [reviewedAccidents]
  );

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const payload = toClaimCreatePayload(values);
    if (typeof payload === "string") {
      setError(payload);
      return;
    }
    setSubmitting(true);
    const result = await submit(payload);
    if (!result.ok) {
      setError(result.error);
      setSubmitting(false);
      return;
    }
    onSuccess(result.id ?? "");
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-lg border border-slate-300 bg-white p-5 shadow-sm sm:p-6"
    >
      {error && (
        <AlertBanner type="error" title="Unable to register claim" message={error} />
      )}
      {prefillError && (
        <AlertBanner
          type="warning"
          title="Accident could not be used"
          message={prefillError}
        />
      )}
      <AlertBanner
        type="info"
        title="Claim registration"
        message="The new record is saved as Submitted. Claim approval, settlement, and payment stay on later workflows."
      />

      <section className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Relationships</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <SelectDropdown
            label="Accident"
            required
            value={values.accidentId}
            disabled={Boolean(lockedAccidentId)}
            options={accidentOptions}
            onChange={(event) => setField("accidentId", event.target.value)}
          />
          <TextInput
            label="Reporting customer"
            value={
              customer
                ? `${customerDisplayName(customer)} · ${customer.id}`
                : accident?.reportingCustomerId || "Select an accident"
            }
            readOnly
            disabled
          />
          <TextInput
            label="Accident date"
            value={accident?.accidentDate || ""}
            readOnly
            disabled
          />
          <SelectDropdown
            label="Policy"
            required
            value={values.policyId}
            options={[
              { value: "", label: "Select an eligible policy" },
              ...policies.map((policy) => ({
                value: policy.id,
                label: `${policy.policyNumber} · ${policy.productType}`,
              })),
            ]}
            onChange={(event) => setField("policyId", event.target.value)}
          />
          <SelectDropdown
            label="Vehicle"
            required
            value={values.vehicleId}
            options={[
              { value: "", label: "Select the insured vehicle" },
              ...vehicles.map((vehicle) => ({
                value: vehicle.id,
                label: `${vehicle.registrationNumber} · ${vehicle.make} ${vehicle.model}`,
              })),
            ]}
            onChange={(event) => setField("vehicleId", event.target.value)}
          />
        </div>
        {values.accidentId && policies.length === 0 && (
          <AlertBanner
            type="warning"
            title="No eligible policy"
            message="This accident has no eligible policy and insured vehicle combination. Draft, Pending, and Cancelled policies cannot be used. Accident-only plates cannot be selected."
          />
        )}
      </section>

      <section className="space-y-4 border-t border-slate-200 pt-5">
        <h2 className="text-base font-semibold text-slate-900">Claim details</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <DatePicker
            label="Submission date"
            required
            value={values.submittedAt}
            onChange={(event) => setField("submittedAt", event.target.value)}
          />
          <SelectDropdown
            label="Damage type"
            required
            value={values.damageType}
            options={[
              { value: "", label: "Select damage type" },
              ...ACCIDENT_TYPE_OPTIONS,
            ]}
            onChange={(event) => setField("damageType", event.target.value)}
          />
          <TextArea
            className="md:col-span-2"
            label="Description"
            required
            rows={4}
            value={values.description}
            onChange={(event) => setField("description", event.target.value)}
          />
          <TextInput
            label="Requested compensation"
            inputMode="decimal"
            value={values.requestedCompensation}
            onChange={(event) =>
              setField("requestedCompensation", event.target.value)
            }
            helperText="Optional request. This is not an approved settlement amount."
          />
          <TextInput
            label="Currency"
            value={
              policies.find((policy) => policy.id === values.policyId)?.currency ??
              "From the selected policy"
            }
            readOnly
            disabled
            helperText="The claim uses the policy currency. There is no currency picker."
          />
        </div>
      </section>

      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-5">
        <Link href={cancelHref}>
          <ActionButton intent="cancel" />
        </Link>
        <Button type="submit" variant="primary" disabled={submitting}>
          Register claim
        </Button>
      </div>
    </form>
  );
}
