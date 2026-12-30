"use client";

import { useEffect, useState } from "react";
import { AlertBanner, Button, PageHeader, SelectDropdown, TextInput } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import { createRsifsEmployee, rsifsEmployees, setRsifsEmployeeRole, setRsifsEmployeeStatus } from "@/app/lib/rsifs-api";
import { RsifsGuard } from "../_components/RsifsGuard";

export default function RsifsEmployeesPage() {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("RSIFS_CLAIMS_OFFICER");
  const [created, setCreated] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    setRows(await rsifsEmployees());
  }

  useEffect(() => {
    reload().catch((caught) => setError(nestErrorMessage(caught)));
  }, []);

  return (
    <RsifsGuard breadcrumbs={[{ label: "Employees" }]}>
      <div className="space-y-5">
        <PageHeader title="RSIFS employees" description="Create employee accounts, assign one RSIFS role, and suspend or deactivate access." />
        {error ? <AlertBanner type="error" message={error} /> : null}
        {created ? <AlertBanner type="success" message={created} /> : null}
        <section className={`${panel} grid gap-3 p-5 md:grid-cols-2`}>
          <TextInput label="First name" value={firstName} onChange={(event) => setFirstName(event.target.value)} />
          <TextInput label="Last name" value={lastName} onChange={(event) => setLastName(event.target.value)} />
          <TextInput label="Phone" value={phone} onChange={(event) => setPhone(event.target.value)} />
          <SelectDropdown
            label="Role"
            value={role}
            onChange={(event) => setRole(event.target.value)}
            options={[
              { value: "RSIFS_ADMIN", label: "Administrator" },
              { value: "RSIFS_CLAIMS_OFFICER", label: "Claims Officer" },
              { value: "RSIFS_ASSESSOR", label: "Assessor" },
              { value: "RSIFS_COMMITTEE_APPROVER", label: "Committee Approver" },
              { value: "RSIFS_PAYMENT_OFFICER", label: "Payment Officer" },
              { value: "RSIFS_AUDITOR", label: "Auditor" },
            ]}
          />
          <Button
            onClick={() =>
              createRsifsEmployee({ firstName, lastName, phone, role })
                .then((result) => {
                  setCreated(`Employee created. Login: ${String(result.loginId)}. Temporary password: ${String(result.temporaryPassword)}`);
                  return reload();
                })
                .catch((caught) => setError(nestErrorMessage(caught)))
            }
          >
            Create employee
          </Button>
        </section>
        <div className={`${panel} divide-y divide-navy/10`}>
          {rows.map((row) => (
            <div key={String(row.id)} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
              <p>{String(row.firstName)} {String(row.lastName)} · {String((row.roles as string[] | undefined)?.[0] ?? "")} · {String(row.status)}</p>
              <div className="flex flex-wrap items-end gap-2">
                <SelectDropdown
                  label="Role"
                  value={String((row.roles as string[] | undefined)?.[0] ?? "RSIFS_CLAIMS_OFFICER")}
                  onChange={(event) =>
                    setRsifsEmployeeRole(String(row.id), event.target.value)
                      .then(reload)
                      .catch((caught) => setError(nestErrorMessage(caught)))
                  }
                  options={[
                    { value: "RSIFS_ADMIN", label: "Administrator" },
                    { value: "RSIFS_CLAIMS_OFFICER", label: "Claims Officer" },
                    { value: "RSIFS_ASSESSOR", label: "Assessor" },
                    { value: "RSIFS_COMMITTEE_APPROVER", label: "Committee Approver" },
                    { value: "RSIFS_PAYMENT_OFFICER", label: "Payment Officer" },
                    { value: "RSIFS_AUDITOR", label: "Auditor" },
                  ]}
                />
                <Button size="sm" variant="outline" onClick={() => setRsifsEmployeeStatus(String(row.id), "SUSPENDED").then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Suspend</Button>
                <Button size="sm" variant="outline" onClick={() => setRsifsEmployeeStatus(String(row.id), "ACTIVE").then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Activate</Button>
                <Button size="sm" variant="outline" onClick={() => setRsifsEmployeeStatus(String(row.id), "INACTIVE").then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Deactivate</Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </RsifsGuard>
  );
}
