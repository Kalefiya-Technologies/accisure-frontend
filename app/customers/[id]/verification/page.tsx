"use client";

import { Suspense, useState } from "react";
import { useParams } from "next/navigation";
import {
  CheckCircle2,
  FileArchive,
  HelpCircle,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { CustomerDetailShell } from "@/app/components/customers/CustomerDetailShell";
import {
  ActionButton,
  AlertBanner,
  Button,
  ConfirmDialog,
  EmptyState,
  PageLoader,
  StatusBadge,
  TextArea,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import type {
  Customer,
  VerificationHistoryEntry,
} from "@/app/lib/insurance-ops-types";

type VerificationDecision = VerificationHistoryEntry["decision"];

const DECISION_META: Record<
  VerificationDecision,
  {
    title: string;
    description: string;
    confirmLabel: string;
    intent: "approve" | "danger" | "warning";
  }
> = {
  Approve: {
    title: "Approve customer verification?",
    description:
      "The customer will be marked as verified and this note will be added to verification history.",
    confirmLabel: "Approve customer",
    intent: "approve",
  },
  Reject: {
    title: "Reject customer verification?",
    description:
      "The customer will be marked as rejected and this note will be added to verification history.",
    confirmLabel: "Reject customer",
    intent: "danger",
  },
  "Request more info": {
    title: "Request more information?",
    description:
      "The customer will be asked for more information and this note will be added to verification history.",
    confirmLabel: "Request more info",
    intent: "warning",
  },
};

function DetailField({
  label,
  value,
}: {
  label: string;
  value: string | undefined;
}) {
  return (
    <div>
      <dt className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
        {label}
      </dt>
      <dd className="mt-1 wrap-anywhere text-sm text-slate-900">
        {value || "Not provided"}
      </dd>
    </div>
  );
}

function ProfileSnapshot({ customer }: { customer: Customer }) {
  return (
    <section
      aria-labelledby="profile-snapshot-heading"
      className={`${panel} p-5`}
    >
      <div className="border-b border-slate-200 pb-4">
        <h2
          id="profile-snapshot-heading"
          className="text-lg font-semibold text-slate-900"
        >
          Profile snapshot
        </h2>
        <p className="text-sm text-slate-600">
          Review the customer&apos;s identity and contact information.
        </p>
      </div>
      <dl className="grid gap-x-6 gap-y-5 pt-5 sm:grid-cols-2 lg:grid-cols-3">
        <DetailField
          label="Full name"
          value={[customer.firstName, customer.middleName, customer.lastName]
            .filter(Boolean)
            .join(" ")}
        />
        <DetailField label="Date of birth" value={customer.dateOfBirth} />
        <DetailField label="Email" value={customer.email} />
        <DetailField label="Phone" value={customer.phone} />
        <DetailField
          label="Identification"
          value={`${customer.identificationType} · ${customer.identificationNumber}`}
        />
        <DetailField
          label="Location"
          value={[customer.address, customer.city, customer.region]
            .filter(Boolean)
            .join(", ")}
        />
      </dl>
    </section>
  );
}

function formatTimestamp(value: string) {
  return new Date(value).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });
}

