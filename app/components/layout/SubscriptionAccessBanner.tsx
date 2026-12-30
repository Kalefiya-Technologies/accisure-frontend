"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertBanner } from "@/app/components/ui";
import {
  nestCompanyBilling,
  subscriptionStatusLabel,
  type NestSubscription,
} from "@/app/lib/billing-api";
import { isCompanyApiSession } from "@/app/lib/nest-fetch";

export function SubscriptionAccessBanner() {
  const [subscription, setSubscription] = useState<NestSubscription | null>(null);

  useEffect(() => {
    if (!isCompanyApiSession()) return;
    let cancelled = false;
    void nestCompanyBilling()
      .then((payload) => {
        if (!cancelled) setSubscription(payload.subscription);
      })
      .catch(() => {
        if (!cancelled) setSubscription(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!subscription) return null;
  const paymentRequired = subscription.status === "PAYMENT_PENDING";
  const restricted =
    subscription.status === "SUSPENDED" ||
    subscription.status === "EXPIRED" ||
    paymentRequired;
  const warning =
    subscription.displayStatus === "EXPIRING_SOON" ||
    subscription.displayStatus === "GRACE_PERIOD" ||
    subscription.displayStatus === "PAST_DUE" ||
    (subscription.displayStatus === "TRIAL" &&
      subscription.daysRemaining != null &&
      subscription.daysRemaining <= 7);
  if (!restricted && !warning) return null;

  return (
    <div className="mb-4">
      <AlertBanner
        type={restricted ? "error" : "warning"}
        title={
          paymentRequired
            ? "Payment required to activate this subscription"
            : restricted
              ? "Subscription access is restricted"
              : `Subscription ${subscriptionStatusLabel(subscription.displayStatus ?? subscription.status)}`
        }
        message={
          paymentRequired
            ? "An invoice is ready in Subscription & Usage. Pay it there. Access starts after Super Admin verifies payment."
            : restricted
              ? "Existing customers, policies, claims, and documents are kept. Operational writes are blocked until Super Admin verifies payment. Billing and support remain available."
              : subscription.daysRemaining != null
                ? `${subscription.daysRemaining} day(s) remaining. Renew or pay from Subscription & Usage.`
                : "Review invoices and payment status from Subscription & Usage."
        }
      />
      <p className="mt-2 text-sm">
        <Link href="/admin/billing" className="font-semibold text-primary">
          Open Subscription & Usage
        </Link>
      </p>
    </div>
  );
}
