"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AlertBanner, Button, PageHeader, SelectDropdown, TextArea, TextInput } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  addRsifsBeneficiary,
  addRsifsVictim,
  receiveRsifsReferral,
  registerRsifsCase,
  reviewRsifsReferral,
  rsifsReferral,
  downloadRsifsDocument,
  uploadRsifsReferralDocument,
} from "@/app/lib/rsifs-api";
import { RsifsGuard } from "../../_components/RsifsGuard";

export default function RsifsReferralDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { hasPermission } = useAuth();
  const [row, setRow] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [victimName, setVictimName] = useState("");
  const [outcome, setOutcome] = useState("TEMPORARY_INJURY");
  const [beneficiaryName, setBeneficiaryName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [category, setCategory] = useState("POLICE_REPORT");

  async function reload() {
    setRow(await rsifsReferral(id));
  }

  useEffect(() => {
    reload().catch((caught) => setError(nestErrorMessage(caught)));
  }, [id]);

  const victims = Array.isArray(row?.victims) ? (row?.victims as Array<Record<string, unknown>>) : [];
  const documents = Array.isArray(row?.documents) ? (row?.documents as Array<Record<string, unknown>>) : [];

  return (
    <RsifsGuard breadcrumbs={[{ label: "Referrals", href: "/rsifs/referrals" }, { label: String(row?.referenceNumber ?? "Referral") }]}>
      <div className="space-y-5">
        <PageHeader title={String(row?.referenceNumber ?? "Referral")} description="Review the snapshot, evidence, victims, and referral decision." />
        {error ? <AlertBanner type="error" message={error} /> : null}
        {row ? (
          <>
            <section className={`${panel} space-y-2 p-5 text-sm`}>
              <p>Referring organization: {String(row.referringOrganizationName)}</p>
              <p>Accident date: {String(row.accidentDate)}</p>
              <p>Location: {String(row.accidentLocation)}</p>
              <p>Vehicle: {String(row.vehicleIdentification)}</p>
              <p>Cover status recorded by referrer: {String(row.vehicleCoverStatus)}</p>
              <p>Status: {String(row.status)}</p>
              <p>{String(row.description)}</p>
            </section>
            {hasPermission("rsifs:referral:review") ? (
              <section className={`${panel} space-y-3 p-5`}>
                <h2 className="text-sm font-semibold text-navy">Review actions</h2>
                <TextArea label="Reason" value={reason} onChange={(event) => setReason(event.target.value)} />
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => receiveRsifsReferral(id).then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Mark received</Button>
                  <Button variant="outline" onClick={() => reviewRsifsReferral(id, "UNDER_REVIEW", reason).then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Start review</Button>
                  <Button variant="outline" onClick={() => reviewRsifsReferral(id, "ADDITIONAL_INFO_REQUIRED", reason).then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Request information</Button>
                  <Button onClick={() => reviewRsifsReferral(id, "ACCEPTED", reason).then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Accept</Button>
                  <Button variant="outline" onClick={() => reviewRsifsReferral(id, "REJECTED", reason).then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Reject</Button>
                </div>
              </section>
            ) : null}
            <section className={`${panel} space-y-3 p-5`}>
              <h2 className="text-sm font-semibold text-navy">Victims</h2>
              {victims.map((victim) => (
                <div key={String(victim.id)} className="rounded-md border border-navy/10 p-3 text-sm">
                  <p className="font-semibold">{String(victim.fullName)} · {String(victim.outcome)}</p>
                  {hasPermission("rsifs:claim:register") && String(row.status) === "ACCEPTED" ? (
                    <Button
                      size="sm"
                      className="mt-2"
                      onClick={() =>
                        registerRsifsCase(id, String(victim.id), victim.outcome === "DEATH" ? "DEATH" : "INJURY")
                          .then(reload)
                          .catch((caught) => setError(nestErrorMessage(caught)))
                      }
                    >
                      Register compensation case
                    </Button>
                  ) : null}
                </div>
              ))}
              {hasPermission("rsifs:victim:manage") ? (
                <div className="grid gap-3 md:grid-cols-2">
                  <TextInput label="Victim name" value={victimName} onChange={(event) => setVictimName(event.target.value)} />
                  <SelectDropdown
                    label="Outcome"
                    value={outcome}
                    onChange={(event) => setOutcome(event.target.value)}
                    options={[
                      { value: "TEMPORARY_INJURY", label: "Temporary injury" },
                      { value: "PERMANENT_INJURY", label: "Permanent injury" },
                      { value: "DEATH", label: "Death" },
                    ]}
                  />
                  <Button
                    onClick={() =>
                      addRsifsVictim(id, { fullName: victimName, outcome })
                        .then(() => {
                          setVictimName("");
                          return reload();
                        })
                        .catch((caught) => setError(nestErrorMessage(caught)))
                    }
                  >
                    Add victim
                  </Button>
                </div>
              ) : null}
            </section>
            {hasPermission("rsifs:victim:manage") ? (
              <section className={`${panel} space-y-3 p-5`}>
                <h2 className="text-sm font-semibold text-navy">Beneficiary for a deceased victim</h2>
                <TextInput label="Beneficiary name" value={beneficiaryName} onChange={(event) => setBeneficiaryName(event.target.value)} />
                <TextInput label="Relationship" value={relationship} onChange={(event) => setRelationship(event.target.value)} />
                <Button
                  onClick={() => {
                    const deceased = victims.find((victim) => victim.outcome === "DEATH");
                    if (!deceased) {
                      setError("Record a deceased victim before adding a beneficiary.");
                      return;
                    }
                    addRsifsBeneficiary(String(deceased.id), { fullName: beneficiaryName, relationship })
                      .then(reload)
                      .catch((caught) => setError(nestErrorMessage(caught)));
                  }}
                >
                  Add beneficiary
                </Button>
              </section>
            ) : null}
            <section className={`${panel} space-y-3 p-5`}>
              <h2 className="text-sm font-semibold text-navy">Documents</h2>
              {documents.map((document) => (
                <div key={String(document.id)} className="flex flex-wrap items-center gap-2 text-sm">
                  <span>
                    {String(document.fileName)} · v{String(document.version)} · {String(document.sha256).slice(0, 12)}
                  </span>
                  {hasPermission("rsifs:document:view") ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        downloadRsifsDocument(String(document.id), String(document.fileName)).catch((caught) =>
                          setError(nestErrorMessage(caught))
                        )
                      }
                    >
                      Download
                    </Button>
                  ) : null}
                </div>
              ))}
              {hasPermission("rsifs:document:upload") ? (
                <div className="space-y-2">
                  <SelectDropdown
                    label="Category"
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    options={[
                      { value: "POLICE_REPORT", label: "Police report" },
                      { value: "MEDICAL", label: "Medical" },
                      { value: "INCOME", label: "Income" },
                      { value: "BENEFICIARY", label: "Beneficiary" },
                      { value: "LEGAL", label: "Legal" },
                      { value: "PAYMENT", label: "Payment" },
                      { value: "OTHER", label: "Other" },
                    ]}
                  />
                  <input
                    type="file"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      uploadRsifsReferralDocument(id, file, category)
                        .then(reload)
                        .catch((caught) => setError(nestErrorMessage(caught)));
                    }}
                  />
                </div>
              ) : null}
            </section>
          </>
        ) : null}
      </div>
    </RsifsGuard>
  );
}
