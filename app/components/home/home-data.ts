import {
  CarFront,
  ClipboardCheck,
  FileCheck2,
  FileSearch,
  LayoutDashboard,
  ScanSearch,
  ShieldAlert,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { ClaimStatus } from "@/app/lib/insurance-ops-types";
import type { AiAssessorDecision } from "@/app/lib/staff-workflow-core";

/** Areas a company sees after sign-in (real navigation labels). */
export const PLATFORM_MODULES: ReadonlyArray<{
  id: string;
  label: string;
  group: string;
  href: string;
  icon: LucideIcon;
  summary: string;
}> = [
  {
    id: "dashboard",
    label: "Dashboard",
    group: "Home",
    href: "/dashboard",
    icon: LayoutDashboard,
    summary: "See what needs attention across your company today.",
  },
  {
    id: "policyholders",
    label: "Policyholders",
    group: "Customers",
    href: "/customers",
    icon: Users,
    summary: "Keep your customers' details in one place.",
  },
  {
    id: "vehicles",
    label: "Vehicles",
    group: "Customers",
    href: "/vehicles",
    icon: CarFront,
    summary: "Track the vehicles covered by your policies.",
  },
  {
    id: "policies",
    label: "Active Policies",
    group: "Insurance",
    href: "/policies",
    icon: FileCheck2,
    summary: "Create and manage policies for your customers.",
  },
  {
    id: "claims",
    label: "Claims",
    group: "Claims",
    href: "/claims/list",
    icon: ClipboardCheck,
    summary: "Receive claims, review them, and decide next steps.",
  },
  {
    id: "assessments",
    label: "Damage Assessments",
    group: "Claims",
    href: "/operations/assessments",
    icon: ScanSearch,
    summary: "Review damage suggestions and confirm what looks right.",
  },
  {
    id: "investigations",
    label: "Fraud Investigations",
    group: "Claims",
    href: "/operations/investigations",
    icon: ShieldAlert,
    summary: "Look into claims that need a closer check.",
  },
  {
    id: "garages",
    label: "Certified Garages",
    group: "Repairs",
    href: "/operations/garages",
    icon: Wrench,
    summary: "Work with repair shops your company trusts.",
  },
  {
    id: "repairs",
    label: "Repair Queue & Quotes",
    group: "Repairs",
    href: "/repairs",
    icon: FileSearch,
    summary: "Compare repair quotes and follow work until it is done.",
  },
];

/** Primary claim path using real claim statuses. */
export const CLAIM_WORKFLOW_STATUSES: ReadonlyArray<{
  status: ClaimStatus;
  description: string;
  actorRole: string;
  workspaceModule: string;
  moduleHref: string;
  nextHint: string;
}> = [
  {
    status: "Submitted",
    description: "The claim has been filed and is waiting for your team.",
    actorRole: "Claims team",
    workspaceModule: "Claims",
    moduleHref: "/claims/list",
    nextHint: "Open the claim and begin review.",
  },
  {
    status: "Under Review",
    description: "Your team is checking cover, evidence, and what happened.",
    actorRole: "Claims officer",
    workspaceModule: "Claims",
    moduleHref: "/claims/list",
    nextHint: "Ask for a damage review if one is needed.",
  },
  {
    status: "Assessment Pending",
    description: "A damage review is needed before the claim can move on.",
    actorRole: "Surveyor",
    workspaceModule: "Damage Assessments",
    moduleHref: "/operations/assessments",
    nextHint: "Complete the damage review decision.",
  },
  {
    status: "Approved",
    description: "The claim has been approved and can move to settlement.",
    actorRole: "Claims officer",
    workspaceModule: "Claims",
    moduleHref: "/claims/list",
    nextHint: "Prepare the settlement payment.",
  },
  {
    status: "Settlement Pending",
    description: "Payment or repair settlement is being prepared.",
    actorRole: "Payments team",
    workspaceModule: "Finance",
    moduleHref: "/operations/finance",
    nextHint: "Finish the payout or repair settlement.",
  },
  {
    status: "Settled",
    description: "Settlement is complete. The claim can be closed when ready.",
    actorRole: "Payments team",
    workspaceModule: "Claims",
    moduleHref: "/claims/list",
    nextHint: "Close the claim when everything is finished.",
  },
];

/** Extra statuses your team may use during review. */
export const CLAIM_BRANCH_STATUSES: ReadonlyArray<{
  status: ClaimStatus;
  when: string;
  workspaceModule: string;
  moduleHref: string;
  returnsTo: ClaimStatus;
}> = [
  {
    status: "Additional Information Required",
    when: "More documents or photos are needed.",
    workspaceModule: "Claims",
    moduleHref: "/claims/list",
    returnsTo: "Under Review",
  },
  {
    status: "Investigation Pending",
    when: "The claim needs a fraud check before a decision.",
    workspaceModule: "Fraud Investigations",
    moduleHref: "/operations/investigations",
    returnsTo: "Under Review",
  },
  {
    status: "Assigned",
    when: "The claim is assigned to a specific officer.",
    workspaceModule: "Claims",
    moduleHref: "/claims/list",
    returnsTo: "Under Review",
  },
];

/** Damage assessment fields people see during review. */
export const AI_ASSESSMENT_FIELDS = [
  { key: "damageTypes", label: "Damage types", value: "Front bumper, headlamp" },
  { key: "severity", label: "Severity", value: "Moderate" },
  { key: "confidence", label: "Confidence", value: "High" },
  { key: "suggestedParts", label: "Suggested parts", value: "Bumper cover, headlamp" },
  {
    key: "explanation",
    label: "Explanation",
    value: "Impact is concentrated on the front-left corner.",
  },
  {
    key: "assessorNotes",
    label: "Assessor notes",
    value: "Confirm paint and sensor fit before quoting.",
  },
] as const;

export const ASSESSOR_DECISIONS: ReadonlyArray<{
  value: AiAssessorDecision;
  description: string;
}> = [
  {
    value: "Pending",
    description: "The surveyor has not decided yet.",
  },
  {
    value: "Accepted",
    description: "The surveyor accepts the suggestion as shown.",
  },
  {
    value: "Edited",
    description: "The surveyor adjusts the suggestion before it is used.",
  },
  {
    value: "Rejected",
    description: "The suggestion is not suitable and needs another look.",
  },
];

/** Steps a surveyor follows on a damage assessment. */
export const DAMAGE_REVIEW_STEPS: ReadonlyArray<{
  id: string;
  title: string;
  description: string;
  fieldFocus: string;
  revealFieldsThrough: number;
  decision?: AiAssessorDecision;
}> = [
  {
    id: "open",
    title: "Open the assessment",
    description:
      "When a claim needs a damage review, the surveyor opens Damage Assessments.",
    fieldFocus: "Damage Assessments",
    revealFieldsThrough: -1,
  },
  {
    id: "fields",
    title: "Review the details",
    description:
      "Check damage types, severity, confidence, suggested parts, and the explanation.",
    fieldFocus: "Damage types · Severity · Confidence · Suggested parts · Explanation",
    revealFieldsThrough: 4,
  },
  {
    id: "pending",
    title: "Decision waiting",
    description: "The decision stays Pending until the surveyor chooses one.",
    fieldFocus: "Decision: Pending",
    revealFieldsThrough: 5,
    decision: "Pending",
  },
  {
    id: "decide",
    title: "Record the decision",
    description:
      "Choose Accepted, Edited, or Rejected. Notes can be added if needed.",
    fieldFocus: "Accepted · Edited · Rejected",
    revealFieldsThrough: 5,
  },
];
