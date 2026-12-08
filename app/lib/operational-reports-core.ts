import type { InsuranceOpsState } from "@/app/lib/insurance-ops-types";
import {
  outstandingRecovery,
  type StaffWorkflowState,
} from "@/app/lib/staff-workflow-core";
import type { DashboardNotification } from "@/app/lib/dashboard-types";

export type ReportKind = "accidents" | "claims" | "financial" | "repairs";

export interface OperationRecord {
  id: string;
  primary: string;
  secondary: string;
  ownerOrActor: string;
  date: string;
  metric: string;
  status: string;
  href?: string;
}

export interface ReportRow {
  id: string;
  name: string;
  status: string;
  date: string;
  metric: string;
}

export interface ReportFilters {
  from?: string;
  to?: string;
  status?: string;
}

function inRange(date: string, filters: ReportFilters): boolean {
  const day = date.slice(0, 10);
  if (filters.from && day < filters.from) return false;
  if (filters.to && day > filters.to) return false;
  return true;
}

export function buildReportRows(
  kind: ReportKind,
  ops: InsuranceOpsState,
  workflow: StaffWorkflowState,
  filters: ReportFilters
): ReportRow[] {
  const status = filters.status?.trim();
  if (kind === "accidents") {
    return ops.accidents
      .filter((accident) => inRange(accident.accidentDate, filters))
      .filter((accident) => !status || accident.status === status)
      .map((accident) => ({
        id: accident.referenceNumber,
        name: `${accident.accidentType} · ${accident.city}`,
        status: accident.status,
        date: accident.accidentDate,
        metric: `${accident.involvedVehicles.length} vehicle(s)`,
      }));
  }
  if (kind === "claims") {
    return ops.claims
      .filter((claim) => inRange(claim.submittedAt, filters))
      .filter((claim) => !status || claim.status === status)
      .map((claim) => ({
        id: claim.referenceNumber,
        name: claim.description,
        status: claim.status,
        date: claim.submittedAt.slice(0, 10),
        metric: claim.requestedCompensation
          ? `${claim.requestedCompensation} ${claim.currency ?? ""}`.trim()
          : "—",
      }));
  }
  if (kind === "financial") {
    return [
      ...ops.premiums
        .filter((premium) => inRange(premium.dueDate, filters))
        .map((premium) => ({
          id: premium.invoiceNumber,
          name: `Premium · ${premium.periodLabel}`,
          status: premium.status,
          date: premium.dueDate,
          metric: `${premium.amount} ${premium.currency}`,
        })),
      ...workflow.settlements
        .filter((settlement) => inRange(settlement.createdAt, filters))
        .map((settlement) => ({
          id: settlement.id,
          name: `Settlement · ${settlement.kind}`,
          status: settlement.status,
          date: settlement.createdAt.slice(0, 10),
          metric: settlement.amount,
        })),
    ].filter((row) => !status || row.status === status);
  }
  return workflow.repairs
    .filter((repair) => inRange(repair.createdAt, filters))
    .filter((repair) => !status || repair.status === status)
    .map((repair) => ({
      id: repair.id,
      name: `${repair.vehicle} · ${repair.owner}`,
      status: repair.status,
      date: repair.createdAt.slice(0, 10),
      metric: repair.estimateAmount || "No estimate",
    }));
}

export function reportToCsv(rows: ReportRow[]): string {
  const header = "ID,Name,Status,Date,Metric";
  const body = rows.map((row) =>
    [row.id, row.name, row.status, row.date, row.metric]
      .map((value) => `"${value.replaceAll('"', '""')}"`)
      .join(",")
  );
  return [header, ...body].join("\n");
}

export function reportToPrintableHtml(title: string, rows: ReportRow[]): string {
  const tableRows = rows
    .map(
      (row) =>
        `<tr><td>${row.id}</td><td>${row.name}</td><td>${row.status}</td><td>${row.date}</td><td>${row.metric}</td></tr>`
    )
    .join("");
  return `<!doctype html><html><head><title>${title}</title></head><body><h1>${title}</h1><table border="1" cellpadding="6"><thead><tr><th>ID</th><th>Name</th><th>Status</th><th>Date</th><th>Metric</th></tr></thead><tbody>${tableRows}</tbody></table></body></html>`;
}

