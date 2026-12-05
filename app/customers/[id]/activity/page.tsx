"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { Activity } from "lucide-react";
import { CustomerDetailShell } from "@/app/components/customers/CustomerDetailShell";
import {
  EmptyState,
  PageLoader,
  StatusBadge,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { listCustomerActivity } from "@/app/customers/customer-detail-core";

function CustomerActivityContent() {
  const { id: customerId } = useParams<{ id: string }>();
  const { state } = useInsuranceOps();
  const activityEvents = listCustomerActivity(
    state.activityEvents,
    customerId
  );

  return (
    <CustomerDetailShell customerId={customerId}>
      <section aria-labelledby="activity-heading" className="space-y-4">
        <div>
          <h2
            id="activity-heading"
            className="text-lg font-semibold text-slate-900"
          >
            Activity
          </h2>
          <p className="text-sm text-slate-600">
            Append-only history for the customer and their related records.
          </p>
        </div>

        {activityEvents.length === 0 ? (
          <EmptyState
            icon={<Activity className="h-6 w-6" />}
            title="No customer activity"
            description="Customer, vehicle, policy, premium, and payment events will appear here."
          />
        ) : (
          <ol className={`${panel} divide-y divide-slate-200`}>
            {activityEvents.map((event) => (
              <li key={event.id} className="flex gap-4 p-4">
                <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                  <Activity className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-900">
                      {event.summary}
                    </p>
                    <StatusBadge
                      status={event.entityType}
                      tone="neutral"
                      showIcon={false}
                      className="capitalize"
                    />
                    <StatusBadge
                      status={event.action.replaceAll("-", " ")}
                      tone="info"
                      showIcon={false}
                      className="capitalize"
                    />
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    {event.actorName}
                  </p>
                  <time
                    dateTime={event.createdAt}
                    className="mt-1 block text-xs text-slate-600"
                  >
                    {new Date(event.createdAt).toLocaleString("en-US", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "UTC",
                    })}
                  </time>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </CustomerDetailShell>
  );
}

export default function CustomerActivityPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading customer activity..." />}>
      <CustomerActivityContent />
    </Suspense>
  );
}
