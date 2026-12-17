"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { PageHeader } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import {
  garageDashboardCounts,
  linkedGarage,
} from "@/app/lib/garage-portal";
import {
  EMPTY_WORKFLOW,
  readWorkflow,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";
import { GarageGuard } from "./_components/GarageGuard";

function useWorkflow() {
  return useSyncExternalStore(subscribeWorkflow, readWorkflow, () => EMPTY_WORKFLOW);
}

export default function GarageDashboardPage() {
  const { currentUser } = useAuth();
  const workflow = useWorkflow();
  const garage = linkedGarage(workflow, currentUser?.id);
  const counts = garageDashboardCounts(workflow, garage?.id);

  const cards = [
    { label: "Repair opportunities", value: counts.opportunities, href: "/garage/opportunities" },
    { label: "Submitted quotations", value: counts.quotations, href: "/garage/quotations" },
    { label: "Awarded repairs", value: counts.awarded, href: "/garage/awarded" },
    { label: "Active repairs", value: counts.active, href: "/garage/active" },
    { label: "Completed repairs", value: counts.completed, href: "/garage/completed" },
  ];

  return (
    <GarageGuard>
      <div className="space-y-5">
        <PageHeader
          title="Garage Dashboard"
          description="Workshop view for open tenders, your quotations, and awarded repair work. This is separate from the insurer repair queue."
        />

        {!garage ? (
          <section className={`${panel} space-y-3 p-5`}>
            <h2 className="text-sm font-semibold text-navy">Set up your garage profile</h2>
            <p className="text-sm text-navy/70">
              Link or create your workshop profile before submitting quotations.
            </p>
            <Link
              href="/garage/profile"
              className="inline-flex rounded-md bg-navy px-3 py-2 text-sm font-semibold text-card hover:bg-navy/90"
            >
              Open Garage Profile
            </Link>
          </section>
        ) : (
          <section className={`${panel} p-5`}>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/55">
              Workshop
            </p>
            <p className="mt-1 text-lg font-semibold text-navy">{garage.name}</p>
            <p className="text-sm text-navy/65">
              {garage.city}
              {garage.region ? `, ${garage.region}` : ""} · {garage.status}
            </p>
          </section>
        )}

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {cards.map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className={`${panel} p-4 transition hover:border-navy/25`}
            >
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/55">
                {card.label}
              </p>
              <p className="mt-2 font-display text-3xl text-navy">{card.value}</p>
            </Link>
          ))}
        </section>
      </div>
    </GarageGuard>
  );
}