export interface AccidentHotspot {
  key: string;
  city: string;
  region: string;
  count: number;
  latitude?: number;
  longitude?: number;
}

export function accidentHotspots(ops: InsuranceOpsState): AccidentHotspot[] {
  const groups = new Map<string, AccidentHotspot>();
  for (const accident of ops.accidents) {
    const key = `${accident.region}|${accident.city}`;
    const current = groups.get(key) ?? {
      key,
      city: accident.city || "Unknown",
      region: accident.region || "Unknown",
      count: 0,
      latitude: accident.latitude,
      longitude: accident.longitude,
    };
    current.count += 1;
    if (current.latitude == null && accident.latitude != null) {
      current.latitude = accident.latitude;
      current.longitude = accident.longitude;
    }
    groups.set(key, current);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count);
}

export function buildLiveOperationRecords(
  section: string,
  ops: InsuranceOpsState,
  workflow: StaffWorkflowState,
  notifications: DashboardNotification[]
): OperationRecord[] {
  if (section === "customers") {
    return ops.customers.map((customer) => ({
      id: customer.id,
      primary: `${customer.firstName} ${customer.lastName}`,
      secondary: customer.phone,
      ownerOrActor: customer.email,
      date: customer.createdAt.slice(0, 10),
      metric: String(
        ops.policies.filter((policy) => policy.customerId === customer.id).length
      ),
      status: customer.verificationStatus,
    }));
  }
  if (section === "policies") {
    return ops.policies.map((policy) => ({
      id: policy.policyNumber,
      primary: policy.productType,
      secondary: policy.coverageDetails,
      ownerOrActor: policy.customerId,
      date: policy.endDate,
      metric: String(policy.sumInsured),
      status: policy.status,
    }));
  }
  if (section === "accidents") {
    return ops.accidents.map((accident) => ({
      id: accident.referenceNumber,
      primary: accident.location,
      secondary: accident.accidentType,
      ownerOrActor: accident.reportingCustomerId,
      date: accident.accidentDate,
      metric: String(accident.attachments.length),
      status: accident.status,
      href: `/accidents/${accident.id}`,
    }));
  }
  if (section === "assessments") {
    const fromClaims = ops.claims
      .filter(
        (claim) =>
          claim.status === "Assessment Pending" ||
          claim.status === "Assigned"
      )
      .map((claim) => ({
        id: claim.referenceNumber,
        primary: claim.description,
        secondary: "Claim awaiting assessment",
        ownerOrActor: claim.assignedOfficerAccountId ?? "Unassigned",
        date: claim.updatedAt.slice(0, 10),
        metric: claim.status,
        status: claim.status,
        href: `/claims/${claim.id}`,
      }));
    const fromAi = workflow.aiAssessments.map((assessment) => ({
      id: assessment.id,
      primary: assessment.suggestedParts || "AI suggestion",
      secondary: `${assessment.damageTypes} · ${assessment.severity}`,
      ownerOrActor: assessment.assessorDecision,
      date: assessment.createdAt.slice(0, 10),
      metric: assessment.confidence || "—",
      status: assessment.assessorDecision,
      href: `/operations/assessments/${assessment.id}`,
    }));
    return [...fromAi, ...fromClaims];
  }
  if (section === "investigations") {
    const flagged = ops.claims
      .filter((claim) => claim.status === "Investigation Pending")
      .map((claim) => ({
        id: claim.referenceNumber,
        primary: claim.description,
        secondary: "Investigation pending — not confirmed fraud",
        ownerOrActor: claim.assignedOfficerAccountId ?? "Unassigned",
        date: claim.updatedAt.slice(0, 10),
        metric: claim.status,
        status: claim.status,
        href: `/claims/${claim.id}`,
      }));
    const cases = workflow.fraudCases.map((entry) => ({
      id: entry.id,
      primary: entry.reasons,
      secondary: "Flagged for review. A flag is not a fraud finding.",
      ownerOrActor: entry.createdBy,
      date: entry.createdAt.slice(0, 10),
      metric: entry.outcome,
      status: entry.outcome,
      href: `/operations/investigations/${entry.id}`,
    }));
    return [...cases, ...flagged];
  }
  if (section === "garages") {
    return workflow.garages.map((garage) => ({
      id: garage.id,
      primary: garage.name,
      secondary: `${garage.city}, ${garage.region}`,
      ownerOrActor: garage.phone,
      date: garage.createdAt.slice(0, 10),
      metric: garage.serviceCategories || "—",
      status: garage.status,
      href: `/operations/garages/${garage.id}`,
    }));
  }
  if (section === "finance") {
    return workflow.settlements.map((settlement) => ({
      id: settlement.id,
      primary: `${settlement.kind} · ${settlement.claimId}`,
      secondary: settlement.breakdown,
      ownerOrActor: settlement.preparedBy,
      date: settlement.createdAt.slice(0, 10),
      metric: settlement.amount,
      status: settlement.status,
      href: `/operations/settlements/${settlement.id}`,
    }));
  }
  if (section === "settlements") {
    return workflow.settlements.map((settlement) => ({
      id: settlement.id,
      primary: settlement.claimId,
      secondary: settlement.kind,
      ownerOrActor: settlement.preparedBy,
      date: settlement.createdAt.slice(0, 10),
      metric: settlement.amount,
      status: settlement.status,
      href: `/operations/settlements/${settlement.id}`,
    }));
  }
  if (section === "recovery") {
    return workflow.recoveries.map((record) => ({
      id: record.id,
      primary: record.thirdParty,
      secondary: `Claim ${record.claimId}`,
      ownerOrActor: record.createdBy,
      date: record.createdAt.slice(0, 10),
      metric: String(outstandingRecovery(record)),
      status: record.status,
      href: `/operations/recovery/${record.id}`,
    }));
  }
  if (section === "premium-rules") {
    return workflow.premiumRules.map((rule) => ({
      id: rule.id,
      primary: rule.name,
      secondary: `${rule.productType} · v${rule.version}`,
      ownerOrActor: rule.createdBy,
      date: rule.effectiveDate,
      metric: `${rule.baseRate} / ${rule.deductible}`,
      status: rule.status,
    }));
  }
  if (section === "audit") {
    return [...ops.activityEvents]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((event) => ({
        id: event.id,
        primary: event.summary,
        secondary: `${event.entityType} · ${event.entityId}`,
        ownerOrActor: event.actorName,
        date: event.createdAt.slice(0, 10),
        metric: event.action,
        status: "Immutable",
      }));
  }
  if (section === "communication") {
    return notifications.map((item) => ({
      id: item.id,
      primary: item.title,
      secondary: item.message,
      ownerOrActor: item.relatedModule,
      date: item.createdAt.slice(0, 10),
      metric: item.read ? "Read" : "Unread",
      status: item.read ? "Read" : "Unread",
      href: item.href,
    }));
  }
  if (section === "reports" || section === "analytics") {
    return [
      {
        id: "RPT-ACC",
        primary: "Accident report",
        secondary: `${ops.accidents.length} records`,
        ownerOrActor: "Operations",
        date: "",
        metric: String(ops.accidents.length),
        status: "Live",
      },
      {
        id: "RPT-CLM",
        primary: "Claim report",
        secondary: `${ops.claims.length} records`,
        ownerOrActor: "Claims",
        date: "",
        metric: String(ops.claims.length),
        status: "Live",
      },
      {
        id: "RPT-FIN",
        primary: "Financial report",
        secondary: `${ops.premiums.length} premiums`,
        ownerOrActor: "Finance",
        date: "",
        metric: String(ops.paymentTransactions.length),
        status: "Live",
      },
      {
        id: "RPT-RPR",
        primary: "Repair report",
        secondary: `${workflow.repairs.length} jobs`,
        ownerOrActor: "Garage",
        date: "",
        metric: String(
          workflow.repairs.filter((job) => job.status === "Completed").length
        ),
        status: "Live",
      },
    ];
  }
  return [];
}
