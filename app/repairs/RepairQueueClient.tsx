"use client";

import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  AlertBanner,
  Button,
  ConfirmDialog,
  DataTable,
  DataTableColumn,
  PageHeader,
  Pagination,
  SearchInput,
  SelectDropdown,
  StatusBadge,
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { focusRing } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import {
  answerCompanyTenderQuestion,
  cancelCompanyRepair,
  createCompanyRepair,
  decideCompanyAdditionalRepair,
  downloadCompanyAdditionalRepairEvidence,
  formatEnumLabel,
  triggerBlobDownload,
  type RepairWithBackendMeta,
} from "@/app/lib/garages-api";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  REPAIR_QUEUE_SECTIONS,
  canManageRepairTenders,
  compareGarageQuotes,
  quoteDecision,
  quotesForRepair,
  repairSectionCount,
  repairsInSection,
  submittedGarageQuotes,
  type RepairQueueSectionId,
} from "@/app/lib/repair-operations-core";
import {
  EMPTY_WORKFLOW,
  approveRepairGarage,
  beginAssignedRepair,
  finishRepair,
  openRepairTender,
  readWorkflow,
  saveRepairProgress,
  saveRepairRequest,
  startRepairEvaluation,
  submitRepairQuote,
  subscribeWorkflow,
  syncGaragesFromServer,
  syncRepairsFromServer,
} from "@/app/lib/staff-workflow-store";
import {
  scopeWorkflowForInsurer,
  type GarageQuote,
  type RepairJob,
} from "@/app/lib/staff-workflow-core";
import { isRealInsurerScope } from "@/app/lib/insurer-scope";
import {
  useScopedOpsState,
  useStaffInsurerScope,
} from "@/app/lib/use-staff-insurer";

const EMPTY_COPY: Record<RepairQueueSectionId, { title: string; description: string }> = {
  requests: {
    title: "No repair requests",
    description:
      "Create a repair request from an approved damage assessment. The garage is chosen later, after quotations are compared.",
  },
  tenders: {
    title: "No open tenders",
    description: "Publish a repair request to invite every approved certified garage.",
  },
  quotes: {
    title: "No quotations yet",
    description:
      "Quotations appear here after a certified garage responds to an open tender with cost, parts, labor, time, and approach.",
  },
  evaluation: {
    title: "No quotations under evaluation",
    description:
      "Move an open tender here after at least one garage has submitted a quotation.",
  },
  awarded: {
    title: "No awarded contracts",
    description:
      "Approved garage selections appear here. Awarding the tender assigns the repair.",
  },
  active: {
    title: "No active repairs",
    description: "Awarded jobs appear here after the selected garage starts work.",
  },
  completed: {
    title: "No completed repairs",
    description:
      "Finished jobs appear here after the garage submits the completion report, final invoice, and supporting evidence.",
  },
};

type PendingAction =
  | { type: "publish"; repairId: string }
  | { type: "evaluate"; repairId: string }
  | { type: "award"; repairId: string; quoteId: string }
  | { type: "complete"; repairId: string };

function isSection(value: string | null): value is RepairQueueSectionId {
  return REPAIR_QUEUE_SECTIONS.some((section) => section.id === value);
}

function blankCompletion() {
  return { report: "", invoice: "", evidence: "" };
}

