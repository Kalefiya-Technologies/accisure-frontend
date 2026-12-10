"use client";

import { Suspense } from "react";
import { useParams, useRouter } from "next/navigation";
import { ShieldPlus } from "lucide-react";
import { CustomerDetailShell } from "@/app/components/customers/CustomerDetailShell";
import {
  ActionButton,
  Button,
  DataTable,
  DataTableColumn,
  EmptyState,
  PageLoader,
  StatusBadge,
} from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { formatDisplayDate } from "@/app/lib/date-utils";
import { useScopedOpsState } from "@/app/lib/use-staff-insurer";
import {
  coverageBadgeLabel,
  customerNewPolicyHref,
  customerPolicyEditHref,
  formatMoney,
  listCustomerPolicies,
  policyDetailHref,
  type PolicyListRow,
} from "@/app/policies/policy-list-core";

export function CustomerPoliciesContent() {
  const { id: customerId } = useParams<{ id: string }>();
  const router = useRouter();
  const { hasPermission } = useAuth();
  const { state: rawState } = useInsuranceOps();
  const state = useScopedOpsState(rawState);

  const canView = hasPermission("policy:view");
  const canCreate = hasPermission("policy:create");
  const canEdit = hasPermission("policy:edit");

  const rows = listCustomerPolicies(state, customerId);

  const columns: DataTableColumn<PolicyListRow>[] = [
    {
      key: "policyNumber",
      header: "Policy number",
      render: ({ policy }) => (
        <span className="font-mono text-xs font-semibold text-blue-700">
          {policy.policyNumber}
        </span>
      ),
    },
    {
      key: "vehicle",
      header: "Vehicle",
      render: ({ registrationNumber }) => (
        <span className="font-semibold text-slate-900">{registrationNumber}</span>
      ),
    },
    {
      key: "productType",
      header: "Product",
      render: ({ policy }) => (
        <span className="text-sm">{policy.productType}</span>
      ),
    },
    {
      key: "term",
      header: "Term",
      render: ({ policy }) => (
        <span className="text-sm">
          {formatDisplayDate(policy.startDate)} –{" "}
          {formatDisplayDate(policy.endDate)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: ({ displayStatus }) => (
        <StatusBadge status={displayStatus} showDot />
      ),
    },
    {
      key: "coverage",
      header: "Coverage",
      render: ({ isEffective }) => (
        <StatusBadge
          status={coverageBadgeLabel(isEffective)}
          tone={isEffective ? "success" : "neutral"}
          showIcon={false}
        />
      ),
    },
    {
      key: "sumInsured",
      header: "Sum insured",
      align: "right",
      render: ({ policy }) => (
        <span className="font-mono text-sm">
          {formatMoney(policy.sumInsured)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: ({ policy, displayStatus }) => (
        <div
          className="flex items-center justify-end gap-1"
          onClick={(event) => event.stopPropagation()}
        >
          {canView && (
            <ActionButton
              intent="view"
              size="xs"
              onClick={() => router.push(policyDetailHref(policy.id))}
            />
          )}
          {canEdit &&
            (displayStatus === "Draft" || displayStatus === "Pending") && (
              <ActionButton
                intent="edit"
                size="xs"
                onClick={() =>
                  router.push(customerPolicyEditHref(customerId, policy.id))
                }
              />
            )}
        </div>
      ),
    },
  ];

  return (
    <CustomerDetailShell customerId={customerId}>
      <section aria-labelledby="policies-heading" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              id="policies-heading"
              className="text-lg font-semibold text-slate-900"
            >
              Policies
            </h2>
            <p className="text-sm text-slate-600">
              Issue draft policies for this customer&apos;s active vehicles.
              Premiums are created only when a policy is activated.
            </p>
          </div>
          {canCreate && (
            <Button
              variant="primary"
              leftIcon={<ShieldPlus className="h-4 w-4" />}
              onClick={() => router.push(customerNewPolicyHref(customerId))}
            >
              Create Policy
            </Button>
          )}
        </div>

        {!canView ? (
          <EmptyState
            title="Policy access required"
            description="You need policy view permission to review policies for this customer."
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<ShieldPlus className="h-6 w-6" />}
            title="No policies yet"
            description="Create a draft policy for an active ownership vehicle. Creating a policy does not create premiums."
            action={
              canCreate ? (
                <Button
                  variant="primary"
                  leftIcon={<ShieldPlus className="h-4 w-4" />}
                  onClick={() =>
                    router.push(customerNewPolicyHref(customerId))
                  }
                >
                  Create Policy
                </Button>
              ) : undefined
            }
          />
        ) : (
          <DataTable
            data={rows}
            columns={columns}
            keyExtractor={({ policy }) => policy.id}
            onRowClick={
              canView
                ? ({ policy }) => router.push(policyDetailHref(policy.id))
                : undefined
            }
            emptyTitle="No policies yet"
            emptyDescription="Create a draft policy for an active ownership vehicle."
          />
        )}
      </section>
    </CustomerDetailShell>
  );
}

export default function CustomerPoliciesPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading customer policies..." />}>
      <CustomerPoliciesContent />
    </Suspense>
  );
}
