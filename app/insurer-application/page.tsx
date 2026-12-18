"use client";

import { useState } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  AlertBanner,
  Button,
  ConfirmDialog,
  EmptyState,
  FileUpload,
  PageHeader,
  PageLoader,
  StatusBadge,
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { useInsurerApplications } from "@/app/context/InsurerApplicationContext";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import Link from "next/link";
import {
  REQUIRED_DOCUMENTS,
  type InsurerApplication,
  type InsurerApplicationDetails,
  type InsurerDocumentKind,
} from "@/app/lib/insurer-application-core";

const OPEN_STATUSES = new Set(["Draft", "Submitted"]);

function detailsFrom(application: InsurerApplication): InsurerApplicationDetails {
  return {
    legalName: application.legalName,
    registrationNumber: application.registrationNumber,
    taxIdentificationNumber: application.taxIdentificationNumber,
    officialEmail: application.officialEmail,
    phone: application.phone,
    registeredAddress: application.registeredAddress,
    representativeTitle: application.representativeTitle,
    documents: application.documents,
  };
}

function fileFor(details: InsurerApplicationDetails, kind: InsurerDocumentKind) {
  const fileName = details.documents.find((document) => document.kind === kind)?.fileName;
  return fileName
    ? [{ id: kind, name: fileName, size: 0, type: "application/pdf" }]
    : [];
}

