"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import {
  AlertBanner,
  Button,
  PageHeader,
  PageLoader,
  StatusBadge,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { loadBackendTokens } from "@/app/lib/backend-session";
import { isCustomerApiSession, nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  fetchCustomerPortalDashboard,
  type PortalDashboardPayload,
} from "@/app/lib/portal-api";

export default function CustomerPortalPage() {
  const router = useRouter();
  const { logout } = useAuth();
  const [data, setData] = useState<PortalDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasSession, setHasSession] = useState(false);

  useEffect(() => {
    const active = isCustomerApiSession() && loadBackendTokens()?.portal === "CUSTOMER";
    setHasSession(active);
    if (!active) {
      setLoading(false);
      return;
    }
    fetchCustomerPortalDashboard()
      .then((payload) => setData(payload))
      .catch((caught) => setError(nestErrorMessage(caught)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <AuthPageShell maxWidth="lg">
        <PageLoader label="Loading your policyholder portal..." />
      </AuthPageShell>
    );
  }

  if (!hasSession) {
    return (
      <AuthPageShell maxWidth="md">
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Vehicle Owner Portal
          </p>
          <h1 className="font-display text-2xl text-navy">
            View your policies, vehicles, claims, and settlements
          </h1>
          <p className="text-sm text-navy/70">
            Sign in with your verified Vehicle Owner account or register using the email on file with your insurance company.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="primary" onClick={() => router.push("/portal/login")}>
              Customer Sign In
            </Button>
            <Button type="button" variant="outline" onClick={() => router.push("/portal/register")}>
              Create Customer Account
            </Button>
          </div>
        </div>
      </AuthPageShell>
    );
  }

  return (
    <div className="min-h-screen bg-page px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <PageHeader
          title="Vehicle Owner Portal"
          description={
            data
              ? `${data.profile.email} · ${data.profile.phone ?? "No phone"}`
              : "Your linked insurance records"
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/portal/report-accident"
                className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-card hover:opacity-90"
              >
                Report accident
              </Link>
              <Link
                href="/portal/profile"
                className="rounded-md border border-border px-3 py-1.5 text-xs font-semibold text-navy hover:bg-card"
              >
                Profile
              </Link>
              <Link
                href="/portal/verify"
                className="rounded-md border border-border px-3 py-1.5 text-xs font-semibold text-navy hover:bg-card"
              >
                Verification Status
              </Link>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  logout();
                  router.push("/portal/login");
                }}
              >
                Sign out
              </Button>
            </div>
          }
        />

        {error ? <AlertBanner type="error" message={error} /> : null}

        {data && data.customers.length === 0 ? (
          <AlertBanner
            type="info"
            title="No linked policies yet"
            message="Your account is active. When an insurance company registers your customer profile with this email, your vehicles, policies, claims, and settlements appear here automatically."
          />
        ) : null}

        {data?.customers.map((customer) => (
          <section key={customer.id} className={`${panel} space-y-4 p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/55">
                  {customer.insurerName}
                </p>
                <h2 className="text-lg font-semibold text-navy">
                  {[customer.firstName, customer.middleName, customer.lastName]
                    .filter(Boolean)
                    .join(" ")}
                </h2>
              </div>
              <div className="flex gap-2">
                <StatusBadge status={customer.verificationStatus} />
                <StatusBadge status={customer.accountStatus} />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/60">
                  Vehicles ({customer.vehicles.length})
                </h3>
                {customer.vehicles.length === 0 ? (
                  <p className="text-xs text-navy/55">No vehicles registered.</p>
                ) : (
                  customer.vehicles.map((vehicle) => (
                    <div key={vehicle.id} className="rounded-lg border border-border p-3 text-xs">
                      <p className="font-semibold text-navy">{vehicle.registrationNumber}</p>
                      <p className="text-navy/70">
                        {vehicle.year} {vehicle.make} {vehicle.model}
                      </p>
                      <StatusBadge status={vehicle.status} />
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/60">
                  Policies ({customer.policies.length})
                </h3>
                {customer.policies.length === 0 ? (
                  <p className="text-xs text-navy/55">No policies registered.</p>
                ) : (
                  customer.policies.map((policy) => (
                    <div key={policy.id} className="rounded-lg border border-border p-3 text-xs">
                      <p className="font-mono font-semibold text-primary">
                        {policy.policyNumber}
                      </p>
                      <p className="text-navy/70">
                        {policy.productType} · {policy.startDate} to {policy.endDate}
                      </p>
                      <StatusBadge status={policy.status} />
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/60">
                  Accidents ({customer.accidents?.length ?? 0})
                </h3>
                {(customer.accidents?.length ?? 0) === 0 ? (
                  <p className="text-xs text-navy/55">No accident reports yet.</p>
                ) : (
                  customer.accidents.map((accident) => (
                    <Link
                      key={accident.id}
                      href={`/portal/accidents/${accident.id}`}
                      className="block rounded-lg border border-border p-3 text-xs hover:border-primary/40"
                    >
                      <p className="font-mono font-semibold text-primary">
                        {accident.referenceNumber}
                      </p>
                      <p className="text-navy/70">
                        {accident.accidentDate} · {accident.location}
                      </p>
                      <StatusBadge status={accident.status} />
                    </Link>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/60">
                  Claims ({customer.claims.length})
                </h3>
                {customer.claims.length === 0 ? (
                  <p className="text-xs text-navy/55">No claims submitted.</p>
                ) : (
                  customer.claims.map((claim) => (
                    <Link
                      key={claim.id}
                      href={`/portal/claims/${claim.id}`}
                      className="block rounded-lg border border-border p-3 text-xs hover:border-primary/40"
                    >
                      <p className="font-mono font-semibold text-primary">
                        {claim.referenceNumber}
                      </p>
                      <p className="text-navy/70">
                        {claim.submittedAt} · {claim.description}
                      </p>
                      <StatusBadge status={claim.status} />
                    </Link>
                  ))
                )}
              </div>
            </div>
          </section>
        ))}

        {data && data.settlements.length > 0 ? (
          <section className={`${panel} space-y-3 p-5`}>
            <h2 className="text-base font-semibold text-navy">Settlements</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.settlements.map((settlement) => (
                <div key={settlement.id} className="rounded-lg border border-border p-3 text-xs">
                  <p className="font-mono font-semibold text-primary">
                    {settlement.claimReference}
                  </p>
                  <p className="font-semibold text-navy">
                    {settlement.amount} {settlement.currency}
                  </p>
                  <p className="text-navy/65">Payee: {settlement.payeeName}</p>
                  <StatusBadge status={settlement.status} />
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
