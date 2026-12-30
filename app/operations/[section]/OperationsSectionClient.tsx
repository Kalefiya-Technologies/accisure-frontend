"use client";

import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { useNotifications } from "@/app/context/NotificationContext";
import type {
  OperationRecord,
  OperationsSectionPayload,
} from "@/app/api/operations/route";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  AlertBanner,
  Button,
  DataTable,
  DataTableColumn,
  PageHeader,
  PageLoader,
  Pagination,
  SearchInput,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";
import {
  analyzeCompanySupplierDocument,
  downloadCompanyGarageSupplierDocument,
  downloadCompanyGarageSupplierDocumentById,
  downloadCompanyInvoiceDocument,
  downloadCompanyPartnershipDocument,
  formatEnumLabel,
  listCompanyGarageAuditLogs,
  listCompanyGarageInvoices,
  listCompanyGarageSuppliers,
  reviewCompanyGarageInvoice,
  reviewCompanyGarageSupplier,
  reviewCompanySupplierDocument,
  triggerBlobDownload,
  type NestGarageAuditLog,
  type NestGarageDocumentVerificationStatus,
  type NestGarageInvoice,
  type NestGarageSupplierForCompany,
  type NestInvoiceReviewAction,
  type NestSupplierReviewDecision,
} from "@/app/lib/garages-api";
import { DocumentVerificationStages } from "@/app/garage/_components/DocumentVerificationStages";
import type { Permission } from "@/app/lib/auth-types";
import { buildLiveOperationRecords } from "@/app/lib/operational-reports-core";
import {
  investigationStatusCounts,
  premiumRuleCounts,
  scopeWorkflowForInsurer,
  settlementPaymentCounts,
} from "@/app/lib/staff-workflow-core";
import {
  EMPTY_WORKFLOW,
  readWorkflow,
  subscribeWorkflow,
  syncAssessmentsFromServer,
  syncGaragesFromServer,
  syncInvestigationsFromServer,
  syncPremiumRulesFromServer,
  syncRecoveriesFromServer,
  syncSettlementsFromServer,
} from "@/app/lib/staff-workflow-store";
import {
  useScopedOpsState,
  useStaffInsurerScope,
} from "@/app/lib/use-staff-insurer";
import { ReportsModule } from "@/app/operations/_components/ReportsModule";
import { panel } from "@/app/components/ui/styles";
import {
  listIncomingRecoveryDemands,
  type IncomingRecoveryDemand,
} from "@/app/lib/recovery-api";
import { nestErrorMessage } from "@/app/lib/nest-fetch";

const SECTION_PERMISSION: Record<string, Permission> = {
  customers: "customer:view",
  policies: "policy:view",
  accidents: "accident:view",
  assessments: "assessment:view",
  investigations: "investigation:view",
  garages: "garage:view",
  finance: "payment:view",
  communication: "notification:view",
  reports: "report:view",
  "premium-rules": "premium-rule:view",
  settlements: "settlement:view",
  recovery: "recovery:view",
  audit: "audit:view",
  analytics: "analytics:view",
};

const CREATE_ACTIONS: Partial<
  Record<string, { label: string; permission: Permission; href: string }>
> = {
  garages: {
    label: "Register garage",
    permission: "garage:view",
    href: "/operations/garages/new",
  },
  recovery: {
    label: "Open recovery case",
    permission: "recovery:manage",
    href: "/operations/recovery/new",
  },
  settlements: {
    label: "Prepare settlement",
    permission: "settlement:create",
    href: "/operations/settlements/new",
  },
  finance: {
    label: "Prepare settlement",
    permission: "settlement:create",
    href: "/operations/settlements/new",
  },
  "premium-rules": {
    label: "Add premium rule",
    permission: "premium-rule:manage",
    href: "/operations/premium-rules/new",
  },
  assessments: {
    label: "Record AI assessment",
    permission: "assessment:review",
    href: "/operations/assessments/new",
  },
  investigations: {
    label: "Flag claim for review",
    permission: "claim:assign",
    href: "/operations/investigations/new",
  },
};

