"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ActionButton,
  AlertBanner,
  Button,
  ConfirmDialog,
  DatePicker,
  TextArea,
  TextInput,
} from "@/app/components/ui";
import type {
  Customer,
  IdType,
  OpsActionResult,
} from "@/app/lib/insurance-ops-types";
import {
  mergeExtractedIdentification,
  type FilledIdentificationField,
  type IdentificationScanMeta,
} from "@/app/lib/identification-scan";
import { IdentificationScanPanel } from "@/app/customers/_components/IdentificationScan";

export interface CustomerFormValues {
  firstName: string;
  middleName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  email: string;
  phone: string;
  alternativePhone: string;
  address: string;
  region: string;
  city: string;
  identificationType: IdType;
  identificationNumber: string;
  identificationScan?: IdentificationScanMeta;
}

export interface CustomerFormPayload {
  firstName: string;
  middleName?: string;
  lastName: string;
  dateOfBirth?: string;
  gender?: string;
  email: string;
  phone: string;
  alternativePhone?: string;
  address: string;
  region: string;
  city: string;
  identificationType: IdType;
  identificationNumber: string;
  identificationScan?: IdentificationScanMeta;
}

interface DuplicateReview {
  acknowledgeDuplicates?: boolean;
  reviewedDuplicateIds?: string[];
}

interface CustomerFormProps {
  mode: "create" | "edit";
  customerId?: string;
  initialValues?: CustomerFormValues;
  cancelHref: string;
  submit: (
    payload: CustomerFormPayload,
    review?: DuplicateReview
  ) => OpsActionResult | Promise<OpsActionResult>;
  onSuccess: (customerId: string) => void;
}

const EMPTY_VALUES: CustomerFormValues = {
  firstName: "",
  middleName: "",
  lastName: "",
  dateOfBirth: "",
  gender: "",
  email: "",
  phone: "",
  alternativePhone: "",
  address: "",
  region: "",
  city: "",
  identificationType: "National ID",
  identificationNumber: "",
};

export function customerToFormValues(customer: Customer): CustomerFormValues {
  return {
    firstName: customer.firstName,
    middleName: customer.middleName ?? "",
    lastName: customer.lastName,
    dateOfBirth: customer.dateOfBirth ?? "",
    gender: customer.gender ?? "",
    email: customer.email,
    phone: customer.phone,
    alternativePhone: customer.alternativePhone ?? "",
    address: customer.address,
    region: customer.region,
    city: customer.city,
    identificationType: customer.identificationType,
    identificationNumber: customer.identificationNumber,
  };
}

function toPayload(values: CustomerFormValues): CustomerFormPayload {
  return {
    firstName: values.firstName.trim(),
    middleName: values.middleName.trim() || undefined,
    lastName: values.lastName.trim(),
    dateOfBirth: values.dateOfBirth || undefined,
    gender: values.gender.trim() || undefined,
    email: values.email.trim(),
    phone: values.phone.trim(),
    alternativePhone: values.alternativePhone.trim() || undefined,
    address: values.address.trim(),
    region: values.region.trim(),
    city: values.city.trim(),
    identificationType: values.identificationType,
    identificationNumber: values.identificationNumber.trim(),
    identificationScan: values.identificationScan,
  };
}

