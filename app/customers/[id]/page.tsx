"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Activity,
  CarFront,
  FileText,
  Pencil,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { CustomerDetailShell } from "@/app/components/customers/CustomerDetailShell";
import { CustomerPortalLink } from "@/app/components/customers/CustomerPortalLink";
import {
  Button,
  EmptyState,
  PageLoader,
  StatusBadge,
} from "@/app/components/ui";
import { focusRing, panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import {
  buildCustomerDetail,
  listCustomerActivity,
} from "@/app/customers/customer-detail-core";
import { formatDisplayDate } from "@/app/lib/date-utils";
import { useScopedOpsState } from "@/app/lib/use-staff-insurer";
import { useTodayDateOnly } from "@/app/lib/use-today-date-only";

const COUNT_ITEMS = [
  { key: "vehicles", label: "Vehicles", route: "vehicles", icon: CarFront },
  { key: "policies", label: "Policies", route: "policies", icon: ShieldCheck },
  {
    key: "accidents",
    label: "Accidents",
    route: "accidents",
    icon: TriangleAlert,
  },
  { key: "claims", label: "Claims", route: "claims", icon: FileText },
  { key: "documents", label: "Documents", route: "documents", icon: FileText },
] as const;

function DetailField({
  label,
  value,
}: {
  label: string;
  value: string | undefined;
}) {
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

function CustomerOverviewContent() {
  const { id: customerId } = useParams<{ id: string }>();
  const router = useRouter();
  const { hasPermission } = useAuth();
  const { state: rawState } = useInsuranceOps();
  const state = useScopedOpsState(rawState);
  const today = useTodayDateOnly();
  const detail = buildCustomerDetail(state, customerId, today);

  if (!detail) {
    return (
      <CustomerDetailShell customerId={customerId}>
        {null}
      </CustomerDetailShell>
    );
  }

  const { customer, counts } = detail;
  const recentActivity = listCustomerActivity(
    state.activityEvents,
    customerId
  ).slice(0, 5);

  return (
    <CustomerDetailShell customerId={customerId}>
      <section aria-labelledby="overview-heading" className="space-y-3">
        <div>
          <h2
            id="overview-heading"
            className="text-lg font-semibold text-midnight"
          >
            Overview
          </h2>
          <p className="text-sm text-navy/70">
            Related records and the customer&apos;s latest activity.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {COUNT_ITEMS.map(({ key, label, route, icon: Icon }) => (
            <Link
              key={key}
              href={`/customers/${customerId}/${route}`}
              className={`${panel} ${focusRing} p-4 transition-colors hover:bg-mist`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-navy/70">
                  {label}
                </span>
                <Icon className="h-4 w-4 text-navy/50" aria-hidden="true" />
              </div>
              <p className="mt-3 font-mono text-2xl font-semibold text-midnight">
                {counts[key]}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="personal-information-heading"
        className={`${panel} p-5`}
      >
        <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2
              id="personal-information-heading"
              className="text-lg font-semibold text-midnight"
            >
              Personal Information
            </h2>
            <p className="text-sm text-navy/70">
              Read-only customer profile and identification details.
            </p>
          </div>
          {hasPermission("customer:edit") && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Pencil className="h-4 w-4" />}
              onClick={() => router.push(`/customers/${customerId}/edit`)}
            >
              Edit customer
            </Button>
          )}
        </div>

        <dl className="grid gap-x-6 gap-y-5 pt-5 sm:grid-cols-2 lg:grid-cols-3">
          <DetailField label="First name" value={customer.firstName} />
          <DetailField label="Middle name" value={customer.middleName} />
          <DetailField label="Last name" value={customer.lastName} />
          <DetailField
            label="Date of birth"
            value={
              customer.dateOfBirth
                ? formatDisplayDate(customer.dateOfBirth)
                : undefined
            }
          />
          <DetailField label="Gender" value={customer.gender} />
          <DetailField label="Email" value={customer.email} />
          <DetailField label="Phone" value={customer.phone} />
          <DetailField
            label="Alternative phone"
            value={customer.alternativePhone}
          />
          <DetailField label="Address" value={customer.address} />
          <DetailField label="Region" value={customer.region} />
          <DetailField label="City" value={customer.city} />
          <DetailField
            label="Identification type"
            value={customer.identificationType}
          />
          <DetailField
            label="Identification number"
            value={customer.identificationNumber}
          />
        </dl>
        <CustomerPortalLink customer={customer} />
      </section>

      <section aria-labelledby="recent-activity-heading" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="recent-activity-heading"
              className="text-lg font-semibold text-midnight"
            >
              Recent Activity
            </h2>
            <p className="text-sm text-navy/70">
              Latest customer and related-record events.
            </p>
          </div>
          {recentActivity.length > 0 && (
            <Link
              href={`/customers/${customerId}/activity`}
              className={`text-sm font-semibold text-primary underline-offset-4 hover:underline ${focusRing}`}
            >
              View all activity
            </Link>
          )}
        </div>

        {recentActivity.length === 0 ? (
          <EmptyState
            icon={<Activity className="h-6 w-6" />}
            title="No customer activity yet"
            description="Customer and related-record events will appear here."
          />
        ) : (
          <ul className={`${panel} divide-y divide-border`}>
            {recentActivity.map((event) => (
              <li key={event.id} className="flex gap-3 p-4">
                <Activity
                  className="mt-0.5 h-4 w-4 shrink-0 text-navy/50"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-midnight">
                      {event.summary}
                    </p>
                    <StatusBadge
                      status={event.action.replaceAll("-", " ")}
                      tone="neutral"
                      showIcon={false}
                    />
                  </div>
                  <p className="mt-1 text-xs text-navy/65">
                    {event.actorName} ·{" "}
                    <time dateTime={event.createdAt}>
                      {new Date(event.createdAt).toLocaleString("en-US", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "UTC",
                      })}
                    </time>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </CustomerDetailShell>
  );
}

export default function CustomerOverviewPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading customer profile..." />}>
      <CustomerOverviewContent />
    </Suspense>
  );
}
