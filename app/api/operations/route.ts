import { NextRequest } from "next/server";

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

export interface OperationsSectionPayload {
  section: string;
  title: string;
  description: string;
  breadcrumb: string;
  requiredPermission: string;
  columns: {
    idLabel: string;
    primaryLabel: string;
    actorLabel: string;
    dateLabel: string;
    metricLabel: string;
  };
  records: OperationRecord[];
}

const SECTION_SCHEMAS: Record<string, OperationsSectionPayload> = {
  customers: {
    section: "customers",
    title: "Customer Operations",
    description:
      "Authorized policyholder directory, contact verification status, and active coverage tier records.",
    breadcrumb: "Customer Operations",
    requiredPermission: "customer:view",
    columns: {
      idLabel: "Customer ID",
      primaryLabel: "Policyholder & Vehicle",
      actorLabel: "Contact",
      dateLabel: "Registered",
      metricLabel: "Active Policies",
    },
    records: [],
  },
  policies: {
    section: "policies",
    title: "Insurance Operations & Policies",
    description:
      "Active motor insurance policies, coverage tiers, and renewal schedules.",
    breadcrumb: "Insurance Operations",
    requiredPermission: "policy:view",
    columns: {
      idLabel: "Policy #",
      primaryLabel: "Coverage & Vehicle",
      actorLabel: "Policyholder",
      dateLabel: "Renewal Date",
      metricLabel: "Coverage Limit",
    },
    records: [],
  },
  accidents: {
    section: "accidents",
    title: "Accident Operations",
    description:
      "Logged roadside incident reports, scene evidence packets, and initial dispatch records. Customer-linked accident placeholders are also available under Customer → Accidents.",
    breadcrumb: "Accident Operations",
    requiredPermission: "accident:view",
    columns: {
      idLabel: "Incident ID",
      primaryLabel: "Incident & Location",
      actorLabel: "Reported By",
      dateLabel: "Incident Date",
      metricLabel: "Evidence Files",
    },
    records: [],
  },
  assessments: {
    section: "assessments",
    title: "Damage Assessment Workspace",
    description:
      "Assigned vehicle damage assessments, preliminary AI evaluation scores, and pending surveyor reviews. The Surveyor submits the assessment; an authorized insurance officer decides the claim.",
    breadcrumb: "Damage Assessments",
    requiredPermission: "assessment:view",
    columns: {
      idLabel: "Assessment ID",
      primaryLabel: "Claim & Vehicle",
      actorLabel: "Assigned Surveyor",
      dateLabel: "Assigned Date",
      metricLabel: "AI Match Score",
    },
    records: [],
  },
  investigations: {
    section: "investigations",
    title: "Claims Fraud Investigation Workspace",
    description:
      "Review flagged insurance claims, investigate suspicious activities, analyze risk indicators, document findings, and submit investigation reports. AI risk indicators support investigation and do not declare fraud. Final claim decisions stay with authorized insurance officers.",
    breadcrumb: "Fraud Investigations",
    requiredPermission: "investigation:view",
    columns: {
      idLabel: "Case ID",
      primaryLabel: "Flagged Claim & Risk Indicator",
      actorLabel: "Assigned Investigator",
      dateLabel: "Flagged Date",
      metricLabel: "Status",
    },
    records: [],
  },
  garages: {
    section: "garages",
    title: "Certified Garage Network",
    description:
      "Partner collision workshops, ADAS calibration certifications, and active bay capacity.",
    breadcrumb: "Garage Network",
    requiredPermission: "garage:view",
    columns: {
      idLabel: "Garage ID",
      primaryLabel: "Partner Workshop",
      actorLabel: "Garage Manager",
      dateLabel: "Last Audit",
      metricLabel: "Active Bays",
    },
    records: [],
  },
  finance: {
    section: "finance",
    title: "Finance & Settlement Payments",
    description:
      "Prepare and process approved claim settlements. Payment Administrators cannot change an approved settlement amount. Failed payments can be retried safely without creating duplicates.",
    breadcrumb: "Settlements & Payments",
    requiredPermission: "payment:view",
    columns: {
      idLabel: "Settlement ID",
      primaryLabel: "Claim & Customer",
      actorLabel: "Payment Method",
      dateLabel: "Payment Date",
      metricLabel: "Approved Amount",
    },
    records: [],
  },
  communication: {
    section: "communication",
    title: "Communication & Notifications",
    description:
      "Authorized operational alerts, SLA reminders, and stakeholder message delivery logs.",
    breadcrumb: "Communication",
    requiredPermission: "notification:view",
    columns: {
      idLabel: "Notice ID",
      primaryLabel: "Notification Subject",
      actorLabel: "Channel",
      dateLabel: "Sent Date",
      metricLabel: "Delivery",
    },
    records: [],
  },
  reports: {
    section: "reports",
    title: "Operational Reporting",
    description:
      "Authorized claims turnaround, assessment accuracy, fraud screening, and payout settlement reports.",
    breadcrumb: "Reporting",
    requiredPermission: "report:view",
    columns: {
      idLabel: "Report ID",
      primaryLabel: "Report Name",
      actorLabel: "Scope",
      dateLabel: "Generated",
      metricLabel: "Summary",
    },
    records: [],
  },
  "premium-rules": {
    section: "premium-rules",
    title: "Underwriting & Premium Rules",
    description:
      "Define motor premium rules for coverage types, base rates, deductibles, and risk loading. Underwriters submit rules for approval; authorized managers activate them. Historical policies keep the premium calculation recorded at issue.",
    breadcrumb: "Premium Rules",
    requiredPermission: "premium-rule:view",
    columns: {
      idLabel: "Rule Name",
      primaryLabel: "Coverage & Vehicle Category",
      actorLabel: "Base Rate / Deductible",
      dateLabel: "Effective Date",
      metricLabel: "Status Detail",
    },
    records: [],
  },
  settlements: {
    section: "settlements",
    title: "Settlement Approvals (Checker)",
    description:
      "Maker-checker review queue for approving or returning proposed claim settlements prior to payout.",
    breadcrumb: "Settlement Approvals",
    requiredPermission: "settlement:view",
    columns: {
      idLabel: "Settlement ID",
      primaryLabel: "Claim & Policyholder",
      actorLabel: "Prepared By",
      dateLabel: "Submitted Date",
      metricLabel: "Approved Amount",
    },
    records: [],
  },
  recovery: {
    section: "recovery",
    title: "Subrogation & Recovery Cases",
    description:
      "Third-party recovery demands, counterparty insurer references, and subrogation collections.",
    breadcrumb: "Subrogation & Recovery",
    requiredPermission: "recovery:view",
    columns: {
      idLabel: "Recovery ID",
      primaryLabel: "Claim & Counterparty",
      actorLabel: "Recovery Officer",
      dateLabel: "Opened Date",
      metricLabel: "Recovery Target",
    },
    records: [],
  },
  audit: {
    section: "audit",
    title: "System Audit Trail",
    description:
      "Read-only compliance log of policy, claim, settlement, role, and permission changes.",
    breadcrumb: "Audit Logs",
    requiredPermission: "audit:view",
    columns: {
      idLabel: "Audit ID",
      primaryLabel: "Event & Entity",
      actorLabel: "Actor",
      dateLabel: "Timestamp",
      metricLabel: "Module",
    },
    records: [],
  },
  analytics: {
    section: "analytics",
    title: "Management Analytics",
    description:
      "Executive loss-ratio trends, claims cycle times, salvage recovery, and insurer KPIs.",
    breadcrumb: "Management Analytics",
    requiredPermission: "analytics:view",
    columns: {
      idLabel: "Metric ID",
      primaryLabel: "KPI & Segment",
      actorLabel: "Owner",
      dateLabel: "Period",
      metricLabel: "Value",
    },
    records: [],
  },
};

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as {
    section?: string;
    permissions?: string[];
  };

  const section = body.section ?? "";
  const schema = SECTION_SCHEMAS[section];

  if (!schema) {
    return Response.json({ error: "Section not found." }, { status: 404 });
  }

  const permSet = new Set(body.permissions ?? []);
  if (!permSet.has(schema.requiredPermission)) {
    return Response.json(
      { error: "Access denied for this operational module." },
      { status: 403 }
    );
  }

  const externalBackend = (process.env.BACKEND_API_URL ?? "").replace(/\/$/, "");
  if (externalBackend) {
    try {
      const upstream = await fetch(`${externalBackend}/api/operations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
      });
      const contentType = upstream.headers.get("Content-Type") ?? "";
      if (upstream.ok && contentType.includes("application/json")) {
        const text = await upstream.text();
        return new Response(text, {
          status: upstream.status,
          headers: { "Content-Type": contentType },
        });
      }
    } catch {
      // Nest has no POST /api/operations; this Next BFF owns the module schema.
    }
  }

  return Response.json(schema);
}
