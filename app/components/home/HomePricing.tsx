"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { nestListPublicPlans, type PublicBillingPlan } from "@/app/lib/public-api";
import { Reveal } from "./Reveal";

function cap(label: string, value: number | null | undefined): string {
  if (value == null) return `${label}: unlimited`;
  return `${label}: ${value.toLocaleString("en-ET")}`;
}

function formatEtb(amount: number): string {
  return `${amount.toLocaleString("en-US")} ETB`;
}

function hasPublishedPrice(plan: PublicBillingPlan): boolean {
  return plan.code !== "custom" && (plan.monthlyPriceEtb > 0 || plan.yearlyPriceEtb > 0);
}

function trialOffer(plan: PublicBillingPlan): string {
  if (plan.trialEligible !== false && (plan.trialDays ?? 0) > 0) {
    return `${plan.trialDays}-day free trial`;
  }
  return "No public trial";
}

export function HomePricing({
  initialPlans = [],
}: {
  initialPlans?: PublicBillingPlan[];
}) {
  const [plans, setPlans] = useState<PublicBillingPlan[]>(initialPlans);

  useEffect(() => {
    if (initialPlans.length > 0) return;
    let cancelled = false;
    void nestListPublicPlans()
      .then((rows) => {
        if (!cancelled) setPlans(rows);
      })
      .catch(() => {
        if (!cancelled) setPlans([]);
      });
    return () => {
      cancelled = true;
    };
  }, [initialPlans]);

  return (
    <section id="pricing" aria-labelledby="home-pricing-heading" className="bg-mist/40">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <Reveal>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
            Subscriptions
          </p>
          <h2
            id="home-pricing-heading"
            className="mt-2 font-display text-3xl tracking-tight text-navy sm:text-4xl"
          >
            Plans for Ethiopian insurers
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-navy/65 sm:text-base">
            Published catalog prices and trial terms for Ethiopian insurers.
            Compare modules, limits, and support.
          </p>
        </Reveal>

        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => {
            const priced = hasPublishedPrice(plan);
            return (
              <article
                key={plan.id}
                className="flex flex-col rounded-2xl border border-navy/10 bg-card p-6 shadow-sm"
              >
                <h3 className="text-lg font-semibold text-navy">{plan.name}</h3>
                <p className="mt-2 min-h-12 text-sm text-navy/65">{plan.description}</p>
                {priced ? (
                  <>
                    <p className="mt-4 text-2xl font-semibold text-navy">
                      {formatEtb(plan.monthlyPriceEtb)} / month
                    </p>
                    <p className="text-sm text-navy/55">
                      {formatEtb(plan.yearlyPriceEtb)} / year
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-4 text-2xl font-semibold text-navy">Negotiated</p>
                    <p className="text-sm text-navy/55">Contact sales for a proposal</p>
                  </>
                )}
                <p className="mt-2 text-sm font-medium text-accent">{trialOffer(plan)}</p>
                <ul className="mt-4 space-y-1 text-sm text-navy/70">
                  <li>{cap("Employees", plan.maxUsers)}</li>
                  <li>{cap("Branches", plan.maxBranches)}</li>
                  <li>{cap("Customers", plan.maxCustomers)}</li>
                  <li>{cap("Claims / month", plan.maxClaimsPerMonth)}</li>
                  {plan.maxStorageMb != null ? (
                    <li>Storage: {plan.maxStorageMb} MB</li>
                  ) : (
                    <li>Storage: as contracted</li>
                  )}
                  {plan.supportLevel ? <li>Support: {plan.supportLevel}</li> : null}
                </ul>
                <ul className="mt-4 flex-1 space-y-1 text-sm text-navy/80">
                  {plan.features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
                <div className="mt-5 flex flex-col gap-2">
                  {plan.code === "custom" ? (
                    <Link
                      href="/insurer-apply?plan=custom"
                      className="inline-flex justify-center rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-card"
                    >
                      Request custom proposal
                    </Link>
                  ) : (
                    <Link
                      href={`/insurer-apply?plan=${encodeURIComponent(plan.code)}`}
                      className="inline-flex justify-center rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-card"
                    >
                      {plan.trialEligible !== false && (plan.trialDays ?? 0) > 0
                        ? `Start ${plan.name} trial`
                        : `Apply for ${plan.name}`}
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <a
            href="#plan-compare"
            className="inline-flex rounded-lg border border-navy/15 px-4 py-2.5 text-sm font-semibold text-navy"
          >
            Compare plans
          </a>
          <Link
            href="/contact?topic=sales"
            className="inline-flex rounded-lg border border-navy/15 px-4 py-2.5 text-sm font-semibold text-navy"
          >
            Contact sales
          </Link>
        </div>

        {plans.length > 0 ? (
          <div id="plan-compare" className="mt-12 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <caption className="sr-only">Plan comparison</caption>
              <thead>
                <tr className="border-b border-navy/10 text-navy">
                  <th className="py-3 pr-4 font-semibold">Feature</th>
                  {plans.map((plan) => (
                    <th key={plan.id} className="py-3 pr-4 font-semibold">
                      {plan.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="text-navy/75">
                <tr className="border-b border-navy/10">
                  <td className="py-3 pr-4">Subscription</td>
                  {plans.map((plan) => (
                    <td key={plan.id} className="py-3 pr-4">
                      {hasPublishedPrice(plan)
                        ? `${formatEtb(plan.monthlyPriceEtb)} / month · ${formatEtb(plan.yearlyPriceEtb)} / year`
                        : "Negotiated"}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-navy/10">
                  <td className="py-3 pr-4">Trial</td>
                  {plans.map((plan) => (
                    <td key={plan.id} className="py-3 pr-4">
                      {trialOffer(plan)}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-navy/10">
                  <td className="py-3 pr-4">Employees</td>
                  {plans.map((plan) => (
                    <td key={plan.id} className="py-3 pr-4">
                      {plan.maxUsers ?? "Unlimited"}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-navy/10">
                  <td className="py-3 pr-4">Branches</td>
                  {plans.map((plan) => (
                    <td key={plan.id} className="py-3 pr-4">
                      {plan.maxBranches ?? "Unlimited"}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-navy/10">
                  <td className="py-3 pr-4">Customers</td>
                  {plans.map((plan) => (
                    <td key={plan.id} className="py-3 pr-4">
                      {plan.maxCustomers ?? "Unlimited"}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-navy/10">
                  <td className="py-3 pr-4">Claims / month</td>
                  {plans.map((plan) => (
                    <td key={plan.id} className="py-3 pr-4">
                      {plan.maxClaimsPerMonth ?? "Unlimited"}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-navy/10">
                  <td className="py-3 pr-4">Storage</td>
                  {plans.map((plan) => (
                    <td key={plan.id} className="py-3 pr-4">
                      {plan.maxStorageMb != null ? `${plan.maxStorageMb} MB` : "As contracted"}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-navy/10">
                  <td className="py-3 pr-4">Support</td>
                  {plans.map((plan) => (
                    <td key={plan.id} className="py-3 pr-4">
                      {plan.supportLevel || "—"}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-navy/10">
                  <td className="py-3 pr-4">Modules</td>
                  {plans.map((plan) => (
                    <td key={plan.id} className="py-3 pr-4">
                      {(plan.modules ?? []).join(", ") || "—"}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-8 text-sm text-navy/60">
            Plan catalog loads from the AcciSure API. Apply at company
            registration if the catalog is not listed yet.
          </p>
        )}
      </div>
    </section>
  );
}
