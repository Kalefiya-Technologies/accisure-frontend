"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Activity } from "lucide-react";
import { ClaimDetailShell } from "@/app/components/claims/ClaimDetailShell";
import { EmptyState, StatusBadge } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { fetchClaimHistory } from "@/app/lib/claims-api";
import type { ActivityEvent } from "@/app/lib/insurance-ops-types";
import {
  formatDecisionAction,
  formatDecisionFromStatus,
  sortClaimDecisions,
} from "@/app/claims/claim-detail-core";

export default function ClaimHistoryPage() {
  const { id } = useParams<{ id: string }>();
  const { accounts } = useAuth();
  const { state, apiMode } = useInsuranceOps();
  const claim = state.claims.find((entry) => entry.id === id);
  const decisions = claim ? sortClaimDecisions(claim.decisions) : [];
  const [serverHistory, setServerHistory] = useState<ActivityEvent[] | null>(null);
  useEffect(() => {
    if (!apiMode) return;
    void fetchClaimHistory(id).then(setServerHistory).catch(() => setServerHistory([]));
  }, [apiMode, id, claim?.updatedAt]);
  const activityEvents = apiMode
    ? (serverHistory ?? [])
    : state.activityEvents
        .filter((event) => event.entityType === "claim" && event.entityId === id)
        .slice()
        .sort(
          (a, b) =>
            b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id)
        );

  function actorLabel(accountId: string, fallbackName?: string) {
    const account = accounts.find((entry) => entry.id === accountId);
    if (account) return `${account.firstName} ${account.lastName}`.trim();
    return fallbackName || accountId;
  }

  return (
    <ClaimDetailShell claimId={id}>
      <div className="space-y-6">
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-midnight">Decisions</h2>
          {decisions.length === 0 ? (
            <EmptyState
              icon={<Activity className="h-6 w-6" />}
              title="No decisions"
              description="Registration and later decisions will appear here."
            />
          ) : (
            <ol className={`${panel} divide-y divide-border`}>
              {decisions.map((decision) => (
                <li key={decision.id} className="space-y-1 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-midnight">
                      {formatDecisionAction(decision.action)}
                    </p>
                    <StatusBadge
                      status={`${formatDecisionFromStatus(decision.fromStatus)} → ${decision.toStatus}`}
                      tone="neutral"
                      showIcon={false}
                    />
                  </div>
                  {decision.note ? (
                    <p className="text-sm text-navy/70">{decision.note}</p>
                  ) : null}
                  <p className="text-sm text-navy/70">
                    {actorLabel(decision.actorAccountId, decision.actorName)}
                  </p>
                  <time className="block text-xs text-navy/60">
                    {decision.createdAt}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-midnight">Activity</h2>
          {activityEvents.length === 0 ? (
            <EmptyState
              title="No claim activity"
              description="Claim events will appear here."
            />
          ) : (
            <ol className={`${panel} divide-y divide-border`}>
              {activityEvents.map((event) => (
                <li key={event.id} className="space-y-1 p-4">
                  <p className="font-semibold text-midnight">{event.summary}</p>
                  <p className="text-sm text-navy/70">
                    {actorLabel(event.actorAccountId, event.actorName)}
                  </p>
                  <time className="block text-xs text-navy/60">
                    {event.createdAt}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </ClaimDetailShell>
  );
}
