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
import {
  POLICE_INVESTIGATION_STATUSES,
  presentPoliceInvestigation,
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
  const [error, setError] = useState("");
  const [officerId, setOfficerId] = useState("");
  const [status, setStatus] = useState("");
  const [findings, setFindings] = useState("");
  const [reportNumber, setReportNumber] = useState("");
  const [issuingAuthority, setIssuingAuthority] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [documentRef, setDocumentRef] = useState("");
  const [permitFindings, setPermitFindings] = useState(false);
  const [permitReport, setPermitReport] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  useEffect(() => {
    void syncPoliceFromServer();
  }, []);

  const actor = currentUser
    ? {
        accountId: currentUser.id,
        name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
        permissions: effectivePermissions,
      }
    : null;
  const raw = policeState.investigations.find((entry) => entry.id === id);
  const record = actor && raw ? presentPoliceInvestigation(raw, actor) : undefined;
  const canInvestigate = hasPermission("police:investigate");
  const canRecordReport = hasPermission("police:record-report");
  const officers = useMemo(
    () =>
      accounts.filter(
        (account) =>
          account.status === "Active" &&
          account.roles.includes("Traffic Police")
      ),
    [accounts]
  );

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

  return (
    <RoleGuard requiredPermission="police:view">
      <AppShell
        breadcrumbs={[
          { label: "Police Investigations", href: "/police" },
          { label: record?.referenceNumber ?? "Investigation" },
        ]}
      >
        {!record ? (
          <EmptyState
            title="Investigation not found"
            description="This police case is missing, closed to your role, or has not been referred yet."
          />
        ) : (
          <div className="space-y-5">
            <PageHeader
              title={record.referenceNumber}
              description={`Accident ${record.accidentReference}`}
              badge={<StatusBadge status={record.status} showDot />}
              actions={
                <Link
                  href={`/accidents/${record.accidentId}`}
                  className="text-sm font-semibold text-primary hover:underline"
                >
                  Open accident
                </Link>
              }
            />

            {error ? <AlertBanner type="error" message={error} /> : null}

            <section className={`${panel} space-y-4 p-5`}>
              <h2 className="text-sm font-semibold text-midnight">Case details</h2>
              <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Accident" value={record.accidentReference} />
                <Field label="Location" value={record.location} />
                <Field
                  label="Assigned officer"
                  value={record.assignedOfficerName}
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
                      label: `${officer.firstName} ${officer.lastName}`.trim(),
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
                          officerName: `${officer.firstName} ${officer.lastName}`.trim(),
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
                      fail(await setPoliceFindings(current, record.id, findings));
                    }}
                  >
                    Save findings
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
                  Permit materials to insurers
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
              </section>
            ) : null}

            {record.history.length > 0 ? (
              <section className={`${panel} space-y-3 p-5`}>
                <h2 className="text-sm font-semibold text-midnight">History</h2>
                <ul className="space-y-2">
                  {record.history.map((entry) => (
                    <li key={entry.id} className="text-sm text-navy/80">
                      <span className="font-medium text-midnight">
                        {entry.actorName}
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
        )}
      </AppShell>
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
