"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  ClipboardCheck,
  FileText,
  FolderPlus,
  MailCheck,
  ShieldCheck,
  X,
} from "lucide-react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  AlertBanner,
  Button,
  DatePicker,
  DemoModeBanner,
  EmptyState,
  PageHeader,
  SelectDropdown,
  StatusBadge,
  TextArea,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useNotifications } from "@/app/context/NotificationContext";
import { usePlatformOnboarding } from "@/app/context/PlatformOnboardingContext";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import {
  ALLOWED_MANUAL_VERIFICATION_METHODS,
  VERIFICATION_RESULTS,
  getLatestLicenceVerification,
} from "@/app/lib/platform-onboarding-core";
import type {
  ApplicationDocument,
  ApplicationDocumentType,
  DocumentVerificationStatus,
  LicenceVerificationMethod,
  LicenceVerificationResult,
} from "@/app/lib/platform-onboarding-types";
import type { UserRole } from "@/app/lib/auth-types";
import { buildDemoInvitationLink } from "@/app/lib/platform-onboarding-core";

const DOC_REQUEST_OPTIONS: ApplicationDocumentType[] = [
  "Company Registration",
  "Insurance Authorization",
  "Insurance Licence",
  "Additional Document",
];

const INITIAL_ADMIN_ROLES: { value: UserRole; label: string }[] = [
  { value: "Insurance Officer", label: "Insurance Officer (Initial Tenant Lead)" },
  { value: "Management", label: "Management (Company Executive)" },
];

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function DetailRow({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold tracking-wide text-navy/60 uppercase">{label}</dt>
      <dd className="mt-1 wrap-anywhere text-sm font-medium text-midnight">
        {value || "Not provided"}
      </dd>
    </div>
  );
}

