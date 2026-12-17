import { isOpenClaimStatus } from "@/app/lib/insurance-ops-core";
import type {
  Claim,
  ClaimDecision,
  ClaimStatus,
} from "@/app/lib/insurance-ops-types";

export interface ClaimTabItem {
  label: string;
  href: string;
  permission: string;
}

export function claimBaseHref(claimId: string): string {
  return `/claims/${claimId}`;
}

export function buildClaimTabItems(
  claimId: string,
  permissions: string[]
): ClaimTabItem[] {
  const base = claimBaseHref(claimId);
  const all: ClaimTabItem[] = [
    { label: "Overview", href: base, permission: "claim:view" },
    {
      label: "Evaluation",
      href: `${base}/evaluation`,
      permission: "claim:evaluate",
    },
    {
      label: "Assignment",
      href: `${base}/assignment`,
      permission: "claim:assign",
    },
    { label: "Review", href: `${base}/review`, permission: "claim:review" },
    { label: "Decision", href: `${base}/decision`, permission: "claim:approve" },
    { label: "Documents", href: `${base}/documents`, permission: "claim:view" },
    { label: "Appeal", href: `${base}/appeal`, permission: "claim:view" },
    { label: "History", href: `${base}/history`, permission: "claim:view" },
  ];
  return all.filter((tab) => permissions.includes(tab.permission));
}

export function isClaimTabActive(
  pathname: string,
  href: string,
  overviewHref: string
): boolean {
  if (href === overviewHref) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function sortClaimDecisions(
  decisions: ClaimDecision[]
): ClaimDecision[] {
  return [...decisions].sort(
    (a, b) =>
      b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id)
  );
}

export function latestClaimDecisions(
  decisions: ClaimDecision[],
  limit = 5
): ClaimDecision[] {
  return sortClaimDecisions(decisions).slice(0, limit);
}

export function canShowClaimWorkflowActions(status: ClaimStatus): boolean {
  return isOpenClaimStatus(status);
}

export function formatDecisionFromStatus(
  fromStatus: ClaimStatus | null
): string {
  return fromStatus ?? "None";
}

export function formatDecisionAction(action: string): string {
  if (action === "registered") return "Registered";
  return action.replaceAll("_", " ");
}

export function claimHeaderDescription(claim: Claim): string {
  return `${claim.damageType} · ${claim.accidentDate}`;
}