export function CustomerForm({
  mode,
  customerId,
  initialValues = EMPTY_VALUES,
  cancelHref,
  submit,
  onSuccess,
}: CustomerFormProps) {
  const [values, setValues] = useState<CustomerFormValues>(initialValues);
  const [error, setError] = useState<string | null>(null);
  const [duplicates, setDuplicates] = useState<Customer[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingPayload, setPendingPayload] =
    useState<CustomerFormPayload | null>(null);
  const [filledFromScan, setFilledFromScan] = useState<
    FilledIdentificationField[]
  >([]);
  const [submitting, setSubmitting] = useState(false);

  function setField<Key extends keyof CustomerFormValues>(
    key: Key,
    value: CustomerFormValues[Key]
  ) {
    setValues((current) => ({ ...current, [key]: value }));
    setFilledFromScan((current) =>
      current.filter((field) => field !== key)
    );
    setError(null);
    setDuplicates([]);
    setConfirmOpen(false);
    setPendingPayload(null);
  }

  function handleResult(
    result: OpsActionResult,
    payload: CustomerFormPayload
  ) {
    if (result.ok) {
      onSuccess(result.id ?? customerId ?? "");
      return;
    }

    setError(result.error);
    if (result.duplicates?.length) {
      setDuplicates(result.duplicates);
      setPendingPayload(payload);
    }
  }

  async function send(payload: CustomerFormPayload, review?: DuplicateReview) {
    setSubmitting(true);
    try {
      handleResult(await submit(payload, review), payload);
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const payload = toPayload(values);
    setError(null);
    setDuplicates([]);
    setPendingPayload(payload);
    void send(payload);
  }

  function handleDuplicateConfirmation() {
    if (submitting || !pendingPayload || duplicates.length === 0) return;
    setConfirmOpen(false);
    void send(pendingPayload, {
      acknowledgeDuplicates: true,
      reviewedDuplicateIds: duplicates.map((duplicate) => duplicate.id),
    });
  }

  const actionLabel =
    mode === "create" ? "Register Customer" : "Save Customer";

  return (
    <>
      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-lg border border-slate-300 bg-white p-5 shadow-sm sm:p-6"
      >
        {error && (
          <div className="space-y-3">
            <AlertBanner
              type={duplicates.length > 0 ? "warning" : "error"}
              title={
                duplicates.length > 0
                  ? "Potential duplicate customer"
                  : "Unable to save customer"
              }
              message={
                duplicates.length > 0
                  ? "Open each matching customer below before deciding whether to continue."
                  : error
              }
            />
            {duplicates.length > 0 && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3">
                <p className="text-sm font-semibold text-slate-900">
                  Matching customer records
                </p>
                <ul className="mt-2 space-y-1 text-sm">
                  {duplicates.map((duplicate) => (
                    <li key={duplicate.id}>
                      <Link
                        href={`/customers/${duplicate.id}`}
                        className="font-semibold text-blue-700 underline decoration-blue-300 underline-offset-2 hover:text-blue-900"
                      >
                        {duplicate.id} — {duplicate.firstName}{" "}
                        {duplicate.lastName}
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex justify-end">
                  <Button
                    type="button"
                    variant="warning"
                    size="sm"
                    onClick={() => setConfirmOpen(true)}
                  >
                    Continue to confirmation
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {mode === "edit" && customerId && (
          <TextInput
            label="Customer ID"
            value={customerId}
            readOnly
            disabled
            helperText="Customer IDs are system-generated and cannot be changed."
          />
        )}

        <IdentificationScanPanel
          identificationType={values.identificationType}
          onIdentificationTypeChange={(type) =>
            setField("identificationType", type)
          }
          scan={values.identificationScan ?? null}
          filledFields={filledFromScan}
          onCaptured={(extracted, meta) => {
            const merged = mergeExtractedIdentification(values, extracted);
            setValues({ ...merged.values, identificationScan: meta });
            setFilledFromScan(merged.filled);
            setError(null);
          }}
          onClear={() => {
            setField("identificationScan", undefined);
            setFilledFromScan([]);
          }}
        />

        <TextInput
          label="Identification number"
          required
          value={values.identificationNumber}
          onChange={(event) =>
            setField("identificationNumber", event.target.value)
          }
          helperText="Filled from the scan when the ID number can be read. Used in duplicate checks."
        />

        <section className="space-y-4 border-t border-slate-200 pt-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Personal information
            </h2>
            <p className="text-sm text-slate-600">
              Record the customer&apos;s legal name and available demographic
              details.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <TextInput
              label="First name"
              required
              value={values.firstName}
              onChange={(event) => setField("firstName", event.target.value)}
            />
            <TextInput
              label="Middle name"
              value={values.middleName}
              onChange={(event) => setField("middleName", event.target.value)}
            />
            <TextInput
              label="Last name"
              required
              value={values.lastName}
              onChange={(event) => setField("lastName", event.target.value)}
            />
            <DatePicker
              label="Date of birth"
              value={values.dateOfBirth}
              onChange={(event) => setField("dateOfBirth", event.target.value)}
            />
            <TextInput
              label="Gender"
              value={values.gender}
              onChange={(event) => setField("gender", event.target.value)}
            />
          </div>
        </section>

        <section className="space-y-4 border-t border-slate-200 pt-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Contact and address
            </h2>
            <p className="text-sm text-slate-600">
              Email and phone are used by duplicate checks.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <TextInput
              label="Email"
              type="email"
              required
              value={values.email}
              onChange={(event) => setField("email", event.target.value)}
            />
            <TextInput
              label="Phone number"
              type="tel"
              required
              value={values.phone}
              onChange={(event) => setField("phone", event.target.value)}
            />
            <TextInput
              label="Alternative phone"
              type="tel"
              value={values.alternativePhone}
              onChange={(event) =>
                setField("alternativePhone", event.target.value)
              }
            />
            <TextInput
              label="Region"
              required
              value={values.region}
              onChange={(event) => setField("region", event.target.value)}
            />
            <TextInput
              label="City"
              required
              value={values.city}
              onChange={(event) => setField("city", event.target.value)}
            />
            <TextArea
              label="Address"
              required
              rows={3}
              className="md:col-span-2"
              value={values.address}
              onChange={(event) => setField("address", event.target.value)}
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

      <ConfirmDialog
        open={confirmOpen}
        title={
          mode === "create"
            ? "Create this customer anyway?"
            : "Save this customer anyway?"
        }
        description={`${duplicates.length} potential duplicate ${
          duplicates.length === 1 ? "record" : "records"
        } ${
          duplicates.length === 1 ? "is" : "are"
        } listed above. Confirm that you want to continue and record those customer IDs in the activity history.`}
        confirmLabel={mode === "create" ? "Create anyway" : "Save anyway"}
        intent="warning"
        onConfirm={handleDuplicateConfirmation}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
