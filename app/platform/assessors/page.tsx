"use client";

import { useEffect, useState } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  AlertBanner,
  Button,
  CheckboxField,
  PageHeader,
  StatusBadge,
  TextInput,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  EXTERNAL_ASSESSMENT_SCOPES,
  listPlatformAssessorFirms,
  registerPlatformAssessorFirm,
  scopeLabel,
  setPlatformAssessorFirmStatus,
  type AssessorOrganization,
  type ExternalAssessmentScope,
} from "@/app/lib/assessor-api";

export default function PlatformAssessorsPage() {
  const [rows, setRows] = useState<AssessorOrganization[]>([]);
  const [firmName, setFirmName] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [specializations, setSpecializations] = useState<
    ExternalAssessmentScope[]
  >(["ACCIDENT_INVESTIGATION", "DAMAGE_VALUATION"]);
  const [region, setRegion] = useState("");
  const [city, setCity] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [adminFirstName, setAdminFirstName] = useState("");
  const [adminLastName, setAdminLastName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [created, setCreated] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function reload() {
    setRows(await listPlatformAssessorFirms());
  }

  useEffect(() => {
    reload().catch((caught) => setError(nestErrorMessage(caught)));
  }, []);

  function toggleSpec(scope: ExternalAssessmentScope, checked: boolean) {
    setSpecializations((prev) =>
      checked
        ? Array.from(new Set([...prev, scope]))
        : prev.filter((item) => item !== scope)
    );
  }

  async function handleRegister(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setCreated(null);
    setSubmitting(true);
    try {
      const result = await registerPlatformAssessorFirm({
        firmName,
        licenseNumber,
        specializations,
        region,
        city,
        contactEmail,
        contactPhone,
        adminFirstName,
        adminLastName,
        adminEmail,
        adminPhone,
      });
      setCreated(
        `Assessor firm registered (${result.organization.licenseNumber}). Firm Admin login: ${result.administrator.loginId} · Temporary password: ${result.administrator.temporaryPassword}`
      );
      setFirmName("");
      setLicenseNumber("");
      setRegion("");
      setCity("");
      setContactEmail("");
      setContactPhone("");
      setAdminFirstName("");
      setAdminLastName("");
      setAdminEmail("");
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
      <AppShell breadcrumbs={[{ label: "Independent Assessors" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Independent loss assessor firms"
            description="Register licensed external loss assessor and accident investigation firms separately from insurance companies, and provision each firm's initial Administrator."
          />
          {error ? <AlertBanner type="error" message={error} /> : null}
          {created ? <AlertBanner type="success" message={created} /> : null}

          <form
            onSubmit={handleRegister}
            className={`${panel} grid gap-3 p-5 md:grid-cols-2`}
          >
            <h2 className="md:col-span-2 text-sm font-semibold text-midnight">
              Register licensed assessor firm &amp; initial Administrator
            </h2>
            <TextInput
              label="Firm name"
              required
              placeholder="e.g. Ethio Independent Loss Assessors PLC"
              value={firmName}
              onChange={(event) => setFirmName(event.target.value)}
            />
            <TextInput
              label="License number"
              required
              placeholder="e.g. NBE-LA-0042"
              value={licenseNumber}
              onChange={(event) => setLicenseNumber(event.target.value)}
            />
            <div className="md:col-span-2 space-y-2">
              <p className="text-sm font-medium text-midnight">Specializations</p>
              <div className="flex flex-wrap gap-4">
                {EXTERNAL_ASSESSMENT_SCOPES.map((item) => (
                  <CheckboxField
                    key={item.value}
                    checked={specializations.includes(item.value)}
                    onChange={(checked) => toggleSpec(item.value, checked)}
                    label={item.label}
                  />
                ))}
              </div>
            </div>
            <TextInput
              label="Region (optional)"
              value={region}
              onChange={(event) => setRegion(event.target.value)}
            />
            <TextInput
              label="City (optional)"
              value={city}
              onChange={(event) => setCity(event.target.value)}
            />
            <TextInput
              label="Firm contact email"
              type="email"
              required
              value={contactEmail}
              onChange={(event) => setContactEmail(event.target.value)}
            />
            <TextInput
              label="Firm phone (optional)"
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
              label="Administrator email (defaults to firm contact email)"
              type="email"
              value={adminEmail}
              onChange={(event) => setAdminEmail(event.target.value)}
            />
            <TextInput
              label="Administrator phone (Ethiopian mobile)"
              required
              value={adminPhone}
              onChange={(event) => setAdminPhone(event.target.value)}
            />
            <div className="md:col-span-2">
              <Button type="submit" variant="primary" loading={submitting}>
                Register assessor firm
              </Button>
            </div>
          </form>

          <div className={`${panel} divide-y divide-navy/10`}>
            {rows.length === 0 ? (
              <p className="p-4 text-sm text-navy/65">
                No independent assessor firms registered yet.
              </p>
            ) : (
              rows.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm"
                >
                  <div>
                    <p className="font-medium text-midnight">
                      {row.firmName} ·{" "}
                      <span className="font-mono text-xs">{row.licenseNumber}</span>
                    </p>
                    <p className="text-xs text-navy/65">
                      {[
                        row.city,
                        row.region,
                        row.contactEmail,
                        row.specializations.map(scopeLabel).join(", "),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={row.status ?? "ACTIVE"} showDot />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setPlatformAssessorFirmStatus(row.id, "SUSPENDED")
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
                        setPlatformAssessorFirmStatus(row.id, "ACTIVE")
                          .then(reload)
                          .catch((caught) => setError(nestErrorMessage(caught)))
                      }
                    >
                      Activate
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setPlatformAssessorFirmStatus(row.id, "INACTIVE")
                          .then(reload)
                          .catch((caught) => setError(nestErrorMessage(caught)))
                      }
                    >
                      Deactivate
                    </Button>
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
