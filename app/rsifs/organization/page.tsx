"use client";

import { useEffect, useState } from "react";
import { AlertBanner, Button, PageHeader, TextInput } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import { rsifsOrganization, updateRsifsOrganization } from "@/app/lib/rsifs-api";
import { RsifsGuard } from "../_components/RsifsGuard";

export default function RsifsOrganizationPage() {
  const [legalName, setLegalName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [region, setRegion] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    rsifsOrganization()
      .then((row) => {
        setLegalName(String(row.legalName ?? ""));
        setContactEmail(String(row.contactEmail ?? ""));
        setContactPhone(String(row.contactPhone ?? ""));
        setRegion(String(row.region ?? ""));
        setCity(String(row.city ?? ""));
        setAddress(String(row.address ?? ""));
        setStatus(String(row.status ?? ""));
      })
      .catch((caught) => setError(nestErrorMessage(caught)));
  }, []);

  return (
    <RsifsGuard breadcrumbs={[{ label: "Organization" }]}>
      <div className="space-y-5">
        <PageHeader title="RSIFS organization" description="Maintain organizational contact information. Formula automation remains disabled until official rules are confirmed." />
        {error ? <AlertBanner type="error" message={error} /> : null}
        {saved ? <AlertBanner type="success" message="Organization information saved." /> : null}
        <section className={`${panel} grid gap-3 p-5 md:grid-cols-2`}>
          <TextInput label="Legal name" value={legalName} onChange={(event) => setLegalName(event.target.value)} />
          <TextInput label="Contact email" value={contactEmail} onChange={(event) => setContactEmail(event.target.value)} />
          <TextInput label="Contact phone" value={contactPhone} onChange={(event) => setContactPhone(event.target.value)} />
          <TextInput label="Region" value={region} onChange={(event) => setRegion(event.target.value)} />
          <TextInput label="City" value={city} onChange={(event) => setCity(event.target.value)} />
          <TextInput label="Address" value={address} onChange={(event) => setAddress(event.target.value)} />
          <p className="text-sm text-navy/70">Status: {status}</p>
          <Button
            onClick={() =>
              updateRsifsOrganization({ legalName, contactEmail, contactPhone, region, city, address })
                .then(() => setSaved(true))
                .catch((caught) => setError(nestErrorMessage(caught)))
            }
          >
            Save organization
          </Button>
        </section>
      </div>
    </RsifsGuard>
  );
}
