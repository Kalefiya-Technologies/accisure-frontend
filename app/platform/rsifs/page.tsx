"use client";

import { useEffect, useState } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { AlertBanner, Button, PageHeader, TextInput } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  platformRsifsOrganizations,
  registerPlatformRsifsOrganization,
  setPlatformRsifsStatus,
} from "@/app/lib/rsifs-api";

export default function PlatformRsifsPage() {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [legalName, setLegalName] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [adminFirstName, setAdminFirstName] = useState("");
  const [adminLastName, setAdminLastName] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [created, setCreated] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    setRows(await platformRsifsOrganizations());
  }

  useEffect(() => {
    reload().catch((caught) => setError(nestErrorMessage(caught)));
  }, []);

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "RSIFS organizations" }]}>
        <div className="space-y-5">
          <PageHeader
            title="RSIFS organizations"
            description="Register the RSIFS workspace separately from insurance companies. Do not create sample production records."
          />
          {error ? <AlertBanner type="error" message={error} /> : null}
          {created ? <AlertBanner type="success" message={created} /> : null}
          <section className={`${panel} grid gap-3 p-5 md:grid-cols-2`}>
            <TextInput label="Legal name" value={legalName} onChange={(event) => setLegalName(event.target.value)} />
            <TextInput label="Registration number" value={registrationNumber} onChange={(event) => setRegistrationNumber(event.target.value)} />
            <TextInput label="Contact email" value={contactEmail} onChange={(event) => setContactEmail(event.target.value)} />
            <TextInput label="Administrator first name" value={adminFirstName} onChange={(event) => setAdminFirstName(event.target.value)} />
            <TextInput label="Administrator last name" value={adminLastName} onChange={(event) => setAdminLastName(event.target.value)} />
            <TextInput label="Administrator phone" value={adminPhone} onChange={(event) => setAdminPhone(event.target.value)} />
            <Button
              onClick={() =>
                registerPlatformRsifsOrganization({
                  legalName,
                  registrationNumber,
                  contactEmail,
                  adminFirstName,
                  adminLastName,
                  adminPhone,
                })
                  .then((result) => {
                    const administrator = (result.administrator ?? {}) as Record<string, unknown>;
                    setCreated(
                      `Organization registered. Administrator login ${String(administrator.loginId)}. Temporary password ${String(administrator.temporaryPassword)}`
                    );
                    return reload();
                  })
                  .catch((caught) => setError(nestErrorMessage(caught)))
              }
            >
              Register RSIFS organization
            </Button>
          </section>
          <div className={`${panel} divide-y divide-navy/10`}>
            {rows.map((row) => (
              <div key={String(row.id)} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                <p>{String(row.legalName)} · {String(row.registrationNumber)} · {String(row.status)}</p>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setPlatformRsifsStatus(String(row.id), "SUSPENDED").then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Suspend</Button>
                  <Button size="sm" variant="outline" onClick={() => setPlatformRsifsStatus(String(row.id), "ACTIVE").then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Activate</Button>
                  <Button size="sm" variant="outline" onClick={() => setPlatformRsifsStatus(String(row.id), "INACTIVE").then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Deactivate</Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </AppShell>
    </RoleGuard>
  );
}