export function RepairQueueClient() {
  const router = useRouter();
  const { showToast } = useToast();
  const { currentUser, hasPermission } = useAuth();
  const insurerScope = useStaffInsurerScope();
  const { state: rawOps, apiMode } = useInsuranceOps();
  const ops = useScopedOpsState(rawOps);
  const rawWorkflow = useSyncExternalStore(
    subscribeWorkflow,
    readWorkflow,
    () => EMPTY_WORKFLOW
  );
  const canTender = Boolean(
    currentUser &&
      hasPermission("repair:manage") &&
      canManageRepairTenders(currentUser.roles)
  );
  const canQuote = hasPermission("quotation:manage");
  const workflow = useMemo(
    () =>
      scopeWorkflowForInsurer(rawWorkflow, rawOps, insurerScope, {
        allowOpenTendersForGarage: canQuote,
      }),
    [rawWorkflow, rawOps, insurerScope, canQuote]
  );
  const [section, setSection] = useState<RepairQueueSectionId>("requests");
  const activeSection = REPAIR_QUEUE_SECTIONS.find((item) => item.id === section)!;

  useEffect(() => {
    if (!apiMode) return;
    void syncGaragesFromServer();
    void syncRepairsFromServer();
  }, [apiMode]);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("section");
    if (isSection(requested)) {
      setSection(requested);
      return;
    }
    if (currentUser && !canTender) setSection("tenders");
  }, [currentUser, canTender]);

  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [claimId, setClaimId] = useState("");
  const [assessmentId, setAssessmentId] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [owner, setOwner] = useState("");
  const [damageSummary, setDamageSummary] = useState("");
  const [repairLocation, setRepairLocation] = useState("");
  const [tenderTerms, setTenderTerms] = useState("");
  const [submissionDeadline, setSubmissionDeadline] = useState("");
  const [questionDrafts, setQuestionDrafts] = useState<Record<string, string>>({});
  const [extraDecisionNotes, setExtraDecisionNotes] = useState<Record<string, string>>({});
  const [cancelReasons, setCancelReasons] = useState<Record<string, string>>({});
  const [quoteRepairId, setQuoteRepairId] = useState<string | null>(null);
  const [garageId, setGarageId] = useState("");
  const [repairCost, setRepairCost] = useState("");
  const [spareParts, setSpareParts] = useState("");
  const [laborCost, setLaborCost] = useState("");
  const [completionTime, setCompletionTime] = useState("");
  const [repairApproach, setRepairApproach] = useState("");
  const [progressDraft, setProgressDraft] = useState<Record<string, string>>({});
  const [completionDraft, setCompletionDraft] = useState<
    Record<string, { report: string; invoice: string; evidence: string }>
  >({});
  const [pending, setPending] = useState<PendingAction | null>(null);

  const certified = workflow.garages.filter((garage) => garage.status === "Approved");
  const approvedAssessments = workflow.aiAssessments.filter(
    (assessment) =>
      assessment.assessorDecision === "Accepted" ||
      assessment.assessorDecision === "Edited"
  );

  function garageName(id: string) {
    return workflow.garages.find((garage) => garage.id === id)?.name ?? "Unassigned";
  }

  function selectSection(next: RepairQueueSectionId) {
    setPage(1);
    setQuery("");
    setQuoteRepairId(null);
    setSection(next);
    router.replace(`/repairs?section=${next}`);
  }

  function applyAssessment(nextId: string) {
    setAssessmentId(nextId);
    const assessment = approvedAssessments.find((item) => item.id === nextId);
    if (!assessment) return;
    const claim = ops.claims.find(
      (item) => item.id === assessment.claimId || item.referenceNumber === assessment.claimId
    );
    setClaimId(claim?.referenceNumber || assessment.claimId);
    setDamageSummary(
      [assessment.damageTypes, assessment.suggestedParts, assessment.severity]
        .filter(Boolean)
        .join(" · ")
    );
    if (!claim) return;
    const matchedVehicle = ops.vehicles.find((item) => item.id === claim.vehicleId);
    if (matchedVehicle) {
      setVehicle(
        `${matchedVehicle.year} ${matchedVehicle.make} ${matchedVehicle.model} (${matchedVehicle.registrationNumber})`
      );
    }
    const customer = ops.customers.find((item) => item.id === claim.customerId);
    if (customer) {
      setOwner(
        [customer.firstName, customer.middleName, customer.lastName].filter(Boolean).join(" ")
      );
    }
  }

  function notify(result: { ok: boolean; error?: string }, title: string, message: string) {
    if (!result.ok) {
      showToast({
        type: "error",
        title: "Unable to update repair",
        message: result.error ?? "Check the repair details and try again.",
      });
      return false;
    }
    showToast({ type: "success", title, message });
    return true;
  }

  async function createRequest(event: React.FormEvent) {
    event.preventDefault();
    if (!currentUser) return;
    if (apiMode) {
      try {
        await createCompanyRepair(claimId, damageSummary, {
          ...(repairLocation.trim() ? { repairLocation: repairLocation.trim() } : {}),
          ...(tenderTerms.trim() ? { tenderTerms: tenderTerms.trim() } : {}),
          ...(submissionDeadline ? { submissionDeadline: new Date(submissionDeadline).toISOString() } : {}),
        });
        await syncRepairsFromServer();
        showToast({
          type: "success",
          title: "Repair tender created",
          message: "Accredited garages with valid licences have been invited.",
        });
      } catch (caught) {
        showToast({
          type: "error",
          title: "Unable to create tender",
          message: nestErrorMessage(caught),
        });
        return;
      }
    } else {
      const result = await saveRepairRequest(currentUser.id, {
        claimId,
        assessmentId,
        vehicle,
        owner,
        damageSummary,
        insurerId: isRealInsurerScope(insurerScope) ? insurerScope : undefined,
      });
      if (
        !notify(
          result,
          "Repair request created",
          "Publish it when certified garages should be invited to quote."
        )
      ) {
        return;
      }
    }
    setClaimId("");
    setAssessmentId("");
    setVehicle("");
    setOwner("");
    setDamageSummary("");
    setRepairLocation("");
    setTenderTerms("");
    setSubmissionDeadline("");
  }

  function openQuoteForm(repairId: string) {
    const existing = quotesForRepair(workflow, repairId);
    const nextGarage =
      existing.length === 1 ? existing[0].garageId : certified.length === 1 ? certified[0].id : "";
    const quote = existing.find((item) => item.garageId === nextGarage);
    setQuoteRepairId(repairId);
    setGarageId(nextGarage);
    setRepairCost(quote?.repairCost ?? "");
    setSpareParts(quote?.spareParts ?? "");
    setLaborCost(quote?.laborCost ?? "");
    setCompletionTime(quote?.estimatedCompletionTime ?? "");
    setRepairApproach(quote?.repairApproach ?? "");
  }

  function applyGarageQuote(nextGarageId: string) {
    setGarageId(nextGarageId);
    if (!quoteRepairId) return;
    const quote = quotesForRepair(workflow, quoteRepairId).find(
      (item) => item.garageId === nextGarageId
    );
    if (!quote) {
      setRepairCost("");
      setSpareParts("");
      setLaborCost("");
      setCompletionTime("");
      setRepairApproach("");
      return;
    }
    setRepairCost(quote.repairCost);
    setSpareParts(quote.spareParts);
    setLaborCost(quote.laborCost);
    setCompletionTime(quote.estimatedCompletionTime);
    setRepairApproach(quote.repairApproach);
  }

  async function submitQuote(event: React.FormEvent) {
    event.preventDefault();
    if (!currentUser || !quoteRepairId) return;
    const result = await submitRepairQuote(currentUser.id, {
      repairId: quoteRepairId,
      garageId,
      repairCost,
      spareParts,
      laborCost,
      estimatedCompletionTime: completionTime,
      repairApproach,
    });
    if (
      !notify(
        result,
        "Quotation submitted",
        "The insurer can compare it once evaluation starts."
      )
    ) {
      return;
    }
    setQuoteRepairId(null);
    selectSection("quotes");
  }

  async function runPending() {
    if (!pending || !currentUser) return;
    if (pending.type === "publish") {
      const result = await openRepairTender(pending.repairId, currentUser.id);
      if (!notify(result, "Tender published", "Approved garages can now submit quotations.")) {
        setPending(null);
        return;
      }
      setPending(null);
      selectSection("tenders");
      return;
    }
    if (pending.type === "evaluate") {
      const result = await startRepairEvaluation(pending.repairId);
      if (!notify(result, "Evaluation started", "Compare the quotations and approve one garage.")) {
        setPending(null);
        return;
      }
      setPending(null);
      selectSection("evaluation");
      return;
    }
    if (pending.type === "award") {
      const result = await approveRepairGarage(pending.repairId, pending.quoteId, currentUser.id);
      if (
        !notify(
          result,
          "Garage approved",
          "The tender is awarded and the repair is assigned to the selected garage."
        )
      ) {
        setPending(null);
        return;
      }
      setPending(null);
      selectSection("awarded");
      return;
    }
    const draft = completionDraft[pending.repairId] ?? blankCompletion();
    const result = await finishRepair(pending.repairId, {
      completionReport: draft.report,
      finalInvoice: draft.invoice,
      supportingEvidence: draft.evidence,
    });
    if (!notify(result, "Repair completed", "The completion report, invoice, and evidence are on file.")) {
      setPending(null);
      return;
    }
    setPending(null);
    selectSection("completed");
  }

  const needle = query.trim().toLowerCase();
  const filteredRepairs = useMemo(() => {
    if (section === "quotes") return [];
    return repairsInSection(workflow, section).filter((repair) => {
      if (!needle) return true;
      return [
        repair.id,
        repair.claimId,
        repair.assessmentId,
        repair.vehicle,
        repair.owner,
        repair.damageSummary,
        garageName(repair.garageId),
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [workflow, section, needle]);

  const filteredQuotes = useMemo(() => {
    if (section !== "quotes") return [];
    return submittedGarageQuotes(workflow).filter((quote) => {
      if (!needle) return true;
      const repair = workflow.repairs.find((item) => item.id === quote.repairId);
      return [
        quote.id,
        quote.repairId,
        quote.repairCost,
        quote.spareParts,
        quote.laborCost,
        quote.repairApproach,
        garageName(quote.garageId),
        repair?.vehicle ?? "",
        repair?.claimId ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [workflow, section, needle]);

  const pageSize = 5;
  const pagedRepairs = filteredRepairs.slice((page - 1) * pageSize, page * pageSize);
  const pagedQuotes = filteredQuotes.slice((page - 1) * pageSize, page * pageSize);
  const totalItems = section === "quotes" ? filteredQuotes.length : filteredRepairs.length;

  const requestColumns: DataTableColumn<RepairJob>[] = [
    {
      key: "id",
      header: "Request",
      render: (repair) => (
        <div>
          <p className="font-mono text-xs font-bold text-primary">{repair.id}</p>
          <p className="font-mono text-xs text-navy/60">{repair.claimId}</p>
        </div>
      ),
    },
    {
      key: "vehicle",
      header: "Vehicle & owner",
      render: (repair) => (
        <div>
          <p className="font-semibold text-navy">{repair.vehicle}</p>
          <p className="text-xs text-navy/65">{repair.owner}</p>
          <p className="text-xs text-navy/65">{repair.damageSummary}</p>
        </div>
      ),
    },
    {
      key: "assessment",
      header: "Assessment",
      render: (repair) => (
        <span className="font-mono text-xs">{repair.assessmentId}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (repair) => <StatusBadge status={repair.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (repair) =>
        canTender ? (
          <ActionButton
            intent="approve"
            size="xs"
            onClick={() => setPending({ type: "publish", repairId: repair.id })}
          >
            Publish tender
          </ActionButton>
        ) : (
          <span className="text-xs text-navy/60">Awaiting insurer</span>
        ),
    },
  ];

  const tenderColumns: DataTableColumn<RepairJob>[] = [
    requestColumns[0],
    requestColumns[1],
    {
      key: "quotes",
      header: "Quotations",
      render: (repair) => (
        <span className="font-mono text-xs">
          {quotesForRepair(workflow, repair.id).length}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (repair) => {
        const count = quotesForRepair(workflow, repair.id).length;
        return (
          <div className="flex flex-wrap justify-end gap-1">
            {canQuote ? (
              <ActionButton intent="edit" size="xs" onClick={() => openQuoteForm(repair.id)}>
                {count > 0 ? "Submit or update quote" : "Submit quotation"}
              </ActionButton>
            ) : null}
            {canTender ? (
              count === 0 ? (
                <span className="text-xs text-navy/60">Waiting for a quotation</span>
              ) : (
                <ActionButton
                  intent="approve"
                  size="xs"
                  onClick={() => setPending({ type: "evaluate", repairId: repair.id })}
                >
                  Start evaluation
                </ActionButton>
              )
            ) : null}
          </div>
        );
      },
    },
  ];

  const awardedColumns: DataTableColumn<RepairJob>[] = [
    requestColumns[0],
    requestColumns[1],
    {
      key: "garage",
      header: "Selected garage",
      render: (repair) => (
        <div>
          <p className="font-semibold text-navy">{garageName(repair.garageId)}</p>
          <p className="font-mono text-xs text-navy/65">{repair.estimateAmount || "—"}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (repair) => <StatusBadge status={repair.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (repair) =>
        canQuote ? (
          <ActionButton intent="approve" size="xs" onClick={async () => {
            const result = await beginAssignedRepair(repair.id);
            if (!notify(result, "Repair started", "Progress updates now belong on Active Repairs.")) return;
            selectSection("active");
          }}>
            Start repair
          </ActionButton>
        ) : (
          <span className="text-xs text-navy/60">Awaiting garage start</span>
        ),
    },
  ];

  const quoteColumns: DataTableColumn<GarageQuote>[] = [
    {
      key: "id",
      header: "Quotation",
      render: (quote) => {
        const repair = workflow.repairs.find((item) => item.id === quote.repairId);
        return (
          <div>
            <p className="font-mono text-xs font-bold text-primary">{quote.id}</p>
            <p className="text-xs text-navy/65">{repair?.vehicle || quote.repairId}</p>
          </div>
        );
      },
    },
    {
      key: "garage",
      header: "Garage",
      render: (quote) => {
        const garage = workflow.garages.find((item) => item.id === quote.garageId);
        return (
          <div>
            <p className="font-semibold text-navy">{garage?.name ?? quote.garageId}</p>
            <p className="text-xs text-navy/65">
              {[garage?.city, garage?.serviceCategories].filter(Boolean).join(" · ") || "Certified garage"}
            </p>
          </div>
        );
      },
    },
    {
      key: "cost",
      header: "Cost, parts, labor",
      render: (quote) => (
        <div className="text-xs text-navy">
          <p>Repair {quote.repairCost}</p>
          <p>Labor {quote.laborCost}</p>
          <p className="text-navy/65">{quote.spareParts}</p>
        </div>
      ),
    },
    {
      key: "time",
      header: "Time & approach",
      render: (quote) => (
        <div>
          <p className="text-xs font-semibold text-navy">{quote.estimatedCompletionTime}</p>
          <p className="text-xs text-navy/65">{quote.repairApproach}</p>
        </div>
      ),
    },
    {
      key: "decision",
      header: "Decision",
      render: (quote) => (
        <StatusBadge
          status={quoteDecision(
            workflow.repairs.find((item) => item.id === quote.repairId),
            quote
          )}
        />
      ),
    },
  ];

  const pendingRepair = pending
    ? workflow.repairs.find((repair) => repair.id === pending.repairId)
    : undefined;
  const pendingQuote =
    pending?.type === "award"
      ? workflow.garageQuotes.find((quote) => quote.id === pending.quoteId)
      : undefined;
  const confirmCopy = !pending
    ? { title: "", description: "", confirmLabel: "Confirm" }
    : pending.type === "publish"
      ? {
          title: "Publish this repair tender?",
          description: `Approved certified garages will be invited to quote on ${pendingRepair?.vehicle || "this vehicle"}. No garage is selected yet.`,
          confirmLabel: "Publish tender",
        }
      : pending.type === "evaluate"
        ? {
            title: "Start quote evaluation?",
            description:
              "New quotations close. Compare price, qualifications, availability, and repair time, then approve one garage.",
            confirmLabel: "Start evaluation",
          }
        : pending.type === "award"
          ? {
              title: `Approve ${pendingQuote ? garageName(pendingQuote.garageId) : "this garage"}?`,
              description: pendingQuote
                ? `This awards the tender and assigns the repair. Repair cost ${pendingQuote.repairCost}. Labor ${pendingQuote.laborCost}. Estimated completion ${pendingQuote.estimatedCompletionTime}.`
                : "This awards the tender and assigns the repair to the selected garage.",
              confirmLabel: "Approve garage",
            }
          : {
              title: "Submit repair completion?",
              description:
                "File the completion report, final invoice, and supporting evidence. The job then leaves the active queue.",
              confirmLabel: "Complete repair",
            };

  return (
    <RoleGuard requiredPermission="repair:manage">
      <AppShell breadcrumbs={[{ label: "Repair Queue & Quotes" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Repair Queue & Quotes"
            description="A repair request follows the approved damage assessment. The insurer publishes a tender, certified garages quote, and an authorized officer approves one garage before work starts."
          />

          <nav aria-label="Repair queue sections" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-7">
            {REPAIR_QUEUE_SECTIONS.map((item) => {
              const selected = item.id === section;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => selectSection(item.id)}
                  className={`rounded-xl border px-3 py-2 text-left ${focusRing} ${
                    selected
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-navy/10 bg-card text-navy hover:bg-page"
                  }`}
                >
                  <span className="block text-sm font-semibold">{item.label}</span>
                  <span className="block text-xs opacity-80">
                    {repairSectionCount(workflow, item.id)}
                  </span>
                </button>
              );
            })}
          </nav>

          <p className="text-sm text-navy/70">{activeSection.purpose}</p>

          {canTender && certified.length === 0 && (section === "requests" || section === "tenders") ? (
            <AlertBanner
              type="warning"
              title="No certified garage is approved"
              message="Register and approve at least one garage before publishing a repair tender."
            />
          ) : null}

          {section === "requests" && canTender ? (
            <form
              className="grid gap-3 rounded-2xl border border-navy/10 bg-card p-4 md:grid-cols-2"
              onSubmit={createRequest}
            >
              <div className="md:col-span-2">
                <SelectDropdown
                  label="Approved assessment"
                  value={assessmentId}
                  helperText="Damage assessment is completed by the Surveyor. Accepted and edited assessments can be copied here."
                  options={[
                    { value: "", label: "Enter an approved assessment reference" },
                    ...approvedAssessments.map((assessment) => ({
                      value: assessment.id,
                      label: `${assessment.claimId} · ${assessment.damageTypes || assessment.severity || "Assessment"}`,
                    })),
                  ]}
                  onChange={(event) => applyAssessment(event.target.value)}
                />
              </div>
              <TextInput
                label="Claim ID"
                required
                value={claimId}
                onChange={(event) => setClaimId(event.target.value)}
              />
              <TextInput
                label="Assessment reference"
                required
                value={assessmentId}
                onChange={(event) => setAssessmentId(event.target.value)}
              />
              <TextInput
                label="Vehicle"
                required
                value={vehicle}
                onChange={(event) => setVehicle(event.target.value)}
              />
              <TextInput
                label="Owner"
                required
                value={owner}
                onChange={(event) => setOwner(event.target.value)}
              />
              <div className="md:col-span-2">
                <TextArea
                  label="Damage summary"
                  required
                  value={damageSummary}
                  onChange={(event) => setDamageSummary(event.target.value)}
                />
              </div>
              {apiMode ? (
                <>
                  <TextInput
                    label="Repair location (optional)"
                    value={repairLocation}
                    onChange={(event) => setRepairLocation(event.target.value)}
                  />
                  <TextInput
                    label="Submission deadline (optional)"
                    type="datetime-local"
                    value={submissionDeadline}
                    onChange={(event) => setSubmissionDeadline(event.target.value)}
                  />
                  <div className="md:col-span-2">
                    <TextInput
                      label="Tender terms & inspection arrangements (optional)"
                      value={tenderTerms}
                      onChange={(event) => setTenderTerms(event.target.value)}
                    />
                  </div>
                </>
              ) : null}
              <div className="md:col-span-2">
                <Button type="submit" variant="primary">
                  Create repair request
                </Button>
              </div>
            </form>
          ) : null}

          {section === "tenders" && quoteRepairId && canQuote ? (
            <form
              className="grid gap-3 rounded-2xl border border-navy/10 bg-card p-4 md:grid-cols-2"
              onSubmit={submitQuote}
            >
              <div className="md:col-span-2">
                <p className="text-sm font-semibold text-navy">
                  Quotation for {workflow.repairs.find((repair) => repair.id === quoteRepairId)?.vehicle}
                </p>
              </div>
              <SelectDropdown
                label="Certified garage"
                required
                value={garageId}
                options={[
                  { value: "", label: "Select an approved garage" },
                  ...certified.map((garage) => ({
                    value: garage.id,
                    label: `${garage.name} · ${garage.city}`,
                  })),
                ]}
                onChange={(event) => applyGarageQuote(event.target.value)}
              />
              <TextInput
                label="Repair cost"
                required
                value={repairCost}
                onChange={(event) => setRepairCost(event.target.value)}
              />
              <TextInput
                label="Labor cost"
                required
                value={laborCost}
                onChange={(event) => setLaborCost(event.target.value)}
              />
              <TextInput
                label="Estimated completion time"
                required
                value={completionTime}
                onChange={(event) => setCompletionTime(event.target.value)}
              />
              <div className="md:col-span-2">
                <TextInput
                  label="Required spare parts"
                  required
                  value={spareParts}
                  onChange={(event) => setSpareParts(event.target.value)}
                />
              </div>
              <div className="md:col-span-2">
                <TextArea
                  label="Repair approach"
                  required
                  value={repairApproach}
                  onChange={(event) => setRepairApproach(event.target.value)}
                />
              </div>
              <div className="flex flex-wrap gap-2 md:col-span-2">
                <Button type="submit" variant="primary">
                  Submit quotation
                </Button>
                <Button type="button" variant="outline" onClick={() => setQuoteRepairId(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : null}

          <SearchInput
            value={query}
            onChange={(value) => {
              setQuery(value);
              setPage(1);
            }}
            placeholder="Search request, claim, vehicle, garage..."
          />

          {section === "requests" ? (
            <DataTable
              data={pagedRepairs}
              columns={requestColumns}
              keyExtractor={(repair) => repair.id}
              emptyTitle={EMPTY_COPY.requests.title}
              emptyDescription={EMPTY_COPY.requests.description}
            />
          ) : null}

          {section === "tenders" ? (
            <DataTable
              data={pagedRepairs}
              columns={tenderColumns}
              keyExtractor={(repair) => repair.id}
              emptyTitle={EMPTY_COPY.tenders.title}
              emptyDescription={EMPTY_COPY.tenders.description}
            />
          ) : null}

          {section === "quotes" ? (
            <DataTable
              data={pagedQuotes}
              columns={quoteColumns}
              keyExtractor={(quote) => quote.id}
              emptyTitle={EMPTY_COPY.quotes.title}
              emptyDescription={EMPTY_COPY.quotes.description}
            />
          ) : null}

          {section === "evaluation" ? (
            pagedRepairs.length === 0 ? (
              <DataTable
                data={[]}
                columns={requestColumns}
                keyExtractor={(repair) => repair.id}
                emptyTitle={EMPTY_COPY.evaluation.title}
                emptyDescription={EMPTY_COPY.evaluation.description}
              />
            ) : (
              <div className="space-y-4">
                {pagedRepairs.map((repair) => (
                  <section
                    key={repair.id}
                    className="space-y-3 rounded-2xl border border-navy/10 bg-card p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs font-bold text-primary">{repair.id}</p>
                        <h2 className="text-base font-semibold text-navy">{repair.vehicle}</h2>
                        <p className="text-sm text-navy/70">
                          {repair.owner} · {repair.claimId}
                        </p>
                        <p className="mt-1 text-sm text-navy/80">{repair.damageSummary}</p>
                      </div>
                      <StatusBadge status={repair.status} />
                    </div>
                    <p className="text-xs text-navy/65">
                      Compare price, labor, parts, repair time, approach, and the garage&apos;s certification, city, and services.
                    </p>
                    {apiMode && ((repair as RepairWithBackendMeta).questions ?? []).length > 0 ? (
                      <div className="space-y-2 rounded-lg border border-navy/10 bg-page/60 p-3 text-xs">
                        <p className="font-semibold text-navy">Tender Q&amp;A</p>
                        {((repair as RepairWithBackendMeta).questions ?? []).map((q) => (
                          <div key={q.id} className="space-y-1 border-t border-navy/10 pt-2 first:border-t-0 first:pt-0">
                            <p className="font-medium text-navy">Q: {q.question}</p>
                            {q.answer ? (
                              <p className="text-navy/75">A: {q.answer}</p>
                            ) : canTender ? (
                              <div className="flex flex-wrap items-end gap-2">
                                <TextInput
                                  label="Answer"
                                  value={questionDrafts[q.id] ?? ""}
                                  onChange={(event) =>
                                    setQuestionDrafts((prev) => ({ ...prev, [q.id]: event.target.value }))
                                  }
                                />
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={async () => {
                                    const ans = (questionDrafts[q.id] ?? "").trim();
                                    if (!ans) return;
                                    try {
                                      await answerCompanyTenderQuestion(repair.id, q.id, ans);
                                      setQuestionDrafts((prev) => ({ ...prev, [q.id]: "" }));
                                      await syncRepairsFromServer();
                                      showToast({ type: "success", title: "Answer sent", message: "Visible only to the asking garage." });
                                    } catch (caught) {
                                      showToast({ type: "error", title: "Answer failed", message: nestErrorMessage(caught) });
                                    }
                                  }}
                                >
                                  Send answer
                                </Button>
                              </div>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    ) : null}
                    {apiMode && canTender && !(repair as RepairWithBackendMeta).cancelledAt ? (
                      <div className="flex flex-wrap items-end gap-2">
                        <TextInput
                          label="Cancellation reason (optional cancel)"
                          value={cancelReasons[repair.id] ?? ""}
                          onChange={(event) =>
                            setCancelReasons((prev) => ({ ...prev, [repair.id]: event.target.value }))
                          }
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            const reason = (cancelReasons[repair.id] ?? "").trim();
                            if (!reason) {
                              showToast({ type: "error", title: "Reason required", message: "Enter a cancellation reason." });
                              return;
                            }
                            try {
                              await cancelCompanyRepair(repair.id, reason);
                              setCancelReasons((prev) => ({ ...prev, [repair.id]: "" }));
                              await syncRepairsFromServer();
                              showToast({ type: "success", title: "Tender cancelled", message: repair.id });
                            } catch (caught) {
                              showToast({ type: "error", title: "Cancel failed", message: nestErrorMessage(caught) });
                            }
                          }}
                        >
                          Cancel tender
                        </Button>
                      </div>
                    ) : null}
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[720px] text-left text-sm">
                        <thead className="text-xs text-navy/60">
                          <tr>
                            <th className="py-2 pr-3 font-semibold">Garage</th>
                            <th className="py-2 pr-3 font-semibold">Repair cost</th>
                            <th className="py-2 pr-3 font-semibold">Labor</th>
                            <th className="py-2 pr-3 font-semibold">Parts</th>
                            <th className="py-2 pr-3 font-semibold">Time</th>
                            <th className="py-2 pr-3 font-semibold">Approach</th>
                            <th className="py-2 font-semibold">Decision</th>
                          </tr>
                        </thead>
                        <tbody>
                          {compareGarageQuotes(quotesForRepair(workflow, repair.id)).map((quote) => {
                            const garage = workflow.garages.find((item) => item.id === quote.garageId);
                            const selectable = garage?.status === "Approved";
                            return (
                              <tr key={quote.id} className="border-t border-navy/10 align-top">
                                <td className="py-3 pr-3">
                                  <p className="font-semibold text-navy">{garage?.name ?? quote.garageId}</p>
                                  <p className="text-xs text-navy/65">
                                    {garage?.city || "City not recorded"}
                                    {garage?.serviceCategories ? ` · ${garage.serviceCategories}` : ""}
                                  </p>
                                  <p className="text-xs text-navy/65">
                                    {selectable ? "Approved certification" : "No longer approved"}
                                  </p>
                                </td>
                                <td className="py-3 pr-3 font-mono text-xs">{quote.repairCost}</td>
                                <td className="py-3 pr-3 font-mono text-xs">{quote.laborCost}</td>
                                <td className="py-3 pr-3 text-xs">{quote.spareParts}</td>
                                <td className="py-3 pr-3 text-xs">{quote.estimatedCompletionTime}</td>
                                <td className="py-3 pr-3 text-xs">{quote.repairApproach}</td>
                                <td className="py-3">
                                  {canTender && selectable ? (
                                    <ActionButton
                                      intent="approve"
                                      size="xs"
                                      onClick={() =>
                                        setPending({
                                          type: "award",
                                          repairId: repair.id,
                                          quoteId: quote.id,
                                        })
                                      }
                                    >
                                      Select and approve
                                    </ActionButton>
                                  ) : (
                                    <span className="text-xs text-navy/60">
                                      {selectable ? "Awaiting insurer approval" : "Unavailable"}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>
                ))}
              </div>
            )
          ) : null}

          {section === "awarded" ? (
            <DataTable
              data={pagedRepairs}
              columns={awardedColumns}
              keyExtractor={(repair) => repair.id}
              emptyTitle={EMPTY_COPY.awarded.title}
              emptyDescription={EMPTY_COPY.awarded.description}
            />
          ) : null}

          {section === "active" ? (
            pagedRepairs.length === 0 ? (
              <DataTable
                data={[]}
                columns={awardedColumns}
                keyExtractor={(repair) => repair.id}
                emptyTitle={EMPTY_COPY.active.title}
                emptyDescription={EMPTY_COPY.active.description}
              />
            ) : (
              <div className="space-y-4">
                {pagedRepairs.map((repair) => {
                  const draft = completionDraft[repair.id] ?? blankCompletion();
                  return (
                    <section
                      key={repair.id}
                      className="space-y-3 rounded-2xl border border-navy/10 bg-card p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-xs font-bold text-primary">{repair.id}</p>
                          <h2 className="text-base font-semibold text-navy">{repair.vehicle}</h2>
                          <p className="text-sm text-navy/70">
                            {garageName(repair.garageId)} · {repair.owner}
                          </p>
                        </div>
                        <StatusBadge status={repair.status} />
                      </div>
                      {repair.progressNotes ? (
                        <p className="whitespace-pre-wrap rounded-lg bg-page px-3 py-2 text-sm text-navy">
                          {repair.progressNotes}
                        </p>
                      ) : null}
                      {apiMode && ((repair as RepairWithBackendMeta).additionalRepairRequests ?? []).length > 0 ? (
                        <div className="space-y-2 rounded-lg border border-navy/10 bg-page/60 p-3 text-xs">
                          <p className="font-semibold text-navy">
                            Additional Repair Authorization Requests (Authorized total: ETB{" "}
                            {(repair as RepairWithBackendMeta).authorizedAmount || repair.estimateAmount || "—"})
                          </p>
                          {((repair as RepairWithBackendMeta).additionalRepairRequests ?? []).map((req) => (
                            <div
                              key={req.id}
                              className="space-y-2 border-t border-navy/10 pt-2 first:border-t-0 first:pt-0"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-medium text-navy">
                                  {req.description} — ETB {req.additionalCost}
                                </span>
                                <StatusBadge status={formatEnumLabel(req.status)} showDot />
                              </div>
                              {req.evidenceFileName ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={async () => {
                                    try {
                                      triggerBlobDownload(
                                        await downloadCompanyAdditionalRepairEvidence(req.id),
                                        req.evidenceFileName!
                                      );
                                    } catch (caught) {
                                      showToast({ type: "error", title: "Download failed", message: nestErrorMessage(caught) });
                                    }
                                  }}
                                >
                                  Download {req.evidenceFileName}
                                </Button>
                              ) : null}
                              {req.status === "PENDING" && canTender ? (
                                <div className="flex flex-wrap items-end gap-2">
                                  <TextInput
                                    label="Decision note"
                                    value={extraDecisionNotes[req.id] ?? ""}
                                    onChange={(event) =>
                                      setExtraDecisionNotes((prev) => ({
                                        ...prev,
                                        [req.id]: event.target.value,
                                      }))
                                    }
                                  />
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={async () => {
                                      const note = (extraDecisionNotes[req.id] ?? "").trim();
                                      if (!note) {
                                        showToast({ type: "error", title: "Note required", message: "Enter an authorization decision note." });
                                        return;
                                      }
                                      try {
                                        await decideCompanyAdditionalRepair(repair.id, req.id, "APPROVE", note);
                                        await syncRepairsFromServer();
                                        showToast({ type: "success", title: "Approved", message: `ETB ${req.additionalCost} added to authorized amount.` });
                                      } catch (caught) {
                                        showToast({ type: "error", title: "Approval failed", message: nestErrorMessage(caught) });
                                      }
                                    }}
                                  >
                                    Approve
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={async () => {
                                      const note = (extraDecisionNotes[req.id] ?? "").trim();
                                      if (!note) {
                                        showToast({ type: "error", title: "Note required", message: "Enter a rejection reason." });
                                        return;
                                      }
                                      try {
                                        await decideCompanyAdditionalRepair(repair.id, req.id, "REJECT", note);
                                        await syncRepairsFromServer();
                                        showToast({ type: "success", title: "Rejected", message: req.description });
                                      } catch (caught) {
                                        showToast({ type: "error", title: "Rejection failed", message: nestErrorMessage(caught) });
                                      }
                                    }}
                                  >
                                    Reject
                                  </Button>
                                </div>
                              ) : req.decisionNote ? (
                                <p className="text-navy/70">Note: {req.decisionNote}</p>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      ) : null}
                      {canQuote ? (
                        <div className="grid gap-3">
                          <TextArea
                            label="Progress update"
                            value={progressDraft[repair.id] ?? ""}
                            onChange={(event) =>
                              setProgressDraft((current) => ({
                                ...current,
                                [repair.id]: event.target.value,
                              }))
                            }
                          />
                          <div>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={async () => {
                                const result = await saveRepairProgress(
                                  repair.id,
                                  progressDraft[repair.id] ?? ""
                                );
                                if (!notify(result, "Progress saved", "The repair status stays in progress.")) return;
                                setProgressDraft((current) => ({ ...current, [repair.id]: "" }));
                              }}
                            >
                              Save progress
                            </Button>
                          </div>
                          <TextArea
                            label="Completion report"
                            required
                            value={draft.report}
                            onChange={(event) =>
                              setCompletionDraft((current) => ({
                                ...current,
                                [repair.id]: {
                                  ...(current[repair.id] ?? blankCompletion()),
                                  report: event.target.value,
                                },
                              }))
                            }
                          />
                          <TextInput
                            label="Final invoice"
                            required
                            value={draft.invoice}
                            onChange={(event) =>
                              setCompletionDraft((current) => ({
                                ...current,
                                [repair.id]: {
                                  ...(current[repair.id] ?? blankCompletion()),
                                  invoice: event.target.value,
                                },
                              }))
                            }
                          />
                          <TextArea
                            label="Supporting evidence"
                            required
                            value={draft.evidence}
                            onChange={(event) =>
                              setCompletionDraft((current) => ({
                                ...current,
                                [repair.id]: {
                                  ...(current[repair.id] ?? blankCompletion()),
                                  evidence: event.target.value,
                                },
                              }))
                            }
                          />
                          <div>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => {
                                if (!draft.report.trim() || !draft.invoice.trim() || !draft.evidence.trim()) {
                                  showToast({
                                    type: "error",
                                    title: "Completion is incomplete",
                                    message: "Add the completion report, final invoice, and supporting evidence.",
                                  });
                                  return;
                                }
                                setPending({ type: "complete", repairId: repair.id });
                              }}
                            >
                              Submit completion
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-navy/70">
                          The assigned garage records progress and submits completion.
                        </p>
                      )}
                    </section>
                  );
                })}
              </div>
            )
          ) : null}

          {section === "completed" ? (
            pagedRepairs.length === 0 ? (
              <DataTable
                data={[]}
                columns={awardedColumns}
                keyExtractor={(repair) => repair.id}
                emptyTitle={EMPTY_COPY.completed.title}
                emptyDescription={EMPTY_COPY.completed.description}
              />
            ) : (
              <div className="space-y-4">
                {pagedRepairs.map((repair) => (
                  <section
                    key={repair.id}
                    className="space-y-2 rounded-2xl border border-navy/10 bg-card p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs font-bold text-primary">{repair.id}</p>
                        <h2 className="text-base font-semibold text-navy">{repair.vehicle}</h2>
                        <p className="text-sm text-navy/70">
                          {garageName(repair.garageId)} · {repair.estimateAmount || "Awarded amount not recorded"}
                        </p>
                      </div>
                      <StatusBadge status={repair.status} />
                    </div>
                    <p className="text-sm text-navy">
                      <span className="font-semibold">Completion report. </span>
                      {repair.completionReport}
                    </p>
                    <p className="text-sm text-navy">
                      <span className="font-semibold">Final invoice. </span>
                      {repair.finalInvoice}
                    </p>
                    <p className="text-sm text-navy">
                      <span className="font-semibold">Supporting evidence. </span>
                      {repair.supportingEvidence}
                    </p>
                    {repair.progressNotes ? (
                      <p className="whitespace-pre-wrap text-xs text-navy/70">{repair.progressNotes}</p>
                    ) : null}
                  </section>
                ))}
              </div>
            )
          ) : null}

          {totalItems > 0 ? (
            <Pagination
              currentPage={page}
              totalItems={totalItems}
              pageSize={pageSize}
              onPageChange={setPage}
            />
          ) : null}
        </div>
        <ConfirmDialog
          open={pending !== null}
          title={confirmCopy.title}
          description={confirmCopy.description}
          confirmLabel={confirmCopy.confirmLabel}
          intent={pending?.type === "complete" ? "success" : "approve"}
          onConfirm={runPending}
          onCancel={() => setPending(null)}
        />
      </AppShell>
    </RoleGuard>
  );
}