export default function InsurerApplicationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { currentUser, effectivePermissions } = useAuth();
  const { emitSystemNotification } = useNotifications();
  const { showToast } = useToast();
  const {
    state,
    startReview,
    requestMoreDocuments,
    verifyLicenceManually,
    decideApplication,
    inviteApprovedCompany,
    setDocumentVerification,
  } = usePlatformOnboarding();

  const application = state.applications.find((a) => a.id === id);

  // Manual licence verification form state
  const [verificationMethod, setVerificationMethod] = useState<LicenceVerificationMethod>(
    "Manual Document Inspection"
  );
  const [verificationDate, setVerificationDate] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [verificationResult, setVerificationResult] = useState<LicenceVerificationResult>("Verified");
  const [verificationNotes, setVerificationNotes] = useState("");
  const [verificationError, setVerificationError] = useState<string | null>(null);

  // Document preview modal
  const [previewDoc, setPreviewDoc] = useState<ApplicationDocument | null>(null);
  const [docFeedback, setDocFeedback] = useState("");
  const [lastInviteLink, setLastInviteLink] = useState<string | null>(null);

  // Request additional documents modal
  const [docsModalOpen, setDocsModalOpen] = useState(false);
  const [docsReason, setDocsReason] = useState("");
  const [selectedDocTypes, setSelectedDocTypes] = useState<ApplicationDocumentType[]>([
    "Additional Document",
  ]);
  const [docsError, setDocsError] = useState<string | null>(null);

  // Approve / Reject modal
  const [decisionModal, setDecisionModal] = useState<"Approved" | "Rejected" | null>(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [initialInviteRole, setInitialInviteRole] = useState<UserRole>("Insurance Officer");
  const [decisionError, setDecisionError] = useState<string | null>(null);

  const documents = useMemo(
    () =>
      state.documents
        .filter((d) => d.applicationId === id)
        .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt) || b.version - a.version),
    [state.documents, id]
  );

  const verifications = useMemo(
    () =>
      state.licenceVerifications
        .filter((v) => v.applicationId === id)
        .sort((a, b) => b.verifiedAt.localeCompare(a.verifiedAt)),
    [state.licenceVerifications, id]
  );

  const history = useMemo(
    () =>
      state.reviewHistory
        .filter((r) => r.applicationId === id)
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    [state.reviewHistory, id]
  );

  const linkedInvitations = useMemo(
    () => state.invitations.filter((inv) => inv.applicationId === id),
    [state.invitations, id]
  );

  const latestVerification = application ? getLatestLicenceVerification(state, application.id) : undefined;
  const isFinalized = application?.status === "Approved" || application?.status === "Rejected";
  const canApprove = Boolean(latestVerification && latestVerification.result === "Verified");

  const actor = currentUser
    ? {
        accountId: currentUser.id,
        name: `${currentUser.firstName} ${currentUser.lastName}`,
        permissions: effectivePermissions,
      }
    : null;

  async function handleStartReview() {
    if (!application) return;
    const res = await startReview(actor, application.id);
    if (!res.ok) {
      showToast({ type: "error", title: "Unable to start review", message: res.error });
      return;
    }
    showToast({ type: "info", title: "Review started", message: `${application.companyName} moved to Under Review.` });
  }

  async function handleRecordVerification(e: React.FormEvent) {
    e.preventDefault();
    if (!application) return;
    setVerificationError(null);
    const res = await verifyLicenceManually(actor, application.id, {
      verificationMethod,
      verificationDate,
      result: verificationResult,
      notes: verificationNotes,
    });
    if (!res.ok) {
      setVerificationError(res.error);
      return;
    }
    emitSystemNotification({
      title: "Manual licence verification recorded",
      message: `${application.companyName} licence ${application.licenceNumber} marked ${verificationResult} (${verificationMethod}).`,
      type: verificationResult === "Verified" ? "Approval" : "Alert",
      relatedModule: "Administration",
      relatedRecord: application.id,
      href: `/admin/insurer-applications/${application.id}`,
      requiredPermission: "user:manage",
      targetPermission: "user:manage",
    });
    showToast({
      type: verificationResult === "Verified" ? "success" : "warning",
      title: "Verification recorded",
      message: `Manual check saved (${verificationResult}).`,
    });
    setVerificationNotes("");
  }

  function toggleDocType(docType: ApplicationDocumentType) {
    setSelectedDocTypes((prev) =>
      prev.includes(docType) ? prev.filter((d) => d !== docType) : [...prev, docType]
    );
  }

  async function handleRequestDocuments(e: React.FormEvent) {
    e.preventDefault();
    if (!application) return;
    setDocsError(null);
    const res = await requestMoreDocuments(actor, application.id, docsReason, selectedDocTypes);
    if (!res.ok) {
      setDocsError(res.error);
      return;
    }
    emitSystemNotification({
      title: "Additional documents requested",
      message: `Requested follow-up documents from ${application.companyName}: ${docsReason.trim()}`,
      type: "Reminder",
      relatedModule: "Administration",
      relatedRecord: application.id,
      href: `/admin/insurer-applications/${application.id}`,
      requiredPermission: "user:manage",
      targetPermission: "user:manage",
    });
    showToast({
      type: "warning",
      title: "Documents requested",
      message: `${application.companyName} moved to Additional Documents Requested.`,
    });
    setDocsModalOpen(false);
    setDocsReason("");
  }

  async function handleConfirmDecision(e: React.FormEvent) {
    e.preventDefault();
    if (!application || !decisionModal) return;
    setDecisionError(null);
    const res = await decideApplication(
      actor,
      application.id,
      decisionModal,
      decisionReason,
      initialInviteRole
    );
    if (!res.ok) {
      setDecisionError(res.error);
      return;
    }
    emitSystemNotification({
      title: `Insurer application ${decisionModal.toLowerCase()}`,
      message:
        decisionModal === "Approved"
          ? isBackendAuthConfigured()
            ? `${application.companyName} approved. Invitation emailed to ${application.contactEmail}.`
            : `${application.companyName} approved and initial invitation issued to ${application.contactEmail}.`
          : `${application.companyName} rejected: ${decisionReason.trim()}`,
      type: decisionModal === "Approved" ? "Approval" : "Alert",
      relatedModule: "Administration",
      relatedRecord: application.id,
      href: `/admin/insurer-applications/${application.id}`,
      requiredPermission: "user:manage",
      targetPermission: "user:manage",
    });
    if (decisionModal === "Approved" && res.data.invitation?.demoToken) {
      setLastInviteLink(buildDemoInvitationLink(res.data.invitation.demoToken));
    }
    showToast({
      type: decisionModal === "Approved" ? "success" : "warning",
      title: `Application ${decisionModal}`,
      message: res.info,
    });
    setDecisionModal(null);
    setDecisionReason("");
  }

  async function handleSendInvitation() {
    if (!application) return;
    const res = await inviteApprovedCompany(application.id);
    if (!res.ok) {
      showToast({ type: "error", title: "Invitation not sent", message: res.error });
      return;
    }
    showToast({ type: "success", title: "Invitation sent", message: res.info });
  }

  function handleDocumentStatus(status: DocumentVerificationStatus) {
    if (!previewDoc) return;
    const res = setDocumentVerification(actor, previewDoc.id, status, docFeedback);
    if (!res.ok) {
      showToast({ type: "error", title: "Could not update document", message: res.error });
      return;
    }
    showToast({ type: "success", title: "Document status updated", message: res.info });
    setPreviewDoc(null);
    setDocFeedback("");
  }

  return (
    <RoleGuard requiredPermission="user:manage">
      <AppShell
        breadcrumbs={[
          { label: "Administration", href: "/admin/users" },
          { label: "Insurer Applications", href: "/admin/insurer-applications" },
          { label: application?.id ?? id },
        ]}
      >
        {!application ? (
          <EmptyState
            title="Insurer application not found"
            description="Verify the application reference ID and try again."
            icon={<Building2 className="h-6 w-6 text-navy/50" />}
            action={
              <Link href="/admin/insurer-applications">
                <Button variant="primary" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />}>
                  Back to Applications
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-5">
            {!isBackendAuthConfigured() ? <DemoModeBanner /> : null}
            <PageHeader
              title={application.companyName}
              description={`Application ${application.id} · Submitted ${application.submittedAt.slice(0, 10)}`}
              badge={<StatusBadge status={application.status} showDot />}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <Link href="/admin/insurer-applications">
                    <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
                      Queue
                    </Button>
                  </Link>
                  {application.status === "Submitted" && (
                    <Button variant="secondary" size="sm" onClick={handleStartReview}>
                      Start Review
                    </Button>
                  )}
                  {!isFinalized && (
                    <>
                      <Button
                        variant="warning"
                        size="sm"
                        leftIcon={<FolderPlus className="h-3.5 w-3.5" />}
                        onClick={() => {
                          setDocsError(null);
                          setDocsModalOpen(true);
                        }}
                      >
                        Request Additional Docs
                      </Button>
                      <ActionButton
                        intent="reject"
                        size="sm"
                        onClick={() => {
                          setDecisionError(null);
                          setDecisionModal("Rejected");
                        }}
                      >
                        Reject
                      </ActionButton>
                      <ActionButton
                        intent="approve"
                        size="sm"
                        disabled={!canApprove}
                        title={
                          canApprove
                            ? isBackendAuthConfigured()
                              ? "Approve application and email the invitation to the register address"
                              : "Approve application and issue onboarding invitation"
                            : "Record a manual licence verification with result 'Verified' first"
                        }
                        onClick={() => {
                          setDecisionError(null);
                          setDecisionModal("Approved");
                        }}
                      >
                        Approve & Invite
                      </ActionButton>
                    </>
                  )}
                  {isBackendAuthConfigured() && application.status === "Approved" && (
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<MailCheck className="h-3.5 w-3.5" />}
                      onClick={() => void handleSendInvitation()}
                    >
                      Resend invitation
                    </Button>
                  )}
                </div>
              }
            />

            <AlertBanner
              type="info"
              title="Important Distinction — Manual Verification Only (MVP)"
              message="Automated licence verification is not included in this MVP. AcciSure does not claim a licence was automatically verified unless a real regulator verification service exists. Reviewers must inspect documents manually and explicitly record the verification result, method, and date."
            />

            {application.status === "Additional Documents Requested" && application.lastAdminRequestNote && (
              <AlertBanner
                type="warning"
                title="Awaiting Additional Documents from Applicant"
                message={`Requested (${application.requestedDocTypes?.join(", ") || "Additional Document"}): ${application.lastAdminRequestNote}`}
              />
            )}

            {application.decisionReason && (
              <AlertBanner
                type={application.status === "Approved" ? "success" : "error"}
                title={`Application ${application.status} by ${application.decidedByName ?? "Administrator"}`}
                message={`Reason: ${application.decisionReason}`}
              />
            )}

            <div className="grid gap-5 xl:grid-cols-12">
              {/* Left column: Registration Info + Documents + Licence Details */}
              <div className="space-y-5 xl:col-span-7">
                {/* 1. Company Registration Information */}
                <section className={`${panel} p-5`}>
                  <div className="flex items-center justify-between border-b border-navy/10 pb-3">
                    <div>
                      <h2 className="text-base font-bold text-navy">
                        1. Company Registration Information
                      </h2>
                      <p className="text-xs text-navy/65">
                        Legal identity, tax registration, and official onboarding contact.
                      </p>
                    </div>
                    <Building2 className="h-5 w-5 text-primary" />
                  </div>
                  <dl className="grid gap-4 pt-4 sm:grid-cols-2">
                    <DetailRow label="Legal Company Name" value={application.companyName} />
                    <DetailRow label="Commercial Registration #" value={application.registrationNumber} />
                    <DetailRow label="TIN Number" value={application.tinNumber} />
                    <DetailRow
                      label="Head Office"
                      value={`${application.headOfficeAddress}, ${application.city}, ${application.region}`}
                    />
                    <DetailRow label="Representative Name" value={application.contactPersonName} />
                    <DetailRow
                      label="Position at company"
                      value={application.contactPosition}
                    />
                    <DetailRow label="Contact Email" value={application.contactEmail} />
                    <DetailRow label="Contact Phone" value={application.contactPhone} />
                    <DetailRow label="Approved Insurer ID" value={application.approvedInsurerId ?? "Pending approval"} />
                    <DetailRow
                      label="Preferred plan"
                      value={application.preferredPlanCode ?? "Starter"}
                    />
                    <DetailRow
                      label="Expected employees"
                      value={
                        application.expectedEmployees != null
                          ? String(application.expectedEmployees)
                          : undefined
                      }
                    />
                    <DetailRow
                      label="Expected branches"
                      value={
                        application.expectedBranches != null
                          ? String(application.expectedBranches)
                          : undefined
                      }
                    />
                    <DetailRow
                      label="Required modules"
                      value={(application.requiredModules ?? []).join(", ") || undefined}
                    />
                    <DetailRow
                      label="Additional requirements"
                      value={application.additionalRequirements}
                    />
                  </dl>
                </section>

                {/* 2. Authorization & Licence Documents */}
                <section className={`${panel} p-5`}>
                  <div className="flex items-center justify-between border-b border-navy/10 pb-3">
                    <div>
                      <h2 className="text-base font-bold text-navy">
                        2. Registration, Authorization &amp; Licence Documents
                      </h2>
                      <p className="text-xs text-navy/65">
                        Append-only document versions with SHA-256 integrity fingerprints.
                      </p>
                    </div>
                    <span className="rounded-full bg-page px-2.5 py-1 text-xs font-semibold text-navy">
                      {documents.length} file{documents.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  <ul className="divide-y divide-navy/10 pt-2">
                    {documents.map((doc) => (
                      <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <FileText className="h-4 w-4 shrink-0 text-primary" />
                            <span className="text-sm font-semibold text-midnight">{doc.docType}</span>
                            <span className="rounded-md bg-page px-1.5 py-0.5 font-mono text-[11px] font-semibold text-navy">
                              v{doc.version}
                            </span>
                            <StatusBadge
                              status={doc.verificationStatus ?? "Pending Review"}
                              showDot
                            />
                          </div>
                          <p className="mt-0.5 truncate text-xs text-navy/75">
                            {doc.fileName} · {doc.mimeType || "unknown type"} ·{" "}
                            {formatBytes(doc.sizeBytes)} · Uploaded{" "}
                            {doc.uploadedAt.slice(0, 10)}
                          </p>
                          {doc.reviewerFeedback ? (
                            <p className="mt-1 text-xs text-navy/80">
                              Reviewer feedback: {doc.reviewerFeedback}
                            </p>
                          ) : null}
                        </div>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => {
                            setDocFeedback(doc.reviewerFeedback ?? "");
                            setPreviewDoc(doc);
                          }}
                        >
                          Preview
                        </Button>
                      </li>
                    ))}
                  </ul>
                </section>

                {lastInviteLink ? (
                  <section className={`${panel} space-y-3 p-5`}>
                    <AlertBanner
                      type="info"
                      title="Simulated invitation (demo mode)"
                      message="No email was sent. Copy the demo activation link below for testing."
                    />
                    <p className="break-all rounded-lg bg-page p-3 font-mono text-xs text-midnight">
                      {lastInviteLink}
                    </p>
                    <Button
                      size="sm"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(lastInviteLink);
                          showToast({
                            type: "success",
                            title: "Copied",
                            message: "Demo invitation link copied to clipboard.",
                          });
                        } catch {
                          showToast({
                            type: "error",
                            title: "Copy failed",
                            message: "Select and copy the link manually.",
                          });
                        }
                      }}
                    >
                      Copy Invitation Link
                    </Button>
                  </section>
                ) : null}

                {/* 3. Linked Invitations & Review Audit Trail */}
                <section className={`${panel} p-5`}>
                  <div className="flex items-center justify-between border-b border-navy/10 pb-3">
                    <div>
                      <h2 className="text-base font-bold text-navy">
                        Onboarding Invitations &amp; Review History
                      </h2>
                      <p className="text-xs text-navy/65">
                        Every review step, document request, verification, and invitation issued.
                      </p>
                    </div>
                    <Link href="/admin/invitations">
                      <Button variant="outline" size="xs" leftIcon={<MailCheck className="h-3.5 w-3.5" />}>
                        All Invitations
                      </Button>
                    </Link>
                  </div>

                  {linkedInvitations.length > 0 && (
                    <div className="mt-3 space-y-2 rounded-xl border border-success/25 bg-success/5 p-3">
                      <p className="text-xs font-semibold tracking-wide text-navy uppercase">
                        Issued Onboarding Invitation(s)
                      </p>
                      {linkedInvitations.map((inv) => (
                        <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <span className="font-mono font-bold text-primary">{inv.id}</span> ·{" "}
                            <span className="font-semibold text-midnight">{inv.email}</span> ({inv.role})
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusBadge status={inv.status} showDot />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <ul className="mt-4 space-y-3">
                    {history.map((item) => (
                      <li key={item.id} className="rounded-xl border border-navy/10 bg-page p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-navy">{item.action}</span>
                          <span className="font-mono text-[11px] text-navy/60">
                            {item.occurredAt.replace("T", " ").slice(0, 16)} UTC
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-midnight">{item.note}</p>
                        <p className="mt-1 text-[11px] text-navy/60">Actor: {item.actorName}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              {/* Right column: Licence Details + Manual Verification Form & History */}
              <div className="space-y-5 xl:col-span-5">
                <section className={`${panel} p-5`}>
                  <div className="flex items-center justify-between border-b border-navy/10 pb-3">
                    <div>
                      <h2 className="text-base font-bold text-navy">
                        3. Submitted Insurance Licence
                      </h2>
                      <p className="text-xs text-navy/65">
                        Cross-check licence number, classes, and validity window.
                      </p>
                    </div>
                    <ShieldCheck className="h-5 w-5 text-primary" />
                  </div>
                  <dl className="grid gap-3 pt-4 sm:grid-cols-2">
                    <DetailRow label="Licence Number" value={application.licenceNumber} />
                    <DetailRow label="Issuing Authority" value={application.issuingAuthority} />
                    <DetailRow label="Issue Date" value={application.licenceIssueDate} />
                    <DetailRow label="Expiry Date" value={application.licenceExpiryDate} />
                  </dl>
                  <div className="mt-3">
                    <p className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
                      Authorized Motor Classes
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {application.authorizedClasses.map((cls) => (
                        <span
                          key={cls}
                          className="rounded-lg border border-navy/15 bg-page px-2.5 py-1 text-xs font-semibold text-navy"
                        >
                          {cls}
                        </span>
                      ))}
                    </div>
                  </div>
                </section>

                <section className={`${panel} p-5`}>
                  <div className="flex items-center justify-between border-b border-navy/10 pb-3">
                    <div>
                      <h2 className="text-base font-bold text-navy">
                        4. Record Manual Licence Verification
                      </h2>
                      <p className="text-xs text-navy/65">
                        Mode locked to Manual Document Review (MVP).
                      </p>
                    </div>
                    <StatusBadge status="Manual Document Review" />
                  </div>

                  {!isFinalized ? (
                    <form onSubmit={handleRecordVerification} className="mt-4 space-y-3">
                      {verificationError && (
                        <AlertBanner type="error" message={verificationError} />
                      )}

                      <SelectDropdown
                        label="Verification Method (Manual Only)"
                        required
                        value={verificationMethod}
                        onChange={(e) =>
                          setVerificationMethod(e.target.value as LicenceVerificationMethod)
                        }
                        options={ALLOWED_MANUAL_VERIFICATION_METHODS.map((m) => ({
                          value: m,
                          label: m,
                        }))}
                      />

                      <div className="grid gap-3 sm:grid-cols-2">
                        <SelectDropdown
                          label="Verification Result"
                          required
                          value={verificationResult}
                          onChange={(e) =>
                            setVerificationResult(e.target.value as LicenceVerificationResult)
                          }
                          options={VERIFICATION_RESULTS.map((r) => ({ value: r, label: r }))}
                        />
                        <DatePicker
                          label="Verification Date"
                          required
                          value={verificationDate}
                          onChange={(e) => setVerificationDate(e.target.value)}
                        />
                      </div>

                      <TextArea
                        label="Verification Findings & Notes"
                        required
                        rows={3}
                        value={verificationNotes}
                        onChange={(e) => setVerificationNotes(e.target.value)}
                        placeholder="Describe what was verified (e.g., NBE register match, stamp, expiry date, authorized classes)..."
                      />

                      <Button
                        type="submit"
                        variant="primary"
                        className="w-full"
                        leftIcon={<ClipboardCheck className="h-4 w-4" />}
                      >
                        Record Manual Verification
                      </Button>
                    </form>
                  ) : (
                    <p className="mt-3 text-xs text-navy/70">
                      This application is finalized ({application.status}). Verification records below are locked for audit.
                    </p>
                  )}

                  <div className="mt-5 border-t border-navy/10 pt-4">
                    <h3 className="text-xs font-semibold tracking-wide text-navy/65 uppercase">
                      Recorded Licence Verifications ({verifications.length})
                    </h3>
                    {verifications.length === 0 ? (
                      <div className="mt-2 flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs text-navy">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                        <span>
                          No manual licence verification recorded yet. Record a &quot;Verified&quot; check before approving this application.
                        </span>
                      </div>
                    ) : (
                      <ul className="mt-2 space-y-2.5">
                        {verifications.map((ver) => (
                          <li key={ver.id} className="rounded-xl border border-navy/10 bg-page p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <StatusBadge status={ver.result} showDot />
                              <span className="text-[11px] font-semibold text-navy/70">
                                {ver.verificationMode}
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs font-semibold text-midnight">
                              Method: {ver.verificationMethod}
                            </p>
                            <p className="mt-0.5 text-xs text-navy/75">
                              Verification Date: {ver.verificationDate} · By {ver.verifiedByName}
                            </p>
                            <p className="mt-1 text-xs text-navy/85">{ver.notes}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </section>
              </div>
            </div>

            {/* Document Preview Modal */}
            {previewDoc && (
              <div
                className="fixed inset-0 z-40 flex items-center justify-center bg-navy/45 p-4 backdrop-blur-xs"
                onClick={() => setPreviewDoc(null)}
              >
                <div
                  className="max-h-[90dvh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-3xl border border-navy/12 bg-card p-6 shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between border-b border-navy/10 pb-3">
                    <div>
                      <h2 className="text-lg font-bold text-navy">{previewDoc.docType}</h2>
                      <p className="text-xs text-navy/65">
                        {previewDoc.fileName} · {previewDoc.mimeType} · Uploaded{" "}
                        {previewDoc.uploadedAt.slice(0, 10)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(null)}
                      className="rounded-lg p-1.5 text-navy/55 hover:bg-page"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge
                      status={previewDoc.verificationStatus ?? "Pending Review"}
                      showDot
                    />
                    <span className="text-xs text-navy/65">
                      {formatBytes(previewDoc.sizeBytes)}
                    </span>
                  </div>
                  {previewDoc.previewDataUrl ? (
                    previewDoc.mimeType.startsWith("image/") ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={previewDoc.previewDataUrl}
                        alt={previewDoc.fileName}
                        className="max-h-[50dvh] w-full rounded-lg border border-border object-contain bg-page"
                      />
                    ) : (
                      <iframe
                        title={previewDoc.fileName}
                        src={previewDoc.previewDataUrl}
                        className="h-[50dvh] w-full rounded-lg border border-border bg-page"
                      />
                    )
                  ) : (
                    <AlertBanner
                      type="warning"
                      message="No demo preview payload is available for this file (missing upload bytes or file exceeded the local preview size limit)."
                    />
                  )}
                  <dl className="grid gap-3 text-xs sm:grid-cols-2">
                    <DetailRow label="Document ID" value={previewDoc.id} />
                    <DetailRow label="Type" value={previewDoc.mimeType} />
                    <DetailRow
                      label="Verification"
                      value={previewDoc.verificationStatus ?? "Pending Review"}
                    />
                    <DetailRow
                      label="Reviewed by"
                      value={previewDoc.verifiedByName ?? "Not reviewed"}
                    />
                  </dl>
                  <TextArea
                    label="Reviewer feedback"
                    value={docFeedback}
                    onChange={(event) => setDocFeedback(event.target.value)}
                    rows={2}
                    helperText="Required when rejecting or requesting a re-upload."
                  />
                  <AlertBanner
                    type="info"
                    title="Simulated document review"
                    message="Preview and verification statuses are demo-only. Production would use signed object-storage URLs."
                  />
                  <div className="flex flex-wrap justify-end gap-2">
                    {previewDoc.previewDataUrl ? (
                      <a
                        href={previewDoc.previewDataUrl}
                        download={previewDoc.fileName}
                        className="inline-flex"
                      >
                        <Button variant="outline" size="sm" type="button">
                          Download
                        </Button>
                      </a>
                    ) : null}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDocumentStatus("Verified")}
                    >
                      Mark Verified
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDocumentStatus("Requires Re-upload")}
                    >
                      Requires Re-upload
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleDocumentStatus("Rejected")}
                    >
                      Reject
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setPreviewDoc(null)}>
                      Close
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Request Additional Documents Modal */}
            {docsModalOpen && (
              <div
                className="fixed inset-0 z-40 flex items-center justify-center bg-navy/45 p-4 backdrop-blur-xs"
                onClick={() => setDocsModalOpen(false)}
              >
                <form
                  onSubmit={handleRequestDocuments}
                  className="w-full max-w-lg space-y-4 rounded-3xl border border-navy/12 bg-card p-6 shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between border-b border-navy/10 pb-3">
                    <div>
                      <h2 className="text-lg font-bold text-navy">Request Additional Documents</h2>
                      <p className="text-xs text-navy/65">
                        Ask {application.companyName} to upload missing or clearer documentation.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDocsModalOpen(false)}
                      className="rounded-lg p-1.5 text-navy/55 hover:bg-page"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {docsError && <AlertBanner type="error" message={docsError} />}

                  <div className="space-y-2">
                    <p className="text-xs font-semibold tracking-wide text-navy/70 uppercase">
                      Requested Document Categories
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {DOC_REQUEST_OPTIONS.map((dt) => {
                        const checked = selectedDocTypes.includes(dt);
                        return (
                          <label
                            key={dt}
                            className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                              checked
                                ? "border-primary bg-primary/8 text-primary"
                                : "border-navy/15 bg-page text-navy/75"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleDocType(dt)}
                              className="h-4 w-4 accent-primary"
                            />
                            <span>{dt}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <TextArea
                    label="Reason / Instructions for Applicant"
                    required
                    rows={3}
                    value={docsReason}
                    onChange={(e) => setDocsReason(e.target.value)}
                    placeholder="Specify what document is missing, expired, or unreadable..."
                  />

                  <div className="flex justify-end gap-2 pt-2">
                    <ActionButton intent="cancel" onClick={() => setDocsModalOpen(false)} />
                    <Button variant="warning" size="sm" type="submit">
                      Send Document Request
                    </Button>
                  </div>
                </form>
              </div>
            )}

            {/* Approve or Reject Decision Modal */}
            {decisionModal && (
              <div
                className="fixed inset-0 z-40 flex items-center justify-center bg-navy/45 p-4 backdrop-blur-xs"
                onClick={() => setDecisionModal(null)}
              >
                <form
                  onSubmit={handleConfirmDecision}
                  className="w-full max-w-lg space-y-4 rounded-3xl border border-navy/12 bg-card p-6 shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between border-b border-navy/10 pb-3">
                    <div>
                      <h2 className="text-lg font-bold text-navy">
                        {decisionModal === "Approved"
                          ? "Approve Insurer & Issue Invitation"
                          : "Reject Insurer Application"}
                      </h2>
                      <p className="text-xs text-navy/65">{application.companyName}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDecisionModal(null)}
                      className="rounded-lg p-1.5 text-navy/55 hover:bg-page"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {decisionError && <AlertBanner type="error" message={decisionError} />}

                  {decisionModal === "Approved" && (
                    <>
                      <AlertBanner
                        type="success"
                        message={
                          isBackendAuthConfigured()
                            ? `Manual verification recorded on ${latestVerification?.verificationDate} via ${latestVerification?.verificationMethod}. Approving emails the invitation and one-time code to ${application.contactEmail}. The applicant activates that invitation, then signs in.`
                            : `Manual verification recorded on ${latestVerification?.verificationDate} via ${latestVerification?.verificationMethod}. Approving will activate the tenant and create an onboarding invitation for ${application.contactEmail}.`
                        }
                      />
                      {!isBackendAuthConfigured() && (
                        <SelectDropdown
                          label="Initial Invited Role"
                          value={initialInviteRole}
                          onChange={(e) => setInitialInviteRole(e.target.value as UserRole)}
                          options={INITIAL_ADMIN_ROLES}
                        />
                      )}
                    </>
                  )}

                  <TextArea
                    label={
                      decisionModal === "Approved"
                        ? "Approval Rationale (Required)"
                        : "Rejection Reason (Required)"
                    }
                    required
                    rows={3}
                    value={decisionReason}
                    onChange={(e) => setDecisionReason(e.target.value)}
                    placeholder={
                      decisionModal === "Approved"
                        ? "Confirm registration, authorization, and manual licence verification basis..."
                        : "State why this application is rejected (e.g. expired licence, unverified registration)..."
                    }
                  />

                  <div className="flex justify-end gap-2 pt-2">
                    <ActionButton intent="cancel" onClick={() => setDecisionModal(null)} />
                    <ActionButton
                      intent={decisionModal === "Approved" ? "approve" : "reject"}
                      type="submit"
                    >
                      {decisionModal === "Approved" ? "Confirm Approval" : "Confirm Rejection"}
                    </ActionButton>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}
      </AppShell>
    </RoleGuard>
  );
}
