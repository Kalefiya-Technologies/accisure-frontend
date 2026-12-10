"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Pencil, ShieldCheck } from "lucide-react";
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
import { focusRing } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { buildCustomerDetail } from "@/app/customers/customer-detail-core";
import { customerVerificationHref } from "@/app/customers/customer-list-core";
import { useScopedOpsState } from "@/app/lib/use-staff-insurer";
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

function CustomerRecordOverflow({
  customerId,
  linkedAccountId,
}: {
  customerId: string;
  linkedAccountId?: string;
}) {
  const router = useRouter();
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <Button
        variant="outline"
        size="sm"
        aria-expanded={open}
        aria-controls={menuId}
        aria-haspopup="menu"
        leftIcon={<MoreHorizontal className="h-4 w-4" />}
        onClick={() => setOpen((value) => !value)}
      >
        More
      </Button>
      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 z-20 mt-1 min-w-52 rounded-lg border border-border bg-card p-1 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            className={`flex w-full rounded-md px-3 py-2 text-left text-sm text-midnight hover:bg-mist ${focusRing}`}
            onClick={() => {
              setOpen(false);
              router.push(`/customers/${customerId}#portal-account-heading`);
            }}
          >
            {linkedAccountId ? "Manage portal link" : "Link portal account"}
          </button>
          {linkedAccountId ? (
            <p className="border-t border-border px-3 py-2 text-xs text-navy/65">
              Linked:{" "}
              <span className="font-mono text-navy">{linkedAccountId}</span>
            </p>
          ) : (
            <p className="border-t border-border px-3 py-2 text-xs text-navy/65">
              Portal link and unlink controls remain on the overview section.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function CustomerDetailShell({
  customerId,
  children,
}: {
  customerId: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const { state: rawState, storageStatus, isHydrated, retryHydrate } = useInsuranceOps();
  const state = useScopedOpsState(rawState);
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

  const canEdit = hasPermission("customer:edit");
  const canVerify = hasPermission("customer:verify");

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
                badge={
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-primary">
                      {customer.id}
                    </span>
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
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {canEdit && (
                      <Button
                        variant="primary"
                        size="sm"
                        leftIcon={<Pencil className="h-4 w-4" />}
                        onClick={() =>
                          router.push(`/customers/${customer.id}/edit`)
                        }
                      >
                        Edit
                      </Button>
                    )}
                    {canVerify && (
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={<ShieldCheck className="h-4 w-4" />}
                        onClick={() =>
                          router.push(customerVerificationHref(customer.id))
                        }
                      >
                        Verify
                      </Button>
                    )}
                    <CustomerAccountStatusActions
                      customerId={customer.id}
                      accountStatus={customer.accountStatus}
                    />
                    <CustomerRecordOverflow
                      customerId={customer.id}
                      linkedAccountId={customer.linkedAccountId}
                    />
                  </div>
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