function ApplicationWorkspace() {
  const { applications, isHydrated, startDraft, saveDraft, submitDraft, withdraw } =
    useInsurerApplications();
  const { showToast } = useToast();
  const open = applications.find((application) => OPEN_STATUSES.has(application.status));
  const history = applications.filter((application) => !OPEN_STATUSES.has(application.status));
  const [details, setDetails] = useState<InsurerApplicationDetails | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);

  const draftKey = open?.status === "Draft" ? `${open.id}:${open.updatedAt}` : "";
  const [loadedKey, setLoadedKey] = useState(draftKey);
  if (loadedKey !== draftKey) {
    setLoadedKey(draftKey);
    setDetails(open?.status === "Draft" ? detailsFrom(open) : null);
  }

  function update(patch: Partial<InsurerApplicationDetails>) {
    setDetails((current) => (current ? { ...current, ...patch } : current));
  }

  function setDocument(kind: InsurerDocumentKind, fileName: string) {
    setDetails((current) => {
      if (!current) return current;
      return {
        ...current,
        documents: [
          ...current.documents.filter((document) => document.kind !== kind),
          ...(fileName ? [{ kind, fileName }] : []),
        ],
      };
    });
  }

  function run(action: () => { ok: boolean; error?: string }, success: string) {
    const result = action();
    if (!result.ok) {
      setFormError(result.error ?? "The application could not be updated.");
      return;
    }
    setFormError(null);
    showToast({ type: "success", title: success });
  }

  if (!isHydrated) {
    return <PageLoader label="Loading the insurance company application..." />;
  }

  return (
    <AppShell breadcrumbs={[{ label: "Insurance company application" }]}>
      <div className="space-y-6">
        {isBackendAuthConfigured() ? (
          <AlertBanner
            type="info"
            title="Use the Nest application track"
            message={
              <>
                Drafts saved here are browser-only and are not your official insurer
                application. Apply at{" "}
                <Link href="/register/insurer" className="font-semibold underline">
                  Register insurer
                </Link>{" "}
                and track status with your reference email after submission.
              </>
            }
          />
        ) : null}
        <PageHeader
          title="Insurance company application"
          description="Complete this insurance company's details and documents. Platform review starts only after you submit."
          badge={open ? <StatusBadge status={open.status} showDot /> : undefined}
        />

        {formError && (
          <AlertBanner
            type="error"
            title="Application needs attention"
            message={formError}
            onDismiss={() => setFormError(null)}
          />
        )}

        {!open && (
          <EmptyState
            title="No open company application"
            description="Register one insurance company application at a time. Withdrawn and expired applications stay in history."
            action={
              <Button
                type="button"
                variant="primary"
                onClick={() =>
                  run(startDraft, "Draft started. You can save it and return later.")
                }
              >
                Start company application
              </Button>
            }
          />
        )}

        {open?.status === "Submitted" && (
          <section className="space-y-4 rounded-lg border border-border bg-card p-5">
            <p className="text-sm text-navy/70">
              Reference number{" "}
              <span className="font-mono text-base font-semibold text-midnight">
                {open.referenceNumber}
              </span>
            </p>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-navy/60">Company</dt>
                <dd className="font-medium text-midnight">{open.legalName}</dd>
              </div>
              <div>
                <dt className="text-navy/60">Submitted</dt>
                <dd className="font-medium text-midnight">
                  {open.submittedAt ? new Date(open.submittedAt).toLocaleString() : "Submitted"}
                </dd>
              </div>
            </dl>
            <p className="text-sm leading-relaxed text-navy/70">
              A Platform Administrator reviews this application under ACC-PLAT-03.
              Approval does not activate the insurer workspace. You can withdraw
              this application until that review changes its status.
            </p>
            <Button type="button" variant="danger" onClick={() => setConfirmWithdraw(true)}>
              Withdraw application
            </Button>
          </section>
        )}

        {open?.status === "Draft" && details && (
          <form
            className="space-y-5 rounded-lg border border-border bg-card p-5"
            onSubmit={(event) => {
              event.preventDefault();
              if (!open) return;
              run(
                () => submitDraft(open.id, details),
                "Application submitted. Keep the reference number for tracking."
              );
            }}
          >
            <p className="text-sm text-navy/70">
              Drafts expire 30 days after the last save
              {open.expiresAt ? ` (${new Date(open.expiresAt).toLocaleString()})` : ""}.
              A reference number is issued when you submit.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput
                label="Company legal name"
                required
                value={details.legalName}
                onChange={(event) => update({ legalName: event.target.value })}
              />
              <TextInput
                label="Your job title"
                required
                value={details.representativeTitle}
                onChange={(event) => update({ representativeTitle: event.target.value })}
              />
              <TextInput
                label="Company registration number"
                required
                value={details.registrationNumber}
                onChange={(event) => update({ registrationNumber: event.target.value })}
              />
              <TextInput
                label="Tax identification number"
                required
                value={details.taxIdentificationNumber}
                onChange={(event) => update({ taxIdentificationNumber: event.target.value })}
              />
              <TextInput
                label="Official company email"
                type="email"
                required
                value={details.officialEmail}
                onChange={(event) => update({ officialEmail: event.target.value })}
              />
              <TextInput
                label="Company phone"
                required
                value={details.phone}
                onChange={(event) => update({ phone: event.target.value })}
              />
            </div>
            <TextArea
              label="Registered address"
              required
              rows={3}
              value={details.registeredAddress}
              onChange={(event) => update({ registeredAddress: event.target.value })}
            />
            <div className="grid gap-4 lg:grid-cols-2">
              {REQUIRED_DOCUMENTS.map((document) => (
                <FileUpload
                  key={document.kind}
                  label={document.label}
                  multiple={false}
                  accept=".pdf,.png,.jpg,.jpeg"
                  helperText="PDF, PNG, or JPG. The file name is stored with the application."
                  files={fileFor(details, document.kind)}
                  onChange={(files) => setDocument(document.kind, files[0]?.name ?? "")}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  run(
                    () => saveDraft(open.id, details),
                    "Draft saved. You can sign in later to continue."
                  )
                }
              >
                Save draft
              </Button>
              <Button type="submit" variant="primary">
                Submit application
              </Button>
              <Button type="button" variant="ghost" onClick={() => setConfirmWithdraw(true)}>
                Withdraw draft
              </Button>
            </div>
          </form>
        )}

        {history.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-midnight">Earlier applications</h2>
            <ul className="divide-y divide-border rounded-lg border border-border bg-card">
              {history.map((application) => (
                <li key={application.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="text-sm font-medium text-midnight">
                      {application.legalName || "Untitled draft"}
                    </p>
                    <p className="text-xs text-navy/60">
                      {application.referenceNumber ?? "No reference number"}
                    </p>
                  </div>
                  <StatusBadge status={application.status} showDot />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <ConfirmDialog
        open={confirmWithdraw}
        intent="warning"
        title="Withdraw this application?"
        description="A withdrawn application cannot be edited again. You can start a new application afterward."
        confirmLabel="Withdraw application"
        onCancel={() => setConfirmWithdraw(false)}
        onConfirm={() => {
          if (!open) return;
          setConfirmWithdraw(false);
          run(() => withdraw(open.id), "Application withdrawn.");
        }}
      />
    </AppShell>
  );
}

export default function InsurerApplicationPage() {
  return (
    <RoleGuard requiredPermission="insurer-application:view">
      <ApplicationWorkspace />
    </RoleGuard>
  );
}
