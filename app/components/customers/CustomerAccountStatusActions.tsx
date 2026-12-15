"use client";

import { useState } from "react";
import {
  AlertBanner,
  Button,
  ConfirmDialog,
} from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import type { CustomerAccountStatus } from "@/app/lib/insurance-ops-types";

const ACCOUNT_STATUSES: CustomerAccountStatus[] = [
  "Active",
  "Inactive",
  "Suspended",
];

const STATUS_CONFIRM: Record<
  CustomerAccountStatus,
  {
    title: string;
    description: string;
    confirmLabel: string;
    intent: "success" | "warning" | "danger";
  }
> = {
  Active: {
    title: "Set account to Active?",
    description:
      "The customer account will become Active. Operational workflows that require an active account can proceed.",
    confirmLabel: "Confirm Active",
    intent: "success",
  },
  Inactive: {
    title: "Set account to Inactive?",
    description:
      "The customer account will become Inactive. Prefer this over deletion when the customer should no longer be treated as operational.",
    confirmLabel: "Confirm Inactive",
    intent: "warning",
  },
  Suspended: {
    title: "Suspend this customer account?",
    description:
      "The customer account will become Suspended. Use this for compliance holds or temporary blocks while keeping the record.",
    confirmLabel: "Suspend account",
    intent: "danger",
  },
};

export function CustomerAccountStatusActions({
  customerId,
  accountStatus,
}: {
  customerId: string;
  accountStatus: CustomerAccountStatus;
}) {
  const { currentUser, effectivePermissions, hasPermission } = useAuth();
  const { setCustomerAccountStatus } = useInsuranceOps();
  const [pendingStatus, setPendingStatus] =
    useState<CustomerAccountStatus | null>(null);
  const [error, setError] = useState("");

  const canManageStatus = hasPermission("customer:manage-status");
  if (!canManageStatus) return null;

  const actor = currentUser
    ? {
        accountId: currentUser.id,
        name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
        permissions: effectivePermissions,
      }
    : null;

  const alternatives = ACCOUNT_STATUSES.filter(
    (status) => status !== accountStatus
  );
  const confirmation = pendingStatus ? STATUS_CONFIRM[pendingStatus] : null;

  async function confirmStatusChange() {
    if (!pendingStatus || !actor) {
      setError("No authenticated user.");
      setPendingStatus(null);
      return;
    }
    const status = pendingStatus;
    setPendingStatus(null);
    const result = await setCustomerAccountStatus(actor, customerId, status);
    setError(result.ok ? "" : (result.error ?? "Unable to update account status."));
  }

  return (
    <div className="flex flex-col items-stretch gap-2 sm:items-end">
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label="Change customer account status"
      >
        {alternatives.map((status) => (
          <Button
            key={status}
            variant={
              status === "Suspended"
                ? "danger"
                : status === "Inactive"
                  ? "outline"
                  : "secondary"
            }
            size="sm"
            onClick={() => {
              setError("");
              setPendingStatus(status);
            }}
          >
            Set {status}
          </Button>
        ))}
      </div>

      {error && <AlertBanner type="error" message={error} />}

      <ConfirmDialog
        open={Boolean(confirmation)}
        title={confirmation?.title ?? ""}
        description={confirmation?.description ?? ""}
        confirmLabel={confirmation?.confirmLabel}
        intent={confirmation?.intent}
        onConfirm={confirmStatusChange}
        onCancel={() => setPendingStatus(null)}
      />
    </div>
  );
}
