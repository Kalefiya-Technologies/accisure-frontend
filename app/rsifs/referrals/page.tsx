"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertBanner, Button, PageHeader, SelectDropdown, TextArea, TextInput } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import { createRsifsReferral, rsifsReferrals } from "@/app/lib/rsifs-api";
import { RsifsGuard } from "../_components/RsifsGuard";

export default function RsifsReferralsPage() {
  const { hasPermission } = useAuth();
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [accidentDate, setAccidentDate] = useState("");
  const [accidentLocation, setAccidentLocation] = useState("");
  const [vehicleIdentification, setVehicleIdentification] = useState("");
  const [vehicleCoverStatus, setVehicleCoverStatus] = useState("UNKNOWN");
  const [description, setDescription] = useState("");
  const [referringOrganizationName, setReferringOrganizationName] = useState("");
  const [victimName, setVictimName] = useState("");
  const [outcome, setOutcome] = useState("TEMPORARY_INJURY");

  async function reload() {
    setRows(await rsifsReferrals());
  }

  useEffect(() => {
    reload().catch((caught) => setError(nestErrorMessage(caught)));
  }, []);

  return (
    <RsifsGuard breadcrumbs={[{ label: "Referrals" }]}>
      <div className="space-y-5">
        <PageHeader
          title="Accident referrals"
          description="Review referred accidents, evidence, and victim information. A police report does not automatically establish eligibility."
        />
        {error ? <AlertBanner type="error" message={error} /> : null}
        {hasPermission("rsifs:claim:register") ? (
          <section className={`${panel} grid gap-3 p-5 md:grid-cols-2`}>
            <h2 className="text-sm font-semibold text-navy md:col-span-2">Register a referred accident</h2>
            <TextInput label="Accident date" type="date" value={accidentDate} onChange={(event) => setAccidentDate(event.target.value)} />
            <TextInput label="Accident location" value={accidentLocation} onChange={(event) => setAccidentLocation(event.target.value)} />
            <TextInput label="Vehicle identification" value={vehicleIdentification} onChange={(event) => setVehicleIdentification(event.target.value)} />
            <SelectDropdown
              label="Vehicle cover status"
              value={vehicleCoverStatus}
              onChange={(event) => setVehicleCoverStatus(event.target.value)}
              options={[
                { value: "UNINSURED", label: "Uninsured" },
                { value: "UNIDENTIFIED", label: "Unidentified" },
                { value: "INSURED", label: "Insured" },
                { value: "UNKNOWN", label: "Unknown" },
              ]}
            />
            <TextInput label="Referring organization" value={referringOrganizationName} onChange={(event) => setReferringOrganizationName(event.target.value)} />
            <TextInput label="Victim full name" value={victimName} onChange={(event) => setVictimName(event.target.value)} />
            <SelectDropdown
              label="Victim outcome"
              value={outcome}
              onChange={(event) => setOutcome(event.target.value)}
              options={[
                { value: "TEMPORARY_INJURY", label: "Temporary injury" },
                { value: "PERMANENT_INJURY", label: "Permanent injury" },
                { value: "DEATH", label: "Death" },
              ]}
            />
            <div className="md:col-span-2">
              <TextArea label="Accident description" value={description} onChange={(event) => setDescription(event.target.value)} />
            </div>
            <Button
              onClick={() =>
                createRsifsReferral({
                  accidentDate,
                  accidentLocation,
                  vehicleIdentification,
                  vehicleCoverStatus,
                  description,
                  referringOrganizationName,
                  victims: [{ fullName: victimName, outcome }],
                })
                  .then(reload)
                  .catch((caught) => setError(nestErrorMessage(caught)))
              }
            >
              Register referral
            </Button>
          </section>
        ) : null}
        <div className={`${panel} divide-y divide-navy/10`}>
          {rows.map((row) => (
            <Link key={String(row.id)} href={`/rsifs/referrals/${row.id}`} className="block p-4 hover:bg-mist">
              <p className="font-semibold text-navy">{String(row.referenceNumber)}</p>
              <p className="text-sm text-navy/70">
                {String(row.referringOrganizationName)} · {String(row.status)} · {String(row.vehicleCoverStatus)}
              </p>
            </Link>
          ))}
          {rows.length === 0 && !error ? (
            <p className="p-4 text-sm text-navy/60">No referrals have been received yet.</p>
          ) : null}
        </div>
      </div>
    </RsifsGuard>
  );
}
