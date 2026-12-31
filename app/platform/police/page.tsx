"use client";

import { useEffect, useState } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  AlertBanner,
  Button,
  PageHeader,
  StatusBadge,
  TextInput,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  fetchPlatformPoliceAuthorizationDocUrl,
  platformPoliceOrganizations,
  registerPlatformPoliceOrganization,
  setPlatformPoliceStatus,
  type PoliceOrganizationSummary,
} from "@/app/lib/police-api";

export default function PlatformPolicePage() {
  const [rows, setRows] = useState<PoliceOrganizationSummary[]>([]);
  const [stationName, setStationName] = useState("");
  const [stationCode, setStationCode] = useState("");
  const [region, setRegion] = useState("");
  const [city, setCity] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [adminFirstName, setAdminFirstName] = useState("");
  const [adminLastName, setAdminLastName] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [created, setCreated] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function reload() {
    setRows(await platformPoliceOrganizations());
  }

  useEffect(() => {
    let cancelled = false;
    platformPoliceOrganizations()
      .then((items) => {
        if (!cancelled) setRows(items);
      })
      .catch((caught) => {
        if (!cancelled) setError(nestErrorMessage(caught));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleRegister(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setCreated(null);
    setSubmitting(true);
    try {
      const result = await registerPlatformPoliceOrganization({
        stationName,
        stationCode,
        region,
        city,
        contactEmail,
        contactPhone,
        adminFirstName,
        adminLastName,
        adminPhone,
      });
      setCreated(
        `Station registered (${result.organization.stationCode}). Police Admin login: ${result.administrator.loginId} · Temporary password: ${result.administrator.temporaryPassword}`
      );
      setStationName("");
      setStationCode("");
      setRegion("");
      setCity("");
      setContactEmail("");
      setContactPhone("");
      setAdminFirstName("");
      setAdminLastName("");
      setAdminPhone("");
      await reload();
    } catch (caught) {
      setError(nestErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "Traffic Police Stations" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Traffic Police stations"
            description="Register external Traffic Police stations independently of insurance companies and provision each station's initial Police Administrator."
          />
          {error ? <AlertBanner type="error" message={error} /> : null}
          {created ? <AlertBanner type="success" message={created} /> : null}
          <form
            onSubmit={handleRegister}
            className={`${panel} grid gap-3 p-5 md:grid-cols-2`}
          >
            <h2 className="md:col-span-2 text-sm font-semibold text-midnight">
              Register station &amp; initial Police Administrator
            </h2>
            <TextInput
              label="Station name"
              required
              placeholder="e.g. Addis Ababa Bole Traffic Police Division"
              value={stationName}
              onChange={(event) => setStationName(event.target.value)}
            />
            <TextInput
              label="Station code"
              required
              placeholder="e.g. AA-BOLE-TP-01"
              value={stationCode}
              onChange={(event) => setStationCode(event.target.value)}
            />
            <TextInput
              label="Region (optional)"
              placeholder="e.g. Addis Ababa"
              value={region}
              onChange={(event) => setRegion(event.target.value)}
            />
            <TextInput
              label="City (optional)"
              placeholder="e.g. Addis Ababa"
              value={city}
              onChange={(event) => setCity(event.target.value)}
            />
            <TextInput
              label="Contact / Admin email"
              type="email"
              required
              value={contactEmail}
              onChange={(event) => setContactEmail(event.target.value)}
            />
            <TextInput
              label="Station phone (optional)"
              value={contactPhone}
              onChange={(event) => setContactPhone(event.target.value)}
            />
            <TextInput
              label="Administrator first name"
              required
              value={adminFirstName}
              onChange={(event) => setAdminFirstName(event.target.value)}
            />
            <TextInput
              label="Administrator last name"
              required
              value={adminLastName}
              onChange={(event) => setAdminLastName(event.target.value)}
            />
            <TextInput
              label="Administrator phone (optional)"
              value={adminPhone}
              onChange={(event) => setAdminPhone(event.target.value)}
            />
            <div className="md:col-span-2">
              <Button type="submit" variant="primary" loading={submitting}>
                Register Traffic Police station
              </Button>
            </div>
          </form>

          <div className={`${panel} divide-y divide-navy/10`}>
            {rows.length === 0 ? (
              <p className="p-4 text-sm text-navy/65">
                No Traffic Police stations registered yet.
              </p>
            ) : (
              rows.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm"
                >
                  <div>
                    <p className="font-medium text-midnight">
                      {row.stationName} ·{" "}
                      <span className="font-mono text-xs">{row.stationCode}</span>
                    </p>
                    <p className="text-xs text-navy/65">
                      {[row.subCityOrZone, row.woreda, row.city, row.region, row.contactEmail]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {row.rejectionReason ? (
                      <p className="mt-1 text-xs text-danger">
                        Reason: {row.rejectionReason}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={row.status ?? "ACTIVE"} showDot />
                    {row.authorizationDocFileName ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          fetchPlatformPoliceAuthorizationDocUrl(row.id)
                            .then((url) => window.open(url, "_blank", "noopener,noreferrer"))
                            .catch((caught) => setError(nestErrorMessage(caught)))
                        }
                      >
                        Authorization letter
                      </Button>
                    ) : null}
                    {row.status === "PENDING" ? (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            setPlatformPoliceStatus(row.id, "ACTIVE")
                              .then(reload)
                              .catch((caught) => setError(nestErrorMessage(caught)))
                          }
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const reason = window.prompt("Rejection reason (optional):") ?? "";
                            setPlatformPoliceStatus(row.id, "REJECTED", reason)
                              .then(reload)
                              .catch((caught) => setError(nestErrorMessage(caught)));
                          }}
                        >
                          Reject
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setPlatformPoliceStatus(row.id, "SUSPENDED")
                              .then(reload)
                              .catch((caught) => setError(nestErrorMessage(caught)))
                          }
                        >
                          Suspend
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setPlatformPoliceStatus(row.id, "ACTIVE")
                              .then(reload)
                              .catch((caught) => setError(nestErrorMessage(caught)))
                          }
                        >
                          Activate
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </AppShell>
    </RoleGuard>
  );
}
