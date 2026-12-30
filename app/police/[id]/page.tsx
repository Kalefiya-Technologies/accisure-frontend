"use client";

import { Suspense, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  AlertBanner,
  Button,
  CheckboxField,
  ConfirmDialog,
  DatePicker,
  EmptyState,
  PageHeader,
  PageLoader,
  SelectDropdown,
  StatusBadge,
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { formatDisplayDate } from "@/app/lib/date-utils";
import { isPoliceApiSession, nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  addPoliceEvidence,
  addPoliceWitnessStatement,
  fetchPoliceEvidenceFileUrl,
  listPoliceEvidence,
  listPoliceOfficers,
  listPoliceWitnessStatements,
  removePoliceEvidence,
  removePoliceWitnessStatement,
  type PoliceEvidenceItem,
  type PoliceOfficerSummary,
  type PoliceWitnessStatementItem,
} from "@/app/lib/police-api";
import {
  POLICE_INVESTIGATION_STATUSES,
  presentPoliceInvestigation,
  type PoliceInvestigationSource,
} from "@/app/police/police-core";
import {
  EMPTY_POLICE,
  closePoliceCase,
  permitPoliceRelease,
  readPolice,
  saveOfficialPoliceReport,
  setPoliceAssignment,
  setPoliceFindings,
  setPoliceStatus,
  subscribePolice,
  syncPoliceFromServer,
} from "@/app/police/police-store";
import { PoliceGuard } from "@/app/police/_components/PoliceGuard";

const SOURCE_LABEL: Record<PoliceInvestigationSource, string> = {
  INSURER_REFERRAL: "Insurer referral",
  DIRECT_ROADSIDE: "Direct roadside",
  GUEST_REPORT: "Guest report",
};

function parsePlates(raw: string): string[] {
  return raw
    .split(/[,\n]+/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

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

function PoliceInvestigationContent() {
  const { id } = useParams<{ id: string }>();
  const { currentUser, accounts, effectivePermissions, hasPermission } =
    useAuth();
  const { showToast } = useToast();
  const policeState = useSyncExternalStore(
    subscribePolice,
    readPolice,
    () => EMPTY_POLICE
  );
  const policePortal = isPoliceApiSession();

  const [stationOfficers, setStationOfficers] = useState<PoliceOfficerSummary[]>([]);
  const [error, setError] = useState("");
  const [officerId, setOfficerId] = useState("");
  const [status, setStatus] = useState("");
  const [findings, setFindings] = useState("");
  const [platesInput, setPlatesInput] = useState("");
  const [platesInitialized, setPlatesInitialized] = useState(false);
  const [reportNumber, setReportNumber] = useState("");
  const [issuingAuthority, setIssuingAuthority] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [documentRef, setDocumentRef] = useState("");
  const [permitFindings, setPermitFindings] = useState(false);
  const [permitReport, setPermitReport] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const [evidenceItems, setEvidenceItems] = useState<PoliceEvidenceItem[]>([]);
  const [evidencePreviews, setEvidencePreviews] = useState<Record<string, string>>({});
  const [evidenceTitle, setEvidenceTitle] = useState("");
  const [evidenceNotes, setEvidenceNotes] = useState("");
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);

  const [witnesses, setWitnesses] = useState<PoliceWitnessStatementItem[]>([]);
  const [witnessName, setWitnessName] = useState("");
  const [witnessPhone, setWitnessPhone] = useState("");
  const [witnessRole, setWitnessRole] = useState("Eyewitness");
  const [witnessStatement, setWitnessStatement] = useState("");
  const [savingWitness, setSavingWitness] = useState(false);

  useEffect(() => {
    void syncPoliceFromServer();
    if (policePortal) {
      listPoliceOfficers()
        .then(setStationOfficers)
        .catch(() => setStationOfficers([]));
      if (id) {
        listPoliceEvidence(id)
          .then(setEvidenceItems)
          .catch(() => setEvidenceItems([]));
        listPoliceWitnessStatements(id)
          .then(setWitnesses)
          .catch(() => setWitnesses([]));
      }
    }
  }, [id, policePortal]);

  const actor = currentUser
    ? {
        accountId: currentUser.id,
        name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
        permissions: effectivePermissions,
      }
    : null;
  const raw = policeState.investigations.find((entry) => entry.id === id);
  const record = actor && raw ? presentPoliceInvestigation(raw, actor) : undefined;

  useEffect(() => {
    if (record && !platesInitialized) {
      queueMicrotask(() => {
        setPlatesInput((record.plateNumbers ?? []).join(", "));
        setFindings(record.findings ?? "");
        setPlatesInitialized(true);
      });
    }
  }, [record, platesInitialized]);

  const canInvestigate = hasPermission("police:investigate");
  const canRecordReport = hasPermission("police:record-report");

  const officers = useMemo(() => {
    if (policePortal) {
      return stationOfficers
        .filter((officer) => officer.status === "ACTIVE")
        .map((officer) => ({
          id: officer.id,
          name: `${officer.firstName} ${officer.lastName}`.trim(),
        }));
    }
    return accounts
      .filter(
        (account) =>
          account.status === "Active" &&
          (account.roles.includes("Traffic Police") ||
            account.roles.includes("Traffic Police Admin"))
      )
      .map((account) => ({
        id: account.id,
        name: `${account.firstName} ${account.lastName}`.trim(),
      }));
  }, [accounts, policePortal, stationOfficers]);

  const assignedOfficerDisplay = useMemo(() => {
    if (!record) return undefined;
    if (record.assignedOfficerName) return record.assignedOfficerName;
    if (!record.assignedOfficerAccountId) return undefined;
    const match = officers.find(
      (entry) => entry.id === record.assignedOfficerAccountId
    );
    return match?.name ?? record.assignedOfficerAccountId;
  }, [officers, record]);

  function fail(message?: string) {
    setError(message ?? "");
    return Boolean(message);
  }

  function requireActor() {
    if (!actor || !record) {
      setError("Investigation is not available.");
      return null;
    }
    return actor;
  }

  const breadcrumbs = [
    { label: "Police Investigations", href: "/police" },
    { label: record?.referenceNumber ?? "Investigation" },
  ];

  const body = !record ? (
    <EmptyState
      title="Investigation not found"
      description="This police case is missing, closed to your role, or has not been permitted yet."
    />
  ) : (
    <div className="space-y-5">
      <PageHeader
        title={record.referenceNumber}
        description={
          record.source
            ? `${SOURCE_LABEL[record.source]}${
                record.policeOrganizationName
                  ? ` · ${record.policeOrganizationName}`
                  : ""
              }`
            : `Accident ${record.accidentReference}`
        }
        badge={<StatusBadge status={record.status} showDot />}
        actions={
          !policePortal && record.accidentId ? (
            <Link
              href={`/accidents/${record.accidentId}`}
              className="text-sm font-semibold text-primary hover:underline"
            >
              Open accident
            </Link>
          ) : undefined
        }
      />

      {error ? <AlertBanner type="error" message={error} /> : null}

      <section className={`${panel} space-y-4 p-5`}>
        <h2 className="text-sm font-semibold text-midnight">Case details</h2>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field
            label="Source"
            value={record.source ? SOURCE_LABEL[record.source] : "Insurer referral"}
          />
          <Field
            label="Traffic Police Station"
            value={record.policeOrganizationName}
          />
          <Field label="Location" value={record.location} />
          <Field label="Assigned officer" value={assignedOfficerDisplay} />
          <Field
            label="Involved plates"
            value={
              record.plateNumbers && record.plateNumbers.length > 0
                ? record.plateNumbers.join(", ")
                : undefined
            }
          />
          <Field
            label="Opened"
            value={formatDisplayDate(record.createdAt.slice(0, 10))}
          />
          <Field
            label="Updated"
            value={formatDisplayDate(record.updatedAt.slice(0, 10))}
          />
        </dl>
        <Field label="Summary" value={record.summary} />
        <Field label="Findings" value={record.findings} />
        {record.officialReport ? (
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field
              label="Official report"
              value={record.officialReport.reportNumber}
            />
            <Field
              label="Issuing authority"
              value={record.officialReport.issuingAuthority}
            />
            <Field
              label="Issue date"
              value={formatDisplayDate(record.officialReport.issueDate)}
            />
            <Field
              label="Document"
              value={record.officialReport.documentRef}
            />
          </dl>
        ) : null}
      </section>

      {record.access === "FULL" &&
      record.linkedInsurers &&
      record.linkedInsurers.length > 0 ? (
        <section className={`${panel} space-y-3 p-5`}>
          <h2 className="text-sm font-semibold text-midnight">
            Linked insurance companies
          </h2>
          <p className="text-xs text-navy/65">
            Insurers linked via referral or matching vehicle plate numbers. They only
            receive findings or official report details after you explicitly permit
            release below.
          </p>
          <ul className="divide-y divide-navy/10">
            {record.linkedInsurers.map((link) => (
              <li
                key={link.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
              >
                <span className="font-medium text-midnight">
                  {link.companyName}
                </span>
                <span className="text-xs text-navy/70">
                  {link.reason === "REFERRING_INSURER"
                    ? "Referring insurer"
                    : `Matched plate: ${link.matchedPlate ?? "—"}`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {canInvestigate ? (
        <section className={`${panel} grid gap-3 p-5 md:grid-cols-2`}>
          <h2 className="md:col-span-2 text-sm font-semibold text-midnight">
            Assignment and status
          </h2>
          <SelectDropdown
            label="Assigned officer"
            value={officerId}
            options={[
              { value: "", label: "Select officer" },
              ...officers.map((officer) => ({
                value: officer.id,
                label: officer.name,
              })),
            ]}
            onChange={(event) => setOfficerId(event.target.value)}
          />
          <div className="flex items-end gap-2">
            <Button
              variant="outline"
              onClick={async () => {
                const current = requireActor();
                if (!current) return;
                const officer = officers.find((entry) => entry.id === officerId);
                if (!officer) {
                  fail("Select a Traffic Police officer.");
                  return;
                }
                fail(
                  await setPoliceAssignment(current, record.id, {
                    officerAccountId: officer.id,
                    officerName: officer.name,
                  })
                );
              }}
            >
              Assign officer
            </Button>
            <Button
              variant="outline"
              onClick={async () => {
                const current = requireActor();
                if (!current || !currentUser) return;
                fail(
                  await setPoliceAssignment(current, record.id, {
                    officerAccountId: currentUser.id,
                    officerName: current.name ?? currentUser.id,
                  })
                );
              }}
            >
              Assign to me
            </Button>
          </div>
          <SelectDropdown
            label="Investigation status"
            value={status || record.status}
            options={POLICE_INVESTIGATION_STATUSES.map((value) => ({
              value,
              label: value,
            }))}
            onChange={(event) => setStatus(event.target.value)}
          />
          <div className="flex items-end">
            <Button
              variant="outline"
              onClick={async () => {
                const current = requireActor();
                if (!current) return;
                fail(
                  await setPoliceStatus(
                    current,
                    record.id,
                    (status || record.status) as (typeof POLICE_INVESTIGATION_STATUSES)[number]
                  )
                );
              }}
            >
              Update status
            </Button>
          </div>
          <TextInput
            className="md:col-span-2"
            label="Involved vehicle plate numbers (comma-separated)"
            placeholder="e.g. AA-12345, OR-99812"
            value={platesInput}
            onChange={(event) => setPlatesInput(event.target.value)}
            helperText="Updating plate numbers automatically refreshes matched insurance companies."
          />
          <TextArea
            className="md:col-span-2"
            label="Findings"
            value={findings}
            onChange={(event) => setFindings(event.target.value)}
            helperText="At least 10 characters. Hidden from insurers until permitted."
          />
          <div className="md:col-span-2">
            <Button
              variant="outline"
              onClick={async () => {
                const current = requireActor();
                if (!current) return;
                const parsed = parsePlates(platesInput);
                fail(
                  await setPoliceFindings(
                    current,
                    record.id,
                    findings,
                    platesInput.trim() ? parsed : undefined
                  )
                );
              }}
            >
              Save findings &amp; plates
            </Button>
          </div>
        </section>
      ) : null}

      {canRecordReport ? (
        <section className={`${panel} grid gap-3 p-5 md:grid-cols-2`}>
          <h2 className="md:col-span-2 text-sm font-semibold text-midnight">
            Official police report
          </h2>
          <TextInput
            label="Report number"
            value={reportNumber}
            onChange={(event) => setReportNumber(event.target.value)}
          />
          <TextInput
            label="Issuing authority"
            value={issuingAuthority}
            onChange={(event) => setIssuingAuthority(event.target.value)}
          />
          <DatePicker
            label="Issue date"
            value={issueDate}
            onChange={(event) => setIssueDate(event.target.value)}
          />
          <TextInput
            label="Document reference"
            value={documentRef}
            onChange={(event) => setDocumentRef(event.target.value)}
          />
          <div className="md:col-span-2">
            <Button
              variant="outline"
              onClick={async () => {
                const current = requireActor();
                if (!current) return;
                fail(
                  await saveOfficialPoliceReport(current, record.id, {
                    reportNumber,
                    issuingAuthority,
                    issueDate,
                    documentRef,
                  })
                );
              }}
            >
              Record official report
            </Button>
          </div>
        </section>
      ) : null}

      {canInvestigate || canRecordReport ? (
        <section className={`${panel} space-y-3 p-5`}>
          <h2 className="text-sm font-semibold text-midnight">
            Permit materials to linked insurers
          </h2>
          <CheckboxField
            checked={permitFindings}
            onChange={setPermitFindings}
            label="Permit findings"
          />
          <CheckboxField
            checked={permitReport}
            onChange={setPermitReport}
            label="Permit official report"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={async () => {
                const current = requireActor();
                if (!current) return;
                fail(
                  await permitPoliceRelease(current, record.id, {
                    findings: permitFindings,
                    report: permitReport,
                  })
                );
              }}
            >
              Permit selected
            </Button>
            {record.status !== "Closed" ? (
              <Button variant="outline" onClick={() => setConfirmClose(true)}>
                Close investigation
              </Button>
            ) : null}
          </div>
        </section>
      ) : null}

      {policePortal ? (
        <section className={`${panel} space-y-4 p-5`}>
          <h2 className="text-sm font-semibold text-midnight">
            Evidence &amp; Photographs
          </h2>
          {canInvestigate ? (
            <form
              className="grid gap-3 rounded-lg border border-navy/10 bg-page p-4 md:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (!evidenceFile || !evidenceTitle.trim()) {
                  fail("Provide a title and choose a JPG, PNG, or PDF file.");
                  return;
                }
                const mimeType =
                  evidenceFile.type === "image/png"
                    ? "image/png"
                    : evidenceFile.type === "application/pdf"
                      ? "application/pdf"
                      : "image/jpeg";
                setUploadingEvidence(true);
                const reader = new FileReader();
                reader.onload = () => {
                  const dataUrl = typeof reader.result === "string" ? reader.result : "";
                  void addPoliceEvidence(record.id, {
                    title: evidenceTitle.trim(),
                    notes: evidenceNotes.trim() || undefined,
                    fileName: evidenceFile.name,
                    mimeType,
                    fileBase64: dataUrl,
                  })
                    .then((created) => {
                      setEvidenceItems((prev) => [created, ...prev]);
                      setEvidenceTitle("");
                      setEvidenceNotes("");
                      setEvidenceFile(null);
                      showToast({
                        type: "success",
                        title: "Evidence uploaded",
                        message: `${created.title} attached to ${record.referenceNumber}.`,
                      });
                    })
                    .catch((caught) => fail(nestErrorMessage(caught)))
                    .finally(() => setUploadingEvidence(false));
                };
                reader.readAsDataURL(evidenceFile);
              }}
            >
              <TextInput
                label="Evidence Title"
                required
                placeholder="Front-end impact photo"
                value={evidenceTitle}
                onChange={(e) => setEvidenceTitle(e.target.value)}
              />
              <TextInput
                label="Notes (optional)"
                placeholder="Taken at scene"
                value={evidenceNotes}
                onChange={(e) => setEvidenceNotes(e.target.value)}
              />
              <div className="md:col-span-2 flex flex-wrap items-center gap-3">
                <input
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  onChange={(e) => setEvidenceFile(e.target.files?.[0] ?? null)}
                  className="text-xs text-navy"
                />
                <Button type="submit" size="sm" loading={uploadingEvidence}>
                  Upload Evidence
                </Button>
              </div>
            </form>
          ) : null}
          {evidenceItems.length === 0 ? (
            <p className="text-xs text-navy/60">
              No evidence files uploaded for this investigation yet.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {evidenceItems.map((item) => (
                <div
                  key={item.id}
                  className="space-y-2 rounded-lg border border-border bg-white p-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-midnight">{item.title}</p>
                      <p className="text-navy/60">{item.fileName}</p>
                      {item.notes ? <p className="mt-1 text-navy/80">{item.notes}</p> : null}
                    </div>
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          void fetchPoliceEvidenceFileUrl(record.id, item.id)
                            .then((url) => {
                              if (item.mimeType.startsWith("image/")) {
                                setEvidencePreviews((prev) => ({ ...prev, [item.id]: url }));
                              } else {
                                window.open(url, "_blank", "noopener,noreferrer");
                              }
                            })
                            .catch((caught) => fail(nestErrorMessage(caught)));
                        }}
                      >
                        {item.mimeType.startsWith("image/") ? "Preview" : "Open"}
                      </Button>
                      {canInvestigate ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            void removePoliceEvidence(record.id, item.id)
                              .then(() =>
                                setEvidenceItems((prev) =>
                                  prev.filter((row) => row.id !== item.id)
                                )
                              )
                              .catch((caught) => fail(nestErrorMessage(caught)));
                          }}
                        >
                          Remove
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  {evidencePreviews[item.id] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={evidencePreviews[item.id]}
                      alt={item.title}
                      className="max-h-48 w-full rounded border border-border object-cover"
                    />
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {policePortal ? (
        <section className={`${panel} space-y-4 p-5`}>
          <h2 className="text-sm font-semibold text-midnight">
            Witness Statements
          </h2>
          {canInvestigate ? (
            <form
              className="grid gap-3 rounded-lg border border-navy/10 bg-page p-4 md:grid-cols-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (!witnessName.trim() || witnessStatement.trim().length < 5) {
                  fail("Enter witness name and statement (at least 5 characters).");
                  return;
                }
                setSavingWitness(true);
                void addPoliceWitnessStatement(record.id, {
                  witnessName: witnessName.trim(),
                  witnessPhone: witnessPhone.trim() || undefined,
                  witnessRole: witnessRole.trim() || "Witness",
                  statement: witnessStatement.trim(),
                })
                  .then((created) => {
                    setWitnesses((prev) => [created, ...prev]);
                    setWitnessName("");
                    setWitnessPhone("");
                    setWitnessStatement("");
                    showToast({
                      type: "success",
                      title: "Witness statement saved",
                      message: `Statement from ${created.witnessName} recorded.`,
                    });
                  })
                  .catch((caught) => fail(nestErrorMessage(caught)))
                  .finally(() => setSavingWitness(false));
              }}
            >
              <TextInput
                label="Witness Name"
                required
                value={witnessName}
                onChange={(e) => setWitnessName(e.target.value)}
              />
              <TextInput
                label="Phone (optional)"
                placeholder="+251..."
                value={witnessPhone}
                onChange={(e) => setWitnessPhone(e.target.value)}
              />
              <SelectDropdown
                label="Role"
                value={witnessRole}
                options={[
                  { value: "Eyewitness", label: "Eyewitness" },
                  { value: "Driver", label: "Driver" },
                  { value: "Passenger", label: "Passenger" },
                  { value: "Officer", label: "Traffic Officer" },
                  { value: "Other", label: "Other" },
                ]}
                onChange={(e) => setWitnessRole(e.target.value)}
              />
              <div className="md:col-span-3">
                <TextArea
                  label="Statement"
                  required
                  rows={3}
                  value={witnessStatement}
                  onChange={(e) => setWitnessStatement(e.target.value)}
                  placeholder="Record what the witness observed..."
                />
              </div>
              <div className="md:col-span-3">
                <Button type="submit" size="sm" loading={savingWitness}>
                  Record Witness Statement
                </Button>
              </div>
            </form>
          ) : null}
          {witnesses.length === 0 ? (
            <p className="text-xs text-navy/60">
              No witness statements recorded yet.
            </p>
          ) : (
            <div className="space-y-2">
              {witnesses.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-lg border border-border bg-white p-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-midnight">
                        {entry.witnessName} ({entry.witnessRole})
                        {entry.witnessPhone ? ` · ${entry.witnessPhone}` : ""}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-navy/80">
                        {entry.statement}
                      </p>
                      <p className="mt-1 text-[11px] text-navy/50">
                        Recorded {formatDisplayDate(entry.recordedAt)}
                      </p>
                    </div>
                    {canInvestigate ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          void removePoliceWitnessStatement(record.id, entry.id)
                            .then(() =>
                              setWitnesses((prev) =>
                                prev.filter((row) => row.id !== entry.id)
                              )
                            )
                            .catch((caught) => fail(nestErrorMessage(caught)));
                        }}
                      >
                        Remove
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {record.history.length > 0 ? (
        <section className={`${panel} space-y-3 p-5`}>
          <h2 className="text-sm font-semibold text-midnight">History</h2>
          <ul className="space-y-2">
            {record.history.map((entry) => (
              <li key={entry.id} className="text-sm text-navy/80">
                <span className="font-medium text-midnight">
                  {entry.actorName || entry.actorAccountId}
                </span>
                {": "}
                {entry.note}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <ConfirmDialog
        open={confirmClose}
        title="Close this investigation?"
        description="Close only after the investigation is completed or an official report is recorded."
        confirmLabel="Close investigation"
        onCancel={() => setConfirmClose(false)}
        onConfirm={() => {
          void (async () => {
            setConfirmClose(false);
            const current = requireActor();
            if (!current) return;
            const message = await closePoliceCase(current, record.id);
            if (message) {
              fail(message);
              return;
            }
            showToast({
              type: "success",
              title: "Investigation closed",
              message: `${record.referenceNumber} is closed.`,
            });
          })();
        }}
      />
    </div>
  );

  if (policePortal) {
    return <PoliceGuard breadcrumbs={breadcrumbs}>{body}</PoliceGuard>;
  }

  return (
    <RoleGuard requiredPermission="police:view">
      <AppShell breadcrumbs={breadcrumbs}>{body}</AppShell>
    </RoleGuard>
  );
}

export default function PoliceInvestigationPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading investigation..." />}>
      <PoliceInvestigationContent />
    </Suspense>
  );
}