export function OperationsSectionClient({ section }: { section: string }) {
  const router = useRouter();
  const { currentUser, effectivePermissions, hasPermission, isHydrated } =
    useAuth();
  const { showToast } = useToast();
  const insurerScope = useStaffInsurerScope();
  const { state: rawOpsState, isHydrated: opsHydrated, apiMode } = useInsuranceOps();
  const opsState = useScopedOpsState(rawOpsState);
  const { notifications } = useNotifications();
  const rawWorkflow = useSyncExternalStore(
    subscribeWorkflow,
    readWorkflow,
    () => EMPTY_WORKFLOW
  );
  const workflow = useMemo(
    () => scopeWorkflowForInsurer(rawWorkflow, rawOpsState, insurerScope),
    [rawWorkflow, rawOpsState, insurerScope]
  );

  const [data, setData] = useState<OperationsSectionPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [refreshTick, setRefreshTick] = useState(0);
  const [incomingDemands, setIncomingDemands] = useState<IncomingRecoveryDemand[]>(
    []
  );
  const [suppliers, setSuppliers] = useState<NestGarageSupplierForCompany[]>([]);
  const [garageInvoices, setGarageInvoices] = useState<NestGarageInvoice[]>([]);
  const [garageAudits, setGarageAudits] = useState<NestGarageAuditLog[]>([]);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [requestedDocs, setRequestedDocs] = useState<Record<string, string>>({});
  const [validUntil, setValidUntil] = useState<Record<string, string>>({});
  const [agreementNotes, setAgreementNotes] = useState<Record<string, string>>({});
  const [paymentRefs, setPaymentRefs] = useState<Record<string, string>>({});
  const [invoiceNotes, setInvoiceNotes] = useState<Record<string, string>>({});
  const [reviewBusyId, setReviewBusyId] = useState<string | null>(null);
  const canManageGarages = hasPermission("garage:manage");
  const canReviewGarageInvoices =
    hasPermission("payment:process") ||
    hasPermission("settlement:approve") ||
    hasPermission("garage:manage");

  useEffect(() => {
    if (!isHydrated || !currentUser) return;
    const controller = new AbortController();

    fetch("/api/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        section,
        permissions: effectivePermissions,
      }),
      signal: controller.signal,
    })
      .then(async (res) => {
        if (res.status === 403) {
          router.replace("/403");
          return null;
        }
        if (!res.ok) {
          throw new Error(`Request failed (${res.status})`);
        }
        return (await res.json()) as OperationsSectionPayload;
      })
      .then((payload) => {
        if (payload) setData(payload);
      })
      .catch((err) => {
        if ((err as Error).name !== "AbortError") {
          setError("Unable to load operational module data.");
        }
      })
      .finally(() => {
        setLoading(false);
      });

    return () => controller.abort();
  }, [section, currentUser, effectivePermissions, isHydrated, refreshTick, router]);

  useEffect(() => {
    if (!apiMode) return;
    if (section === "premium-rules") {
      void syncPremiumRulesFromServer().then((synced) => {
        if (!synced.ok) setError(synced.error);
      });
    }
    if (section === "settlements" || section === "finance") {
      void syncSettlementsFromServer().then((synced) => {
        if (!synced.ok) setError(synced.error);
      });
    }
    if (section === "recovery") {
      void syncRecoveriesFromServer().then((synced) => {
        if (!synced.ok) setError(synced.error);
      });
      void listIncomingRecoveryDemands()
        .then((rows) => setIncomingDemands(rows))
        .catch((caught) => setError(nestErrorMessage(caught)));
    }
    if (section === "assessments") {
      void syncAssessmentsFromServer().then((synced) => {
        if (!synced.ok) setError(synced.error);
      });
    }
    if (section === "garages") {
      void syncGaragesFromServer().then((synced) => {
        if (!synced.ok) setError(synced.error);
      });
      void listCompanyGarageSuppliers()
        .then((rows) => setSuppliers(rows))
        .catch((caught) => setError(nestErrorMessage(caught)));
      void listCompanyGarageInvoices()
        .then((rows) => setGarageInvoices(rows))
        .catch(() => undefined);
      void listCompanyGarageAuditLogs()
        .then((rows) => setGarageAudits(rows))
        .catch(() => undefined);
    }
    if (section === "investigations") {
      void syncInvestigationsFromServer().then((synced) => {
        if (!synced.ok) setError(synced.error);
      });
    }
  }, [apiMode, section, refreshTick]);

  const liveRecords = useMemo(
    () =>
      buildLiveOperationRecords(section, opsState, workflow, notifications),
    [section, opsState, workflow, notifications]
  );

  const records = liveRecords.length ? liveRecords : data?.records ?? [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.id.toLowerCase().includes(q) ||
        r.primary.toLowerCase().includes(q) ||
        r.secondary.toLowerCase().includes(q) ||
        r.ownerOrActor.toLowerCase().includes(q)
    );
  }, [records, query]);

  const pageSize = 6;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);
  const createAction = CREATE_ACTIONS[section];
  const canCreate =
    createAction &&
    hasPermission(createAction.permission) &&
    !(
      section === "investigations" &&
      (currentUser?.roles ?? []).includes("Claims Fraud Investigator")
    );
  const investigationCounts =
    section === "investigations" ? investigationStatusCounts(workflow) : null;
  const investigationCards = investigationCounts
    ? [
        { label: "Flagged Claims", value: investigationCounts.flagged },
        {
          label: "Assigned Investigations",
          value: investigationCounts.assigned,
        },
        {
          label: "Under Investigation",
          value: investigationCounts.underInvestigation,
        },
        {
          label: "Awaiting Evidence",
          value: investigationCounts.awaitingEvidence,
        },
        {
          label: "Reports Submitted",
          value: investigationCounts.reportsSubmitted,
        },
        { label: "Closed Cases", value: investigationCounts.closed },
      ]
    : [];
  const financeCounts =
    section === "finance" ? settlementPaymentCounts(workflow) : null;
  const financeCards = financeCounts
    ? [
        {
          label: "Pending Settlements",
          value: financeCounts.pendingSettlements,
        },
        {
          label: "Payments Processing",
          value: financeCounts.paymentsProcessing,
        },
        {
          label: "Completed Payments",
          value: financeCounts.completedPayments,
        },
        { label: "Failed Payments", value: financeCounts.failedPayments },
        {
          label: "Awaiting Approval",
          value: financeCounts.awaitingApproval,
        },
        {
          label: "Total Paid",
          value: financeCounts.totalPaid,
          format: "currency" as const,
        },
      ]
    : [];
  const premiumCounts =
    section === "premium-rules" ? premiumRuleCounts(workflow) : null;
  const premiumCards = premiumCounts
    ? [
        { label: "Active Rules", value: premiumCounts.activeRules },
        { label: "Draft Rules", value: premiumCounts.draftRules },
        {
          label: "Pending Approval",
          value: premiumCounts.pendingApproval,
        },
      ]
    : [];
  const summaryCards = investigationCards.length
    ? investigationCards
    : financeCards.length
      ? financeCards
      : premiumCards;

  async function handleReviewSupplier(
    supplierId: string,
    decision: NestSupplierReviewDecision
  ) {
    const note = (reviewNotes[supplierId] ?? "").trim();
    if (!note) {
      showToast({
        type: "error",
        title: "Review note required",
        message: "Enter a note describing your review before saving the decision.",
      });
      return;
    }
    setReviewBusyId(supplierId);
    try {
      const requested = (requestedDocs[supplierId] ?? "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
      await reviewCompanyGarageSupplier(supplierId, decision, note, {
        ...(decision === "REQUEST_CORRECTION" && requested.length > 0
          ? { requestedDocTypes: requested }
          : {}),
        ...(validUntil[supplierId] ? { accreditationValidUntil: validUntil[supplierId] } : {}),
        ...(agreementNotes[supplierId]?.trim()
          ? { partnershipAgreementNote: agreementNotes[supplierId].trim() }
          : {}),
      });
      const [refreshed, audits] = await Promise.all([
        listCompanyGarageSuppliers(),
        listCompanyGarageAuditLogs().catch(() => [] as NestGarageAuditLog[]),
        syncGaragesFromServer(),
      ]);
      setSuppliers(refreshed);
      setGarageAudits(audits);
      setReviewNotes((prev) => ({ ...prev, [supplierId]: "" }));
      showToast({
        type: "success",
        title: "Partnership updated",
        message: `Status changed to ${formatEnumLabel(decision)} for your company only.`,
      });
    } catch (caught) {
      showToast({
        type: "error",
        title: "Review not saved",
        message: nestErrorMessage(caught),
      });
    } finally {
      setReviewBusyId(null);
    }
  }

  async function handleAnalyzeDocument(supplierId: string, documentId: string) {
    setReviewBusyId(documentId);
    try {
      await analyzeCompanySupplierDocument(supplierId, documentId);
      setSuppliers(await listCompanyGarageSuppliers());
      showToast({
        type: "success",
        title: "Verification completed",
        message: "Official registry verification remains separate from AI document reading and business information matching.",
      });
    } catch (caught) {
      showToast({
        type: "error",
        title: "Analysis failed",
        message: nestErrorMessage(caught),
      });
    } finally {
      setReviewBusyId(null);
    }
  }

  async function handleReviewDocument(
    supplierId: string,
    documentId: string,
    decision: NestGarageDocumentVerificationStatus
  ) {
    const note = (reviewNotes[supplierId] ?? "").trim();
    if (!note) {
      showToast({
        type: "error",
        title: "Review note required",
        message: "Enter a review note before marking a document status.",
      });
      return;
    }
    setReviewBusyId(documentId);
    try {
      await reviewCompanySupplierDocument(supplierId, documentId, decision, note);
      setSuppliers(await listCompanyGarageSuppliers());
      showToast({
        type: "success",
        title: "Document status recorded",
        message: formatEnumLabel(decision),
      });
    } catch (caught) {
      showToast({
        type: "error",
        title: "Could not update document",
        message: nestErrorMessage(caught),
      });
    } finally {
      setReviewBusyId(null);
    }
  }

  async function handleReviewInvoice(invoiceId: string, action: NestInvoiceReviewAction) {
    setReviewBusyId(invoiceId);
    try {
      await reviewCompanyGarageInvoice(invoiceId, {
        action,
        note: (invoiceNotes[invoiceId] ?? "").trim() || undefined,
        paymentReference: (paymentRefs[invoiceId] ?? "").trim() || undefined,
      });
      const [invoices, audits] = await Promise.all([
        listCompanyGarageInvoices(),
        listCompanyGarageAuditLogs().catch(() => [] as NestGarageAuditLog[]),
      ]);
      setGarageInvoices(invoices);
      setGarageAudits(audits);
      setInvoiceNotes((prev) => ({ ...prev, [invoiceId]: "" }));
      showToast({
        type: "success",
        title: "Invoice updated",
        message: formatEnumLabel(action),
      });
    } catch (caught) {
      showToast({
        type: "error",
        title: "Invoice update failed",
        message: nestErrorMessage(caught),
      });
    } finally {
      setReviewBusyId(null);
    }
  }

  async function handleDownloadSupplierDoc(
    supplierId: string,
    doc: { id?: string; index: number; fileName: string }
  ) {
    try {
      const blob = doc.id
        ? await downloadCompanyGarageSupplierDocumentById(supplierId, doc.id)
        : await downloadCompanyGarageSupplierDocument(supplierId, doc.index);
      triggerBlobDownload(blob, doc.fileName);
    } catch (caught) {
      showToast({
        type: "error",
        title: "Download failed",
        message: nestErrorMessage(caught),
      });
    }
  }

  const columns: DataTableColumn<OperationRecord>[] = [
    {
      key: "id",
      header: data?.columns.idLabel ?? "ID",
      sortable: true,
      sortValue: (r) => r.id,
      render: (r) => (
        <span className="font-mono text-xs font-bold text-primary">{r.id}</span>
      ),
    },
    {
      key: "primary",
      header: data?.columns.primaryLabel ?? "Item",
      sortable: true,
      sortValue: (r) => r.primary,
      render: (r) => (
        <div>
          <p className="font-semibold text-navy">{r.primary}</p>
          <p className="text-xs text-navy/60">{r.secondary}</p>
        </div>
      ),
    },
    {
      key: "actor",
      header: data?.columns.actorLabel ?? "Assigned",
      render: (r) => (
        <span className="text-xs text-navy/80">{r.ownerOrActor}</span>
      ),
    },
    {
      key: "date",
      header: data?.columns.dateLabel ?? "Date",
      sortable: true,
      sortValue: (r) => r.date,
      render: (r) => (
        <span className="font-mono text-xs text-navy/75">{r.date}</span>
      ),
    },
    {
      key: "metric",
      header: data?.columns.metricLabel ?? "Value",
      align: "right",
      render: (r) => (
        <span className="font-mono text-xs font-bold text-navy">{r.metric}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
  ];

  return (
    <RoleGuard
      requiredPermission={SECTION_PERMISSION[section] ?? "dashboard:view"}
    >
      <AppShell breadcrumbs={[{ label: data?.breadcrumb ?? section }]}>
        {(loading && !data) || !opsHydrated ? (
          <PageLoader label="Loading operational module..." />
        ) : error ? (
          <AlertBanner type="error" message={error} />
        ) : data ? (
          <div className="space-y-5">
            <PageHeader
              title={data.title}
              description={data.description}
              actions={
                <div className="flex flex-wrap gap-2">
                  {canCreate ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => router.push(createAction.href)}
                    >
                      {createAction.label}
                    </Button>
                  ) : null}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setLoading(true);
                      setRefreshTick((t) => t + 1);
                    }}
                    leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  >
                    Refresh
                  </Button>
                </div>
              }
            />

            {section === "audit" ? (
              <AlertBanner
                type="info"
                title="Immutable audit history"
                message="Audit records cannot be edited or deleted. Integrity is the chronological activity log written with each operational change."
              />
            ) : null}
            {section === "investigations" ? (
              <AlertBanner
                type="info"
                title="Flagged is not fraud"
                message="A flagged claim is queued for investigation assignment by an Insurance Claims Officer or Claims Manager. AI risk indicators support investigation and do not declare fraud. Final claim decisions stay with authorized officers."
              />
            ) : null}
            {section === "finance" ? (
              <AlertBanner
                type="info"
                title="Approved amounts are locked"
                message="Payment Administrators prepare and process payouts. They cannot change an already approved settlement amount. Failed or uncertain payments must be retried safely without creating duplicates."
              />
            ) : null}
            {section === "premium-rules" ? (
              <AlertBanner
                type="info"
                title="Approval required before activation"
                message="Underwriters create and submit premium rules. An authorized Insurance Manager or Officer activates them. Issued policies keep the premium calculation recorded at issue and are not silently recalculated when rules change."
              />
            ) : null}

            {summaryCards.length ? (
              <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
                {summaryCards.map((card) => (
                  <div key={card.label} className={`${panel} p-4`}>
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/55">
                      {card.label}
                    </p>
                    <p className="mt-2 font-display text-3xl text-navy">
                      {"format" in card && card.format === "currency"
                        ? card.value.toLocaleString()
                        : card.value}
                    </p>
                  </div>
                ))}
              </section>
            ) : null}

            {section === "reports" || section === "analytics" ? (
              <ReportsModule workflow={workflow} />
            ) : (
              <>
                <div className="rounded-2xl border border-navy/10 bg-card p-4 shadow-2xs">
                  <SearchInput
                    value={query}
                    onChange={(v) => {
                      setQuery(v);
                      setPage(1);
                    }}
                    placeholder="Filter operational records..."
                    className="max-w-md"
                  />
                </div>

                <DataTable
                  data={paged}
                  columns={columns}
                  keyExtractor={(r) => r.id}
                  onRowClick={(row) => {
                    if (row.href) router.push(row.href);
                  }}
                  emptyTitle="No records yet"
                  emptyDescription="Create a record in this module. Empty lists are expected until staff add data."
                />

                <Pagination
                  currentPage={page}
                  totalItems={filtered.length}
                  pageSize={pageSize}
                  onPageChange={setPage}
                />

                {section === "garages" && apiMode ? (
                  <div className="space-y-6">
                    <section className="space-y-3">
                      <div>
                        <h2 className="font-display text-xl text-navy">
                          Registered Garage Suppliers (Review & Accreditation)
                        </h2>
                        <p className="text-sm text-navy/70">
                          Review documents, location, repair capabilities, and suitability. Every decision applies only to your insurance company&apos;s supplier network.
                        </p>
                      </div>
                      {suppliers.length === 0 ? (
                        <p className={`${panel} p-5 text-sm text-navy/65`}>
                          No garage suppliers have registered on the central portal yet.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {suppliers.map((supplier) => {
                            const p = supplier.partnership;
                            const badgeStatus = !p
                              ? "Not Applied"
                              : formatEnumLabel(p.partnershipStatus ?? p.status);
                            return (
                              <div key={supplier.id} className={`${panel} space-y-3 p-4`}>
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div>
                                    <h3 className="text-base font-semibold text-navy">
                                      {supplier.businessName}
                                    </h3>
                                    <p className="text-xs text-navy/70">
                                      Licence: {supplier.licenceNumber}
                                      {supplier.licenceExpiryDate ? ` (expires ${supplier.licenceExpiryDate})` : ""} · TIN: {supplier.tinNumber}
                                      {supplier.commercialRegistrationNumber ? ` · CR: ${supplier.commercialRegistrationNumber}` : ""}
                                    </p>
                                    <p className="text-xs text-navy/70">
                                      Location: {[supplier.address, supplier.woreda ? `Woreda ${supplier.woreda}` : "", supplier.city, supplier.region].filter(Boolean).join(", ")}
                                    </p>
                                    <p className="text-xs text-navy/70">
                                      Capabilities: {supplier.serviceCategories}
                                    </p>
                                    <p className="text-xs text-navy/70">
                                      Contact: {supplier.contactPersonName} · {supplier.contactEmail} · {supplier.phone}
                                    </p>
                                    {p?.applicationReference ? (
                                      <p className="text-xs text-navy/65">
                                        Application Ref: {p.applicationReference}
                                        {p.accreditationValidUntil ? ` · Valid until ${p.accreditationValidUntil}` : ""}
                                      </p>
                                    ) : null}
                                    {p?.verificationNote ? (
                                      <p className="mt-1 text-xs text-navy/65">
                                        Last review note: {p.verificationNote}
                                      </p>
                                    ) : null}
                                  </div>
                                  <StatusBadge status={badgeStatus} showDot />
                                </div>

                                {(() => {
                                  const tradeDoc = supplier.documents.find(
                                    (d) => d.active !== false && d.docType === "TRADE_LICENCE",
                                  );
                                  const licenceExpired =
                                    (supplier.licenceExpiryDate &&
                                      new Date(supplier.licenceExpiryDate).getTime() < Date.now()) ||
                                    tradeDoc?.verificationStatus === "EXPIRED" ||
                                    tradeDoc?.validationStatus === "EXPIRED" ||
                                    (tradeDoc?.expiryDate &&
                                      new Date(tradeDoc.expiryDate).getTime() < Date.now());
                                  return licenceExpired ? (
                                    <AlertBanner
                                      type="error"
                                      title="Expired trade licence — approval blocked"
                                      message="This garage's trade licence is expired. Request a renewed trade licence before approving the partnership."
                                    />
                                  ) : null;
                                })()}

                                {supplier.documents.length > 0 ? (
                                  <div className="space-y-2">
                                    <p className="text-xs font-semibold uppercase tracking-[0.1em] text-navy/55">
                                      Business Documents (AI Reading · Information Matching · Official Verification)
                                    </p>
                                    {supplier.documents.map((doc) => (
                                      <div
                                        key={doc.id ?? `${doc.index}-${doc.fileName}`}
                                        className="space-y-2 rounded-lg border border-navy/10 px-3 py-3 text-xs"
                                      >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-medium text-navy">
                                              {formatEnumLabel(doc.docType)}: {doc.fileName}
                                            </span>
                                            {doc.verificationStatus ? (
                                              <StatusBadge status={formatEnumLabel(doc.verificationStatus)} showDot />
                                            ) : null}
                                          </div>
                                          <div className="flex flex-wrap gap-1.5">
                                            <Button
                                              type="button"
                                              size="sm"
                                              variant="outline"
                                              onClick={() => void handleDownloadSupplierDoc(supplier.id, doc)}
                                            >
                                              Download
                                            </Button>
                                            {canManageGarages && doc.id ? (
                                              <>
                                                <Button
                                                  type="button"
                                                  size="sm"
                                                  variant="outline"
                                                  loading={reviewBusyId === doc.id}
                                                  onClick={() => void handleAnalyzeDocument(supplier.id, doc.id!)}
                                                >
                                                  Re-run Verification
                                                </Button>
                                                <Button
                                                  type="button"
                                                  size="sm"
                                                  variant="outline"
                                                  loading={reviewBusyId === doc.id}
                                                  onClick={() => void handleReviewDocument(supplier.id, doc.id!, "VERIFIED")}
                                                >
                                                  Verify Manually
                                                </Button>
                                                <Button
                                                  type="button"
                                                  size="sm"
                                                  variant="outline"
                                                  loading={reviewBusyId === doc.id}
                                                  onClick={() => void handleReviewDocument(supplier.id, doc.id!, "NEEDS_CORRECTION")}
                                                >
                                                  Correction
                                                </Button>
                                                <Button
                                                  type="button"
                                                  size="sm"
                                                  variant="outline"
                                                  loading={reviewBusyId === doc.id}
                                                  onClick={() => void handleReviewDocument(supplier.id, doc.id!, "REJECTED")}
                                                >
                                                  Reject Doc
                                                </Button>
                                              </>
                                            ) : null}
                                          </div>
                                        </div>
                                        <DocumentVerificationStages doc={doc} />
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="text-xs text-navy/55">No documents uploaded.</p>
                                )}

                                {(supplier.partnershipDocuments ?? []).length > 0 ? (
                                  <div className="flex flex-wrap gap-2">
                                    {(supplier.partnershipDocuments ?? []).map((pdoc) => (
                                      <Button
                                        key={pdoc.id}
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={async () => {
                                          try {
                                            triggerBlobDownload(
                                              await downloadCompanyPartnershipDocument(pdoc.id),
                                              pdoc.fileName
                                            );
                                          } catch (caught) {
                                            showToast({
                                              type: "error",
                                              title: "Download failed",
                                              message: nestErrorMessage(caught),
                                            });
                                          }
                                        }}
                                      >
                                        Additional {pdoc.docType}: {pdoc.fileName}
                                      </Button>
                                    ))}
                                  </div>
                                ) : null}

                                {canManageGarages ? (
                                  <div className="grid gap-2 border-t border-navy/10 pt-3 sm:grid-cols-3">
                                    <TextInput
                                      label="Review note / reason"
                                      value={reviewNotes[supplier.id] ?? ""}
                                      onChange={(event) =>
                                        setReviewNotes((prev) => ({
                                          ...prev,
                                          [supplier.id]: event.target.value,
                                        }))
                                      }
                                      placeholder="Documents, location, capabilities checked..."
                                    />
                                    <TextInput
                                      label="Requested doc types (for correction)"
                                      value={requestedDocs[supplier.id] ?? ""}
                                      onChange={(event) =>
                                        setRequestedDocs((prev) => ({
                                          ...prev,
                                          [supplier.id]: event.target.value,
                                        }))
                                      }
                                      placeholder="TRADE_LICENCE, WORKSHOP_PHOTO"
                                    />
                                    <TextInput
                                      label="Accreditation valid until"
                                      type="date"
                                      value={validUntil[supplier.id] ?? ""}
                                      onChange={(event) =>
                                        setValidUntil((prev) => ({
                                          ...prev,
                                          [supplier.id]: event.target.value,
                                        }))
                                      }
                                    />
                                    <div className="sm:col-span-3">
                                      <TextInput
                                        label="Partnership agreement note (optional)"
                                        value={agreementNotes[supplier.id] ?? ""}
                                        onChange={(event) =>
                                          setAgreementNotes((prev) => ({
                                            ...prev,
                                            [supplier.id]: event.target.value,
                                          }))
                                        }
                                        placeholder="SLA reference or conditions..."
                                      />
                                    </div>
                                    <div className="flex flex-wrap gap-2 sm:col-span-3">
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        loading={reviewBusyId === supplier.id}
                                        onClick={() => void handleReviewSupplier(supplier.id, "UNDER_REVIEW")}
                                      >
                                        Start Review
                                      </Button>
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        loading={reviewBusyId === supplier.id}
                                        onClick={() => void handleReviewSupplier(supplier.id, "REQUEST_CORRECTION")}
                                      >
                                        Request Correction
                                      </Button>
                                      <Button
                                        type="button"
                                        size="sm"
                                        loading={reviewBusyId === supplier.id}
                                        disabled={Boolean(
                                          (() => {
                                            const tradeDoc = supplier.documents.find(
                                              (d) => d.active !== false && d.docType === "TRADE_LICENCE",
                                            );
                                            return (
                                              (supplier.licenceExpiryDate &&
                                                new Date(supplier.licenceExpiryDate).getTime() < Date.now()) ||
                                              tradeDoc?.verificationStatus === "EXPIRED" ||
                                              tradeDoc?.validationStatus === "EXPIRED" ||
                                              (tradeDoc?.expiryDate &&
                                                new Date(tradeDoc.expiryDate).getTime() < Date.now())
                                            );
                                          })(),
                                        )}
                                        onClick={() => void handleReviewSupplier(supplier.id, "APPROVE")}
                                      >
                                        Approve Partnership
                                      </Button>
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        loading={reviewBusyId === supplier.id}
                                        onClick={() => void handleReviewSupplier(supplier.id, "REJECT")}
                                      >
                                        Reject
                                      </Button>
                                      {p?.status === "APPROVED" ? (
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="outline"
                                          loading={reviewBusyId === supplier.id}
                                          onClick={() => void handleReviewSupplier(supplier.id, "SUSPEND")}
                                        >
                                          Suspend
                                        </Button>
                                      ) : null}
                                      {p?.status === "SUSPENDED" ? (
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="outline"
                                          loading={reviewBusyId === supplier.id}
                                          onClick={() => void handleReviewSupplier(supplier.id, "REACTIVATE")}
                                        >
                                          Reactivate
                                        </Button>
                                      ) : null}
                                    </div>
                                  </div>
                                ) : null}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>

                    <section className="space-y-3">
                      <div>
                        <h2 className="font-display text-xl text-navy">
                          Garage Invoices & Payment Tracking
                        </h2>
                        <p className="text-sm text-navy/70">
                          Review invoices linked to authorized repair work orders and record payment confirmations.
                        </p>
                      </div>
                      {garageInvoices.length === 0 ? (
                        <p className={`${panel} p-5 text-sm text-navy/65`}>
                          No garage invoices have been submitted to your company yet.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {garageInvoices.map((inv) => (
                            <div key={inv.id} className={`${panel} space-y-3 p-4`}>
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <h3 className="text-sm font-semibold text-navy">
                                    {inv.invoiceNumber} — {inv.garageName} · ETB {inv.totalAmount}
                                  </h3>
                                  <p className="text-xs text-navy/65">
                                    WO: {inv.workOrderNumber || "—"} · {inv.vehicleLabel} · Labour {inv.labourAmount} · Parts {inv.partsAmount} · Tax {inv.taxAmount}
                                  </p>
                                  {inv.paymentReference ? (
                                    <p className="text-xs text-success">
                                      Payment Ref: {inv.paymentReference}
                                      {inv.paymentDate ? ` (${inv.paymentDate})` : ""}
                                    </p>
                                  ) : null}
                                </div>
                                <StatusBadge status={formatEnumLabel(inv.status)} showDot />
                              </div>

                              {inv.documents.length > 0 ? (
                                <div className="flex flex-wrap gap-2">
                                  {inv.documents.map((doc) => (
                                    <Button
                                      key={doc.index}
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      onClick={async () => {
                                        try {
                                          triggerBlobDownload(
                                            await downloadCompanyInvoiceDocument(inv.id, doc.index),
                                            doc.fileName
                                          );
                                        } catch (caught) {
                                          showToast({
                                            type: "error",
                                            title: "Download failed",
                                            message: nestErrorMessage(caught),
                                          });
                                        }
                                      }}
                                    >
                                      {doc.fileName}
                                    </Button>
                                  ))}
                                </div>
                              ) : null}

                              {canReviewGarageInvoices && inv.status !== "DRAFT" && inv.status !== "PAID" && inv.status !== "REJECTED" ? (
                                <div className="grid gap-2 border-t border-navy/10 pt-3 sm:grid-cols-2">
                                  <TextInput
                                    label="Review / correction note"
                                    value={invoiceNotes[inv.id] ?? ""}
                                    onChange={(event) =>
                                      setInvoiceNotes((prev) => ({
                                        ...prev,
                                        [inv.id]: event.target.value,
                                      }))
                                    }
                                  />
                                  <TextInput
                                    label="Payment reference (required for Paid)"
                                    value={paymentRefs[inv.id] ?? ""}
                                    onChange={(event) =>
                                      setPaymentRefs((prev) => ({
                                        ...prev,
                                        [inv.id]: event.target.value,
                                      }))
                                    }
                                  />
                                  <div className="flex flex-wrap gap-2 sm:col-span-2">
                                    {inv.status === "SUBMITTED" ? (
                                      <Button size="sm" variant="outline" loading={reviewBusyId === inv.id} onClick={() => void handleReviewInvoice(inv.id, "START_REVIEW")}>
                                        Start Review
                                      </Button>
                                    ) : null}
                                    {inv.status === "SUBMITTED" || inv.status === "UNDER_REVIEW" || inv.status === "ON_HOLD" ? (
                                      <>
                                        <Button size="sm" variant="outline" loading={reviewBusyId === inv.id} onClick={() => void handleReviewInvoice(inv.id, "REQUEST_CORRECTION")}>
                                          Request Correction
                                        </Button>
                                        <Button size="sm" loading={reviewBusyId === inv.id} onClick={() => void handleReviewInvoice(inv.id, "APPROVE")}>
                                          Approve
                                        </Button>
                                        <Button size="sm" variant="outline" loading={reviewBusyId === inv.id} onClick={() => void handleReviewInvoice(inv.id, "REJECT")}>
                                          Reject
                                        </Button>
                                      </>
                                    ) : null}
                                    {inv.status === "APPROVED" ? (
                                      <Button size="sm" variant="outline" loading={reviewBusyId === inv.id} onClick={() => void handleReviewInvoice(inv.id, "MARK_PROCESSING")}>
                                        Mark Processing
                                      </Button>
                                    ) : null}
                                    {inv.status === "APPROVED" || inv.status === "PAYMENT_PROCESSING" ? (
                                      <Button size="sm" loading={reviewBusyId === inv.id} onClick={() => void handleReviewInvoice(inv.id, "MARK_PAID")}>
                                        Confirm Paid
                                      </Button>
                                    ) : null}
                                  </div>
                                </div>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    {garageAudits.length > 0 ? (
                      <section className={`${panel} space-y-2 p-4`}>
                        <h3 className="text-sm font-semibold text-navy">Garage Network Audit Log</h3>
                        <ul className="space-y-1 text-xs text-navy/75">
                          {garageAudits.slice(0, 20).map((log) => (
                            <li key={log.id}>
                              {new Date(log.createdAt).toLocaleString()} —{" "}
                              <strong>{formatEnumLabel(log.action)}</strong> ({log.entityType})
                              {log.reason ? `: ${log.reason}` : ""}
                            </li>
                          ))}
                        </ul>
                      </section>
                    ) : null}
                  </div>
                ) : null}

                {section === "recovery" ? (
                  <section className="space-y-3">
                    <h2 className="font-display text-xl text-navy">
                      Incoming recovery demands
                    </h2>
                    <p className="text-sm text-navy/70">
                      Official demands sent to this company by other AcciSure
                      insurers. The sender claim file stays private.
                    </p>
                    <DataTable
                      data={incomingDemands}
                      columns={[
                        {
                          key: "sender",
                          header: "Sender",
                          render: (row) => (
                            <span className="font-semibold text-navy">
                              {row.senderCompanyName}
                            </span>
                          ),
                        },
                        {
                          key: "claim",
                          header: "Claim reference",
                          render: (row) => (
                            <span className="font-mono text-xs">
                              {row.claimReference}
                            </span>
                          ),
                        },
                        {
                          key: "amount",
                          header: "Amount",
                          align: "right",
                          render: (row) => (
                            <span className="font-mono text-xs font-bold">
                              {row.currency} {row.amountToRecover}
                            </span>
                          ),
                        },
                        {
                          key: "status",
                          header: "Status",
                          render: (row) => <StatusBadge status={row.status} />,
                        },
                      ]}
                      keyExtractor={(row) => row.id}
                      onRowClick={(row) =>
                        router.push(`/operations/recovery/incoming/${row.id}`)
                      }
                      emptyTitle="No incoming demands"
                      emptyDescription="When another AcciSure insurer issues a recovery notice to this company, it appears here."
                    />
                  </section>
                ) : null}
              </>
            )}
          </div>
        ) : null}
      </AppShell>
    </RoleGuard>
  );
}
