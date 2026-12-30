"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { CompanyAssessorSection } from "@/app/components/assessors/CompanyAssessorSection";
import { ClaimDetailShell } from "@/app/components/claims/ClaimDetailShell";
import { EmptyState, StatusBadge } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import {
  formatDecisionAction,
  formatDecisionFromStatus,
  latestClaimDecisions,
} from "@/app/claims/claim-detail-core";
import { formatDisplayDate } from "@/app/lib/date-utils";
import { useScopedOpsState } from "@/app/lib/use-staff-insurer";
import { customerDisplayName } from "@/app/vehicles/vehicle-list-core";

function Field({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
        {label}
      </dt>
      <dd className="mt-1 wrap-anywhere text-sm text-midnight">
        {value || "Not provided"}
      </dd>
    </div>
  );
}

const linkClass =
  "font-semibold text-primary underline decoration-cyan/40 underline-offset-2 hover:text-navy";

export default function ClaimOverviewPage() {
  const { id } = useParams<{ id: string }>();
  const { accounts } = useAuth();
  const { state: rawState } = useInsuranceOps();
  const state = useScopedOpsState(rawState);
  const claim = state.claims.find((entry) => entry.id === id);
  const customer = state.customers.find(
    (entry) => entry.id === claim?.customerId
  );
  const vehicle = state.vehicles.find((entry) => entry.id === claim?.vehicleId);
  const policy = state.policies.find((entry) => entry.id === claim?.policyId);
  const accident = state.accidents.find(
    (entry) => entry.id === claim?.accidentId
  );
  const decisions = claim ? latestClaimDecisions(claim.decisions) : [];

  return (
    <ClaimDetailShell claimId={id}>
      {claim ? (
        <div className="space-y-5">
          <section className={`${panel} p-5`}>
            <h2 className="text-lg font-semibold text-midnight">Related records</h2>
            <dl className="mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
                  Accident
                </dt>
                <dd className="mt-1 text-sm">
                  {accident ? (
                    <Link href={`/accidents/${accident.id}`} className={linkClass}>
                      {accident.referenceNumber}
                    </Link>
                  ) : (
                    <span className="font-mono text-xs">{claim.accidentId}</span>
                  )}
                  {accident ? (
                    <p className="mt-1">
                      <StatusBadge status={accident.status} showDot />
                    </p>
                  ) : null}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
                  Customer
                </dt>
                <dd className="mt-1 text-sm">
                  {customer ? (
                    <Link href={`/customers/${customer.id}`} className={linkClass}>
                      {customerDisplayName(customer)}
                    </Link>
                  ) : (
                    <span className="font-mono text-xs">{claim.customerId}</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
                  Vehicle
                </dt>
                <dd className="mt-1 text-sm">
                  {vehicle ? (
                    <Link href={`/vehicles/${vehicle.id}`} className={linkClass}>
                      {vehicle.registrationNumber}
                    </Link>
                  ) : (
                    <span className="font-mono text-sm">
                      {claim.coverageSnapshot.policyNumber
                        ? "Fleet vehicle not found"
                        : "Not provided"}
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
                  Policy
                </dt>
                <dd className="mt-1 text-sm">
                  {policy ? (
                    <Link href={`/policies/${policy.id}`} className={linkClass}>
                      {policy.policyNumber}
                    </Link>
                  ) : (
                    <span className="font-mono text-sm">
                      {claim.coverageSnapshot.policyNumber || claim.policyId}
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </section>

          <section className={`${panel} p-5`}>
            <h2 className="text-lg font-semibold text-midnight">Claim</h2>
            <dl className="mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Reference" value={claim.referenceNumber} />
              <Field label="Status" value={claim.status} />
              <Field
                label="Registration date"
                value={formatDisplayDate(claim.submittedAt)}
              />
              <Field label="Damage type" value={claim.damageType} />
              <Field
                label="Requested compensation"
                value={
                  claim.requestedCompensation !== undefined
                    ? `${claim.currency ?? ""} ${claim.requestedCompensation}`.trim()
                    : undefined
                }
              />
              <Field label="Description" value={claim.description} />
            </dl>
          </section>

          <section className={`${panel} p-5`}>
            <h2 className="text-lg font-semibold text-midnight">
              Coverage snapshot
            </h2>
            <p className="text-sm text-navy/70">
              Historical coverage copied at registration. Later policy edits do
              not change this evidence.
            </p>
            <dl className="mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
              <Field
                label="Policy number"
                value={claim.coverageSnapshot.policyNumber}
              />
              <Field label="Product" value={claim.coverageSnapshot.productType} />
              <Field
                label="Term"
                value={`${formatDisplayDate(claim.coverageSnapshot.startDate)} – ${formatDisplayDate(claim.coverageSnapshot.endDate)}`}
              />
              <Field
                label="Sum insured"
                value={String(claim.coverageSnapshot.sumInsured)}
              />
              <Field
                label="Deductible"
                value={String(claim.coverageSnapshot.deductible)}
              />
              <Field
                label="Insurer"
                value={claim.coverageSnapshot.insurerName}
              />
              <Field
                label="Coverage details"
                value={claim.coverageSnapshot.coverageDetails}
              />
            </dl>
          </section>

          <section className={`${panel} p-5`}>
            <h2 className="text-lg font-semibold text-midnight">Documents</h2>
            <p className="mt-2 text-sm text-navy/70">
              {claim.attachments.length} attachment
              {claim.attachments.length === 1 ? "" : "s"}
            </p>
            <Link href={`/claims/${claim.id}/documents`} className={`${linkClass} mt-2 inline-block`}>
              View documents
            </Link>
          </section>

          <section className={`${panel} p-5`}>
            <h2 className="text-lg font-semibold text-midnight">Decisions</h2>
            {decisions.length === 0 ? (
              <EmptyState
                title="No decisions recorded"
                description="Registration and later decisions will appear here."
              />
            ) : (
              <ol className="mt-3 divide-y divide-border">
                {decisions.map((decision) => {
                  const actor = accounts.find(
                    (account) => account.id === decision.actorAccountId
                  );
                  return (
                    <li key={decision.id} className="py-3">
                      <p className="font-semibold text-midnight">
                        {formatDecisionAction(decision.action)}
                      </p>
                      <p className="text-sm text-navy/70">
                        {formatDecisionFromStatus(decision.fromStatus)} →{" "}
                        {decision.toStatus}
                      </p>
                      <p className="text-sm text-navy/70">
                        {actor
                          ? `${actor.firstName} ${actor.lastName}`.trim()
                          : decision.actorAccountId}
                      </p>
                      <time className="text-xs text-navy/60">
                        {decision.createdAt}
                      </time>
                    </li>
                  );
                })}
              </ol>
            )}
            <Link href={`/claims/${claim.id}/history`} className={`${linkClass} mt-3 inline-block`}>
              View history
            </Link>
          </section>

          <CompanyAssessorSection
            claimId={claim.id}
            accidentId={claim.accidentId}
          />

          <section className={`${panel} p-5`}>
            <h2 className="text-lg font-semibold text-midnight">Record</h2>
            <dl className="mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Created by" value={claim.createdBy} />
              <Field label="Created at" value={claim.createdAt} />
              <Field label="Updated by" value={claim.updatedBy} />
              <Field label="Updated at" value={claim.updatedAt} />
            </dl>
          </section>
        </div>
      ) : null}
    </ClaimDetailShell>
  );
}
