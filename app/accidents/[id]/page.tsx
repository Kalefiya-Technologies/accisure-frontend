"use client";

import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AccidentDetailShell } from "@/app/accidents/_components/AccidentDetailShell";
import { CompanyAssessorSection } from "@/app/components/assessors/CompanyAssessorSection";
import { AccidentLocationMap } from "@/app/components/map/AccidentLocationMap";
import {
  accidentEditHref,
  accidentReviewHref,
  canEditAccidentFacts,
  isAccidentEligibleForClaim,
  isLinkedAccident,
} from "@/app/accidents/accident-list-core";
import { EMPTY_AUTHORITY, readAuthority, saveAuthorityReferral, subscribeAuthority } from "@/app/authority/authority-store";
import {
  AlertBanner,
  Button,
  PageLoader,
  SelectDropdown,
  TextArea,
  TextInput,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { accidentVisibleToInsurer, presentAccident } from "@/app/lib/insurer-scope";
import { accidentAllowedForPortal, isBasicPortalRole } from "@/app/lib/record-access";
import { useStaffInsurerScope } from "@/app/lib/use-staff-insurer";
import { formatDisplayDate } from "@/app/lib/date-utils";
import {
  listCompanyPoliceOrganizations,
  type PoliceOrganizationSummary,
} from "@/app/lib/police-api";
import { presentPoliceInvestigation } from "@/app/police/police-core";
import {
  EMPTY_POLICE,
  readPolice,
  savePoliceInvestigation,
  subscribePolice,
  syncPoliceFromServer,
} from "@/app/police/police-store";
import { customerDisplayName } from "@/app/vehicles/vehicle-list-core";
import {
  companyRsifsOrganizations,
  companyRsifsReferrals,
  createCompanyRsifsReferral,
} from "@/app/lib/rsifs-api";
import { isCompanyApiSession, nestErrorMessage } from "@/app/lib/nest-fetch";

function Field({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
        {label}
      </dt>
      <dd className="mt-1 wrap-anywhere text-sm text-midnight">
        {value || "Not provided"}
      </dd>
    </div>
  );
}

function AccidentDetailContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { currentUser, effectivePermissions, hasPermission } = useAuth();
  const { state } = useInsuranceOps();
  const insurerScope = useStaffInsurerScope();
  const policeState = useSyncExternalStore(subscribePolice, readPolice, () => EMPTY_POLICE);
  const authorityState = useSyncExternalStore(
    subscribeAuthority,
    readAuthority,
    () => EMPTY_AUTHORITY
  );
  const [referralError, setReferralError] = useState("");
  const [policeStations, setPoliceStations] = useState<PoliceOrganizationSummary[]>([]);
  const [policeStationId, setPoliceStationId] = useState("");
  const [authorityName, setAuthorityName] = useState("");
  const [authorityReason, setAuthorityReason] = useState("");
  const [rsifsOrganizations, setRsifsOrganizations] = useState<Array<{ id: string; legalName: string }>>([]);
  const [rsifsOrganizationId, setRsifsOrganizationId] = useState("");
  const [rsifsVictimName, setRsifsVictimName] = useState("");
  const [rsifsVictimOutcome, setRsifsVictimOutcome] = useState("TEMPORARY_INJURY");
  const [rsifsCoverStatus, setRsifsCoverStatus] = useState("UNKNOWN");
  const [rsifsMessage, setRsifsMessage] = useState("");
  const [rsifsReferralStatus, setRsifsReferralStatus] = useState<string | null>(null);
  const basicPortal = isBasicPortalRole(currentUser?.roles);

  useEffect(() => {
    void syncPoliceFromServer();
    if (!hasPermission("police:refer") || !isCompanyApiSession()) return;
    listCompanyPoliceOrganizations()
      .then((rows) => {
        setPoliceStations(rows);
        if (rows.length > 0) {
          setPoliceStationId((prev) => prev || rows[0].id);
        }
      })
      .catch((caught) => setReferralError(nestErrorMessage(caught)));
  }, [hasPermission]);

  useEffect(() => {
    if (!hasPermission("rsifs:refer") || !id) return;
    companyRsifsReferrals()
      .then((rows) => {
        const match = rows.find((row) => String(row.sourceAccidentId) === id);
        if (!match) {
          setRsifsReferralStatus(null);
          return;
        }
        setRsifsReferralStatus(
          `${String(match.referenceNumber)} · ${String(match.status)}${
            match.decisionReason ? ` · ${String(match.decisionReason)}` : ""
          }`
        );
      })
      .catch((caught) => setRsifsMessage(nestErrorMessage(caught)));
  }, [hasPermission, id]);
  const found = state.accidents.find((entry) => entry.id === id);
  const portalAllowed =
    !found ||
    accidentAllowedForPortal({
      roles: currentUser?.roles,
      accidentId: found.id,
      policeAccidentIds: policeState.investigations.map((entry) => entry.accidentId),
      authorityAccidentIds: authorityState.referrals.map((entry) => entry.accidentId),
    });
  const visible =
    found && portalAllowed && accidentVisibleToInsurer(state, found, insurerScope)
      ? found
      : undefined;
  const accident = visible ? presentAccident(state, visible, insurerScope) : undefined;
  const actor = currentUser
    ? {
        accountId: currentUser.id,
        name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
        permissions: effectivePermissions,
      }
    : null;
  const policeUpdates =
    actor && accident
      ? policeState.investigations.flatMap((entry) => {
          if (entry.accidentId !== accident.id) return [];
          const presented = presentPoliceInvestigation(entry, actor);
          return presented ? [presented] : [];
        })
      : [];
  const openPoliceCase = policeState.investigations.find(
    (entry) => entry.accidentId === id && entry.status !== "Closed"
  );
  const customer =
    accident?.reportingCustomerVisible
      ? state.customers.find((entry) => entry.id === accident.reportingCustomerId)
      : undefined;

  const canEdit = hasPermission("accident:edit");
  const canReview = hasPermission("accident:review");
  const canCreateClaim = hasPermission("claim:create");
  const linked = accident ? isLinkedAccident(accident) : false;

  return (
    <AccidentDetailShell
      accidentId={id}
      actions={
        accident && !linked ? (
          <>
            {canEdit && canEditAccidentFacts(accident.status) && (
              <Button
                variant="outline"
                onClick={() => router.push(accidentEditHref(accident.id))}
              >
                Edit
              </Button>
            )}
            {canReview && (
              <Button
                variant="outline"
                onClick={() => router.push(accidentReviewHref(accident.id))}
              >
                Review
              </Button>
            )}
            {canCreateClaim &&
              isAccidentEligibleForClaim(accident.status) && (
                <Button
                  variant="primary"
                  onClick={() =>
                    router.push(`/claims/new?accidentId=${accident.id}`)
                  }
                >
                  Create claim
                </Button>
              )}
          </>
        ) : null
      }
    >
      {accident && linked && (
        <section className={`${panel} space-y-4 p-5`}>
          <AlertBanner
            type="info"
            message="Another insurer reported this accident. Only the details about your insured vehicles are shared."
          />
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Reference" value={accident.referenceNumber} />
            <Field
              label="Date / time"
              value={`${formatDisplayDate(accident.accidentDate)} ${accident.accidentTime}`}
            />
            <Field label="Category" value={accident.accidentType} />
            <Field label="Location" value={accident.location} />
            <Field label="Region" value={accident.region} />
            <Field label="City" value={accident.city} />
            <Field
              label="Police report reference"
              value={accident.policeReportRef}
            />
            <Field label="Driver" value={accident.driver.name} />
            <Field
              label="Other parties"
              value={
                accident.otherParties.map((person) => person.name).join(", ") ||
                undefined
              }
            />
          </dl>
        </section>
      )}
      {accident && !linked && (
        <div className="space-y-4">
          <section className={`${panel} space-y-4 p-5`}>
            <h2 className="text-sm font-semibold text-midnight">
              Incident details
            </h2>
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Reference" value={accident.referenceNumber} />
              <Field
                label="Date / time"
                value={`${formatDisplayDate(accident.accidentDate)} ${accident.accidentTime}`}
              />
              <Field label="Category" value={accident.accidentType} />
              <Field label="Location" value={accident.location} />
              <Field label="Region" value={accident.region} />
              <Field label="City" value={accident.city} />
              <Field
                label="Road description"
                value={accident.roadDescription}
              />
              <Field
                label="GPS"
                value={
                  accident.latitude != null && accident.longitude != null
                    ? `${accident.latitude}, ${accident.longitude}`
                    : undefined
                }
              />
              <Field
                label="Reporter type"
                value={accident.reporterType}
              />
              <Field
                label="Reporter relationship"
                value={accident.reporterRelationship}
              />
              <Field label="Reporting channel" value={accident.reportingChannel} />
              <Field
                label="Weather"
                value={accident.weatherConditions}
              />
              <Field label="Road conditions" value={accident.roadConditions} />
              <Field
                label="Police report reference"
                value={accident.policeReportRef}
              />
              <Field
                label="Another party involved"
                value={accident.anotherPartyInvolved ? "Yes" : "No"}
              />
            </dl>
            {accident.latitude != null && accident.longitude != null ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
                  OpenStreetMap
                </p>
                <AccidentLocationMap
                  point={{
                    latitude: accident.latitude,
                    longitude: accident.longitude,
                  }}
                />
              </div>
            ) : null}
            <Field label="Description" value={accident.description} />
            <p className="text-xs text-navy/60">
              This accident record is not a claim. An eligible insurer opens a
              separate claim when coverage applies. Police investigation and any
              authority referral are optional and keep their own statuses.
            </p>
          </section>

          <section className={`${panel} space-y-4 p-5`}>
            <h2 className="text-sm font-semibold text-midnight">
              People & customer
            </h2>
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {basicPortal ? (
                <Field label="Reporter" value={accident.reporterRelationship} />
              ) : (
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
                    Reporting customer
                  </dt>
                  <dd className="mt-1 text-sm">
                    {customer ? (
                      <Link
                        href={`/customers/${customer.id}`}
                        className="font-semibold text-primary hover:underline"
                      >
                        {customerDisplayName(customer)}
                      </Link>
                    ) : accident.reportingCustomerVisible ? (
                      accident.reportingCustomerId
                    ) : (
                      "Insured elsewhere"
                    )}
                  </dd>
                </div>
              )}
              <Field label="Driver" value={accident.driver.name} />
              {basicPortal ? null : (
                <Field label="Driver phone" value={accident.driver.phone} />
              )}
              {basicPortal ? null : (
                <Field
                  label="Driver license"
                  value={accident.driver.licenseNumber}
                />
              )}
              <Field
                label="Other parties"
                value={
                  accident.otherParties.length
                    ? accident.otherParties
                        .map((person) => person.name)
                        .join(", ")
                    : undefined
                }
              />
              <Field
                label="Witnesses"
                value={
                  accident.witnesses.length
                    ? accident.witnesses.map((person) => person.name).join(", ")
                    : undefined
                }
              />
            </dl>
          </section>

          {referralError ? <AlertBanner type="error" message={referralError} /> : null}
          {hasPermission("police:refer") && !openPoliceCase ? (
            <section className={`${panel} flex flex-wrap items-end gap-3 p-5`}>
              {isCompanyApiSession() ? (
                <SelectDropdown
                  className="min-w-[260px] flex-1"
                  label="Traffic Police station"
                  value={policeStationId}
                  options={[
                    {
                      value: "",
                      label:
                        policeStations.length > 0
                          ? "Select Traffic Police station"
                          : "No active Traffic Police stations registered",
                    },
                    ...policeStations.map((station) => ({
                      value: station.id,
                      label: `${station.stationName} (${station.stationCode})`,
                    })),
                  ]}
                  onChange={(event) => setPoliceStationId(event.target.value)}
                />
              ) : null}
              <Button
                variant="outline"
                onClick={() => {
                  if (!actor || !accident) return;
                  const summary =
                    accident.description.trim().length >= 10
                      ? accident.description
                      : `Accident ${accident.referenceNumber} at ${accident.location || "unspecified location"}. ${accident.description}`.trim();
                  void savePoliceInvestigation(actor, {
                    accidentId: accident.id,
                    accidentReference: accident.referenceNumber,
                    policeOrganizationId: policeStationId || undefined,
                    location: accident.location,
                    summary,
                  }).then((result) => {
                    setReferralError(result.error ?? "");
                  });
                }}
              >
                Refer to police
              </Button>
            </section>
          ) : null}
          {openPoliceCase && hasPermission("police:view") ? (
            <Link
              href={`/police/${openPoliceCase.id}`}
              className="text-sm font-semibold text-primary hover:underline"
            >
              Open police investigation
            </Link>
          ) : null}
          {policeUpdates.length > 0 ? (
            <section className={`${panel} space-y-3 p-5`}>
              <h2 className="text-sm font-semibold text-midnight">
                Permitted police updates
              </h2>
              {policeUpdates.map((record) => (
                <div key={record.id} className="space-y-1 text-sm text-navy/80">
                  <p>
                    {record.referenceNumber} · {record.status}
                  </p>
                  {record.findings ? (
                    <p>
                      {record.findings}
                      {record.findingsAuthorName
                        ? ` — ${record.findingsAuthorName}`
                        : ""}
                    </p>
                  ) : null}
                  {record.officialReport ? (
                    <p>
                      Report {record.officialReport.reportNumber} ·{" "}
                      {record.officialReport.issuingAuthority} ·{" "}
                      {record.officialReport.issueDate}
                    </p>
                  ) : null}
                </div>
              ))}
            </section>
          ) : null}
          {hasPermission("police:refer") ? (
            <section className={`${panel} grid gap-3 p-5 md:grid-cols-2`}>
              <h2 className="md:col-span-2 text-sm font-semibold text-midnight">
                Authority referral
              </h2>
              <TextInput
                label="Authority"
                value={authorityName}
                onChange={(event) => setAuthorityName(event.target.value)}
              />
              <TextArea
                label="Reason"
                value={authorityReason}
                onChange={(event) => setAuthorityReason(event.target.value)}
              />
              <Button
                variant="outline"
                onClick={() => {
                  if (!actor || !accident) return;
                  const result = saveAuthorityReferral(actor, {
                    accidentId: accident.id,
                    accidentReference: accident.referenceNumber,
                    location: accident.location,
                    authorityName,
                    reason: authorityReason,
                  });
                  setReferralError(result.error ?? "");
                  if (!result.error) {
                    setAuthorityName("");
                    setAuthorityReason("");
                  }
                }}
              >
                Refer to authority
              </Button>
            </section>
          ) : null}
          {accident ? <CompanyAssessorSection accidentId={accident.id} /> : null}
          {hasPermission("rsifs:refer") && accident ? (
            <section className={`${panel} space-y-3 p-5`}>
              <h2 className="text-sm font-semibold text-midnight">Refer to RSIFS</h2>
              <p className="text-sm text-navy/70">
                Submit a snapshot of this accident to RSIFS. RSIFS decides eligibility. Insurance claim files are not shared.
              </p>
              {rsifsMessage ? <p className="text-sm text-navy">{rsifsMessage}</p> : null}
              {rsifsReferralStatus ? (
                <p className="text-sm text-navy">Referral status: {rsifsReferralStatus}</p>
              ) : null}
              <Button
                variant="outline"
                onClick={() => {
                  companyRsifsOrganizations()
                    .then((rows) => {
                      setRsifsOrganizations(rows);
                      if (rows[0]) setRsifsOrganizationId(rows[0].id);
                    })
                    .catch((caught) => setRsifsMessage(nestErrorMessage(caught)));
                }}
              >
                Load RSIFS organizations
              </Button>
              {rsifsOrganizations.length > 0 ? (
                <select
                  className="w-full rounded-md border border-navy/20 px-3 py-2 text-sm"
                  value={rsifsOrganizationId}
                  onChange={(event) => setRsifsOrganizationId(event.target.value)}
                >
                  {rsifsOrganizations.map((organization) => (
                    <option key={organization.id} value={organization.id}>
                      {organization.legalName}
                    </option>
                  ))}
                </select>
              ) : null}
              <TextInput
                label="Victim full name"
                value={rsifsVictimName}
                onChange={(event) => setRsifsVictimName(event.target.value)}
              />
              <select
                className="w-full rounded-md border border-navy/20 px-3 py-2 text-sm"
                value={rsifsVictimOutcome}
                onChange={(event) => setRsifsVictimOutcome(event.target.value)}
              >
                <option value="TEMPORARY_INJURY">Temporary injury</option>
                <option value="PERMANENT_INJURY">Permanent injury</option>
                <option value="DEATH">Death</option>
              </select>
              <select
                className="w-full rounded-md border border-navy/20 px-3 py-2 text-sm"
                value={rsifsCoverStatus}
                onChange={(event) => setRsifsCoverStatus(event.target.value)}
              >
                <option value="UNINSURED">Uninsured</option>
                <option value="UNIDENTIFIED">Unidentified</option>
                <option value="INSURED">Insured</option>
                <option value="UNKNOWN">Unknown</option>
              </select>
              <Button
                onClick={() => {
                  createCompanyRsifsReferral({
                    organizationId: rsifsOrganizationId,
                    accidentId: accident.id,
                    vehicleCoverStatus: rsifsCoverStatus,
                    victims: [
                      {
                        fullName: rsifsVictimName,
                        outcome: rsifsVictimOutcome,
                      },
                    ],
                  })
                    .then(() => {
                      setRsifsMessage("Referral submitted to RSIFS.");
                      return companyRsifsReferrals();
                    })
                    .then((rows) => {
                      const match = rows.find((row) => String(row.sourceAccidentId) === accident.id);
                      if (match) {
                        setRsifsReferralStatus(`${String(match.referenceNumber)} · ${String(match.status)}`);
                      }
                    })
                    .catch((caught) => setRsifsMessage(nestErrorMessage(caught)));
                }}
              >
                Submit RSIFS referral
              </Button>
            </section>
          ) : null}
        </div>
      )}
    </AccidentDetailShell>
  );
}

export default function AccidentDetailPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading accident..." />}>
      <AccidentDetailContent />
    </Suspense>
  );
}