export function CustomerVerificationContent() {
  const { id: customerId } = useParams<{ id: string }>();
  const { currentUser, effectivePermissions, hasPermission } = useAuth();
  const {
    state,
    submitCustomerForReview,
    decideCustomerVerification,
    setCustomerAccountStatus,
  } = useInsuranceOps();
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState("");
  const [actionError, setActionError] = useState("");
  const [pendingDecision, setPendingDecision] =
    useState<VerificationDecision | null>(null);
  const [showSuspendPrompt, setShowSuspendPrompt] = useState(false);

  const customer = state.customers.find((entry) => entry.id === customerId);
  if (!customer) {
    return (
      <CustomerDetailShell customerId={customerId}>
        {null}
      </CustomerDetailShell>
    );
  }

  const documents = state.documents
    .filter((document) => document.customerId === customerId)
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  const history = state.verificationHistory
    .filter((entry) => entry.customerId === customerId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const canVerify = hasPermission("customer:verify");
  const canManageStatus = hasPermission("customer:manage-status");
  const canSubmit =
    hasPermission("customer:edit") || hasPermission("customer:verify");
  const canSubmitCurrentStatus =
    customer.verificationStatus === "Unverified" ||
    customer.verificationStatus === "More info requested";
  const accountStatus = customer.accountStatus;
  const actor = currentUser
    ? {
        accountId: currentUser.id,
        name: `${currentUser.firstName} ${currentUser.lastName}`,
        permissions: effectivePermissions,
      }
    : null;

  function openDecision(decision: VerificationDecision) {
    if (!note.trim()) {
      setNoteError("A decision note is required.");
      return;
    }
    setNoteError("");
    setActionError("");
    setPendingDecision(decision);
  }

  async function confirmDecision() {
    if (!pendingDecision || !actor) {
      setActionError("No authenticated user.");
      setPendingDecision(null);
      return;
    }
    const decision = pendingDecision;
    setPendingDecision(null);
    const result = await decideCustomerVerification(
      actor,
      customerId,
      decision,
      note.trim()
    );
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    setNote("");
    setActionError("");
    if (
      decision === "Reject" &&
      canManageStatus &&
      accountStatus !== "Suspended"
    ) {
      setShowSuspendPrompt(true);
    }
  }

  async function submitForReview() {
    if (!actor) {
      setActionError("No authenticated user.");
      return;
    }
    const result = await submitCustomerForReview(actor, customerId);
    setActionError(result.ok ? "" : result.error);
  }

  async function suspendCustomer() {
    if (!actor) {
      setActionError("No authenticated user.");
      setShowSuspendPrompt(false);
      return;
    }
    setShowSuspendPrompt(false);
    const result = await setCustomerAccountStatus(actor, customerId, "Suspended");
    setActionError(result.ok ? "" : result.error);
  }

  const confirmation = pendingDecision
    ? DECISION_META[pendingDecision]
    : null;

  return (
    <CustomerDetailShell customerId={customerId}>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(20rem,0.65fr)]">
        <div className="space-y-5">
          <ProfileSnapshot customer={customer} />

          <section aria-labelledby="related-documents-heading" className="space-y-3">
            <div>
              <h2
                id="related-documents-heading"
                className="text-lg font-semibold text-slate-900"
              >
                Related documents
              </h2>
              <p className="text-sm text-slate-600">
                Customer documents available for this review.
              </p>
            </div>
            {documents.length === 0 ? (
              <EmptyState
                icon={<FileArchive className="h-6 w-6" />}
                title="No related documents"
                description="No customer documents are available for this verification."
              />
            ) : (
              <ul className={`${panel} divide-y divide-slate-200`}>
                {documents.map((document) => (
                  <li key={document.id} className="flex items-start gap-3 p-4">
                    <FileArchive
                      className="mt-0.5 h-5 w-5 shrink-0 text-slate-500"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="wrap-anywhere font-semibold text-slate-900">
                        {document.fileName}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        {document.purpose}
                      </p>
                      <p className="mt-2 text-xs text-slate-600">
                        {document.fileType} · {(document.sizeBytes / 1024).toFixed(1)} KB ·{" "}
                        <time dateTime={document.uploadedAt}>
                          {formatTimestamp(document.uploadedAt)}
                        </time>
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <section
            aria-labelledby="verification-actions-heading"
            className={`${panel} p-5`}
          >
            <div className="flex items-start gap-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-700">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2
                  id="verification-actions-heading"
                  className="text-lg font-semibold text-slate-900"
                >
                  Verification decision
                </h2>
                <div className="mt-2">
                  <StatusBadge status={customer.verificationStatus} />
                </div>
              </div>
            </div>

            {actionError && (
              <div className="mt-4">
                <AlertBanner
                  type="error"
                  title="Action could not be completed"
                  message={actionError}
                />
              </div>
            )}

            {!canVerify && !canSubmit ? (
              <div className="mt-4">
                <AlertBanner
                  type="warning"
                  title="Verification actions unavailable"
                  message="You do not have permission to verify customers."
                />
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {canSubmit && canSubmitCurrentStatus && (
                  <Button
                    variant="primary"
                    fullWidth
                    leftIcon={<Send className="h-4 w-4" />}
                    onClick={submitForReview}
                  >
                    Submit for review
                  </Button>
                )}

                {canVerify && (
                  <>
                    <TextArea
                      label="Decision note"
                      required
                      rows={4}
                      value={note}
                      onChange={(event) => {
                        setNote(event.target.value);
                        if (event.target.value.trim()) setNoteError("");
                      }}
                      error={noteError}
                      helperText="Explain the evidence or follow-up needed."
                    />
                    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
                      <ActionButton
                        intent="approve"
                        onClick={() => openDecision("Approve")}
                      >
                        Approve
                      </ActionButton>
                      <ActionButton
                        intent="reject"
                        onClick={() => openDecision("Reject")}
                      >
                        Reject
                      </ActionButton>
                      <Button
                        variant="warning"
                        className="sm:col-span-2 xl:col-span-1 2xl:col-span-2"
                        leftIcon={<HelpCircle className="h-4 w-4" />}
                        onClick={() => openDecision("Request more info")}
                      >
                        Request more info
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}
          </section>
        </aside>
      </div>

      <section aria-labelledby="verification-history-heading" className="space-y-3">
        <div>
          <h2
            id="verification-history-heading"
            className="text-lg font-semibold text-slate-900"
          >
            Verification history
          </h2>
          <p className="text-sm text-slate-600">
            Staff decisions and notes recorded for this customer.
          </p>
        </div>
        {history.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="h-6 w-6" />}
            title="No verification history"
            description="Completed verification decisions will appear here."
          />
        ) : (
          <ol className={`${panel} divide-y divide-slate-200`}>
            {history.map((entry) => (
              <li key={entry.id} className="flex gap-3 p-4">
                {entry.decision === "Approve" ? (
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
                    aria-hidden="true"
                  />
                ) : entry.decision === "Reject" ? (
                  <XCircle
                    className="mt-0.5 h-5 w-5 shrink-0 text-red-700"
                    aria-hidden="true"
                  />
                ) : (
                  <HelpCircle
                    className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      status={entry.decision}
                      tone={
                        entry.decision === "Approve"
                          ? "success"
                          : entry.decision === "Reject"
                            ? "error"
                            : "warning"
                      }
                      showIcon={false}
                    />
                    <p className="text-sm font-medium text-slate-900">
                      {entry.staffName}
                    </p>
                    <time
                      dateTime={entry.createdAt}
                      className="text-xs text-slate-600"
                    >
                      {formatTimestamp(entry.createdAt)}
                    </time>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
                    {entry.note}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(confirmation)}
        title={confirmation?.title ?? ""}
        description={confirmation?.description ?? ""}
        confirmLabel={confirmation?.confirmLabel}
        intent={confirmation?.intent}
        onConfirm={confirmDecision}
        onCancel={() => setPendingDecision(null)}
      />
      <ConfirmDialog
        open={showSuspendPrompt}
        title="Suspend this customer account?"
        description="The verification was rejected. You can also suspend the customer account now, or leave its current account status unchanged."
        confirmLabel="Suspend account"
        cancelLabel="Keep current status"
        intent="danger"
        onConfirm={suspendCustomer}
        onCancel={() => setShowSuspendPrompt(false)}
      />
    </CustomerDetailShell>
  );
}

export default function CustomerVerificationPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading customer verification..." />}>
      <CustomerVerificationContent />
    </Suspense>
  );
}
