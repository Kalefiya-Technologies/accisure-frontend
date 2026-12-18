"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertBanner,
  Button,
  CheckboxField,
  DatePicker,
  SelectDropdown,
  TextArea,
  TextInput,
} from "@/app/components/ui";
import type {
  Accident,
  InsuranceOpsState,
  OpsActionResult,
  ReportingChannel,
} from "@/app/lib/insurance-ops-types";
import {
  REPORTING_CHANNEL_OPTIONS,
  accidentToFormValues,
  accidentTypeSelectOptions,
  customerSelectOptions,
  emptyAccidentFormValues,
  toAccidentCreatePayload,
  vehicleSelectOptions,
  type AccidentFormValues,
} from "../accident-form-core";
import { AccidentLocationMap } from "@/app/components/map/AccidentLocationMap";
import {
  syncAccidentCategoriesFromServer,
  useAccidentCategories,
} from "../accident-category-store";
import type { AccidentCreateInput } from "@/app/lib/insurance-ops-core";
import { useCompanyApiSession } from "@/app/lib/use-company-api-session";
import { formatCoord, pointFromStrings } from "@/app/lib/openstreet-map";

export function AccidentForm({
  state,
  initialAccident,
  cancelHref,
  submit,
  onSuccess,
}: {
  state: InsuranceOpsState;
  initialAccident?: Accident;
  cancelHref: string;
  submit: (
    payload: AccidentCreateInput
  ) => OpsActionResult | Promise<OpsActionResult>;
  onSuccess: (accidentId: string) => void;
}) {
  const [values, setValues] = useState<AccidentFormValues>(() =>
    initialAccident
      ? accidentToFormValues(initialAccident)
      : emptyAccidentFormValues()
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const categories = useAccidentCategories();
  const apiMode = useCompanyApiSession();
  const [categoryError, setCategoryError] = useState<string | null>(null);

  useEffect(() => {
    if (!apiMode) return;
    void syncAccidentCategoriesFromServer().then((failure) =>
      setCategoryError(failure ?? null)
    );
  }, [apiMode]);

  const vehicleOptions = useMemo(
    () => vehicleSelectOptions(state, values.reportingCustomerId),
    [state, values.reportingCustomerId]
  );

  function setField<K extends keyof AccidentFormValues>(
    key: K,
    value: AccidentFormValues[K]
  ) {
    setValues((current) => {
      const next = { ...current, [key]: value };
      if (key === "vehicleId") {
        const vehicle = state.vehicles.find((entry) => entry.id === value);
        if (vehicle) next.vehicleRegistration = vehicle.registrationNumber;
      }
      if (key === "reportingCustomerId") {
        next.vehicleId = "";
      }
      return next;
    });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const payload = toAccidentCreatePayload(values, initialAccident);
    if (typeof payload === "string") {
      setError(payload);
      return;
    }
    setSubmitting(true);
    const result = await submit(payload);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? "Unable to save the accident.");
      return;
    }
    if (result.id) onSuccess(result.id);
  }

  return (
    <form className="space-y-6" onSubmit={handleSubmit}>
      {error ? <AlertBanner type="error" message={error} /> : null}
      {categoryError ? (
        <AlertBanner type="error" message={categoryError} />
      ) : null}

      <section className="space-y-4 rounded-lg border border-border bg-card p-5">
        <h2 className="text-base font-semibold text-midnight">Incident</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <SelectDropdown
            label="Reporting customer"
            required
            value={values.reportingCustomerId}
            options={customerSelectOptions(state)}
            onChange={(event) =>
              setField("reportingCustomerId", event.target.value)
            }
          />
          <SelectDropdown
            label="Reporting channel"
            required
            value={values.reportingChannel}
            options={REPORTING_CHANNEL_OPTIONS}
            onChange={(event) =>
              setField("reportingChannel", event.target.value as ReportingChannel)
            }
          />
          <DatePicker
            label="Accident date"
            required
            value={values.accidentDate}
            onChange={(event) => setField("accidentDate", event.target.value)}
          />
          <TextInput
            label="Accident time"
            required
            type="time"
            value={values.accidentTime}
            onChange={(event) => setField("accidentTime", event.target.value)}
          />
          <SelectDropdown
            label="Accident type"
            required
            value={values.accidentType}
            options={accidentTypeSelectOptions(
              categories.categories,
              initialAccident?.accidentType
            )}
            onChange={(event) => setField("accidentType", event.target.value)}
          />
          <TextInput
            className="md:col-span-2"
            label="Location"
            required
            value={values.location}
            onChange={(event) => setField("location", event.target.value)}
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
          <TextInput
            className="md:col-span-2"
            label="Road description"
            value={values.roadDescription}
            onChange={(event) => setField("roadDescription", event.target.value)}
          />
          <TextInput
            label="Latitude"
            value={values.latitude}
            onChange={(event) => setField("latitude", event.target.value)}
            helperText="Required. Search or pin the place on OpenStreetMap."
          />
          <TextInput
            label="Longitude"
            value={values.longitude}
            onChange={(event) => setField("longitude", event.target.value)}
          />
          <div className="md:col-span-2 space-y-2">
            <p className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
              OpenStreetMap
            </p>
            <AccidentLocationMap
              point={pointFromStrings(values.latitude, values.longitude)}
              interactive
              searchSeed={values.location}
              onPlaceLabel={(label) => setField("location", label)}
              onPick={(point) => {
                setValues((current) => ({
                  ...current,
                  latitude: formatCoord(point.latitude),
                  longitude: formatCoord(point.longitude),
                }));
              }}
            />
            <p className="text-xs text-navy/60">
              Search, use My Current Location, or drag the pin. Latitude and
              longitude are saved with the report.
            </p>
          </div>
          <TextArea
            className="md:col-span-2"
            label="Description"
            required
            rows={4}
            value={values.description}
            onChange={(event) => setField("description", event.target.value)}
          />
        </div>
      </section>

      <section className="space-y-4 rounded-lg border border-border bg-card p-5">
        <h2 className="text-base font-semibold text-midnight">
          People and vehicles
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <TextInput
            label="Driver name"
            required
            value={values.driverName}
            onChange={(event) => setField("driverName", event.target.value)}
          />
          <TextInput
            label="Driver phone"
            value={values.driverPhone}
            onChange={(event) => setField("driverPhone", event.target.value)}
          />
          <TextInput
            label="Driver licence"
            value={values.driverLicense}
            onChange={(event) => setField("driverLicense", event.target.value)}
          />
          <SelectDropdown
            label="Registered vehicle"
            value={values.vehicleId}
            options={vehicleOptions}
            onChange={(event) => setField("vehicleId", event.target.value)}
          />
          <TextInput
            label="Vehicle registration"
            required
            value={values.vehicleRegistration}
            onChange={(event) =>
              setField("vehicleRegistration", event.target.value)
            }
          />
          <TextInput
            label="Police report reference"
            value={values.policeReportRef}
            onChange={(event) => setField("policeReportRef", event.target.value)}
          />
          <div className="md:col-span-2">
            <CheckboxField
              checked={values.anotherPartyInvolved}
              onChange={(checked) => setField("anotherPartyInvolved", checked)}
              label="Another party was involved"
            />
          </div>
        </div>
      </section>

      <div className="flex flex-wrap justify-end gap-3">
        <Link href={cancelHref}>
          <Button type="button" variant="outline">
            Cancel
          </Button>
        </Link>
        <Button type="submit" variant="primary" loading={submitting}>
          {initialAccident ? "Save accident" : "Register accident"}
        </Button>
      </div>
    </form>
  );
}
