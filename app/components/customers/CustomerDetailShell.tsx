"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { CustomerAccountStatusActions } from "@/app/components/customers/CustomerAccountStatusActions";
import { CustomerTabs } from "@/app/components/customers/CustomerTabs";
import {
  AlertBanner,
  Button,
  EmptyState,
  PageHeader,
  PageLoader,
  StatusBadge,
  type StatusTone,
} from "@/app/components/ui";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { buildCustomerDetail } from "@/app/customers/customer-detail-core";
import { useTodayDateOnly } from "@/app/lib/use-today-date-only";
import type { CustomerVerificationStatus } from "@/app/lib/insurance-ops-types";

function verificationTone(status: CustomerVerificationStatus): StatusTone {
  if (status === "Verified") return "success";
  if (status === "Rejected") return "error";
  if (status === "Pending review" || status === "More info requested") {
    return "warning";
  }
  return "neutral";
}

function customerName(
  firstName: string,
  middleName: string | undefined,
  lastName: string
): string {
  return [firstName, middleName, lastName].filter(Boolean).join(" ");
}

export function CustomerDetailShell({
  customerId,
  children,
}: {
  customerId: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const { state, storageStatus, isHydrated, retryHydrate } = useInsuranceOps();
  const today = useTodayDateOnly();
  const detail = buildCustomerDetail(state, customerId, today);
  const customer = detail?.customer;
  const name = customer
    ? customerName(
        customer.firstName,
        customer.middleName,
        customer.lastName
      )
    : customerId;

  return (
    <RoleGuard requiredPermission="customer:view">
      <AppShell
        breadcrumbs={[
          { label: "Customers", href: "/customers" },
          { label: name },
        ]}
      >
        <div className="space-y-5">
          {storageStatus === "unsupported_newer_version" ? (
            <>
              <AlertBanner
                type="warning"
                title="Stored data is from a newer version"
                message="Customer data cannot be displayed or changed in this version of AcciSure. Update the application to use the stored records."
              />
              <Button variant="outline" onClick={retryHydrate}>
                Retry
              </Button>
            </>
          ) : !isHydrated ? (
            <PageLoader label="Loading customer profile..." />
          ) : !customer || !detail ? (
            <EmptyState
              title="404 — Customer not found"
              description={`No customer record exists for ${customerId}.`}
              action={
                <Button
                  variant="outline"
                  onClick={() => router.push("/customers")}
                >
                  Return to customers
                </Button>
              }
            />
          ) : (
            <>
              <PageHeader
                title={name}
                description={`Customer ID: ${customer.id}`}
                badge={
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      status={customer.verificationStatus}
                      tone={verificationTone(customer.verificationStatus)}
                    />
                    <StatusBadge
                      status={customer.accountStatus}
                      showDot
                    />
                    <StatusBadge
                      status={
                        detail.isInsured
                          ? "Currently insured"
                          : "Not currently insured"
                      }
                      tone={detail.isInsured ? "success" : "neutral"}
                      showIcon={false}
                    />
                  </div>
                }
                actions={
                  <CustomerAccountStatusActions
                    customerId={customer.id}
                    accountStatus={customer.accountStatus}
                  />
                }
              />
              <CustomerTabs customerId={customer.id} />
              {children}
            </>
          )}
        </div>
      </AppShell>
    </RoleGuard>
  );
}
