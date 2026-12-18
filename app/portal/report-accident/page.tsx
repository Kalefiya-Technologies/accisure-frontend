"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AccidentLocationMap } from "@/app/components/map/AccidentLocationMap";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import {
  AlertBanner,
  Button,
  PageHeader,
  PageLoader,
  SelectDropdown,
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { loadBackendTokens } from "@/app/lib/backend-session";
import { isCustomerApiSession, nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  formatCoord,
  pointFromStrings,
  requireAccidentPoint,
} from "@/app/lib/openstreet-map";
import {
  fetchCustomerPortalDashboard,
  reportPortalAccident,
  type PortalDashboardPayload,
} from "@/app/lib/portal-api";

export default function ReportAccidentPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [data, setData] = useState<PortalDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [accidentDate, setAccidentDate] = useState("");
  const [accidentTime, setAccidentTime] = useState("09:00");
  const [location, setLocation] = useState("");
  const [region, setRegion] = useState("Addis Ababa");
  const [city, setCity] = useState("Addis Ababa");
  const [categoryName, setCategoryName] = useState("Rear-End Collision");
  const [description, setDescription] = useState("");
  const [driverName, setDriverName] = useState("");
  const [otherPlate, setOtherPlate] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");

  useEffect(() => {
    if (!isCustomerApiSession() || loadBackendTokens()?.portal !== "CUSTOMER") {
      router.replace("/portal/login");
      return;
    }
    fetchCustomerPortalDashboard()
      .then((payload) => {
        setData(payload);
        const first = payload.customers[0];
        if (first) {
          setCustomerId(first.id);
          setVehicleId(first.vehicles[0]?.id ?? "");
          const category = first.accidentCategories?.find((item) => item.active)?.name;
          if (category) setCategoryName(category);
          setDriverName(
            [first.firstName, first.lastName].filter(Boolean).join(" ")
          );
        }
      })
      .catch((cause) => setError(nestErrorMessage(cause)))
      .finally(() => setLoading(false));
  }, [router]);

  const customer = useMemo(
    () => data?.customers.find((row) => row.id === customerId) ?? data?.customers[0],
    [data, customerId]
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!customer) {
      setError("No linked insurance customer is available for this account.");
      return;
    }
    if (!vehicleId) {
      setError("Select one of your registered vehicles.");
      return;
    }
    const pinned = requireAccidentPoint(latitude, longitude);
    if (typeof pinned === "string") {
      setError(pinned);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const saved = await reportPortalAccident({
        customerId: customer.id,
        accidentDate,
        accidentTime,
        location: location.trim(),
        region: region.trim(),
        city: city.trim(),
        categoryName,
        description: description.trim(),
        driverName: driverName.trim(),
        vehicleId,
        otherPlate: otherPlate.trim() || undefined,
        latitude: pinned.latitude,
        longitude: pinned.longitude,
      });
      showToast({
        type: "success",
        title: "Accident report submitted",
        message: `Reference ${saved.referenceNumber} is with ${customer.insurerName}.`,
      });
      router.push(`/portal/accidents/${saved.id}`);
    } catch (cause) {
      setError(nestErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <AuthPageShell maxWidth="lg">
        <PageLoader label="Loading your vehicles..." />
      </AuthPageShell>
    );
  }

  return (
    <div className="min-h-screen bg-page px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader
          title="Report an accident"
          description="File a roadside report against one of your linked insurance companies."
          actions={
            <Link
              href="/portal"
              className="rounded-md border border-border px-3 py-1.5 text-xs font-semibold text-navy hover:bg-card"
            >
              Back to portal
            </Link>
          }
        />
        {error ? <AlertBanner type="error" message={error} /> : null}
        {!customer ? (
          <AlertBanner
            type="info"
            title="No linked customer"
            message="An insurance company must register your profile before you can report an accident here."
          />
        ) : (
          <form onSubmit={handleSubmit} className={`${panel} space-y-4 p-5`}>
            <SelectDropdown
              label="Insurance company"
              value={customerId}
              onChange={(event) => {
                const next = event.target.value;
                setCustomerId(next);
                const row = data?.customers.find((item) => item.id === next);
                setVehicleId(row?.vehicles[0]?.id ?? "");
                const category = row?.accidentCategories?.find((item) => item.active)?.name;
                if (category) setCategoryName(category);
              }}
              options={(data?.customers ?? []).map((row) => ({
                value: row.id,
                label: row.insurerName,
              }))}
            />
            <SelectDropdown
              label="Your vehicle"
              required
              value={vehicleId}
              onChange={(event) => setVehicleId(event.target.value)}
              options={(customer.vehicles ?? []).map((vehicle) => ({
                value: vehicle.id,
                label: `${vehicle.registrationNumber} · ${vehicle.year} ${vehicle.make} ${vehicle.model}`,
              }))}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput
                label="Accident date"
                type="date"
                required
                value={accidentDate}
                onChange={(event) => setAccidentDate(event.target.value)}
              />
              <TextInput
                label="Accident time"
                type="time"
                required
                value={accidentTime}
                onChange={(event) => setAccidentTime(event.target.value)}
              />
            </div>
            <TextInput
              label="Location"
              required
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="Bole Road near Atlas Junction"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput
                label="Region"
                required
                value={region}
                onChange={(event) => setRegion(event.target.value)}
              />
              <TextInput
                label="City"
                required
                value={city}
                onChange={(event) => setCity(event.target.value)}
              />
            </div>
            <SelectDropdown
              label="Accident category"
              value={categoryName}
              onChange={(event) => setCategoryName(event.target.value)}
              options={(customer.accidentCategories?.length
                ? customer.accidentCategories
                : [{ id: "other", name: "Other", active: true }]
              ).map((category) => ({
                value: category.name,
                label: category.name,
              }))}
            />
            <TextInput
              label="Driver name"
              required
              value={driverName}
              onChange={(event) => setDriverName(event.target.value)}
            />
            <TextInput
              label="Other vehicle plate (optional)"
              value={otherPlate}
              onChange={(event) => setOtherPlate(event.target.value)}
            />
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
                OpenStreetMap
              </p>
              <AccidentLocationMap
                point={pointFromStrings(latitude, longitude)}
                interactive
                searchSeed={location}
                onPlaceLabel={setLocation}
                onPick={(point) => {
                  setLatitude(formatCoord(point.latitude));
                  setLongitude(formatCoord(point.longitude));
                }}
              />
            </div>
            <TextArea
              label="What happened"
              required
              rows={5}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe the collision, injuries, and vehicles involved."
            />
            <Button type="submit" variant="primary" loading={busy}>
              Submit accident report
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
