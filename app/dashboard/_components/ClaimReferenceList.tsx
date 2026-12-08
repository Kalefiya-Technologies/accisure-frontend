import Link from "next/link";
import { StatusBadge } from "@/app/components/ui";
import type { StaffDashboardClaimReferenceItem } from "@/app/lib/dashboard-ops-core";

export interface ClaimReferenceListProps {
  items: StaffDashboardClaimReferenceItem[];
}

export function ClaimReferenceList({ items }: ClaimReferenceListProps) {
  if (items.length === 0) return null;

  return (
    <section className="space-y-3" aria-label="Claim references">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-navy/65">
          Claims ({items.length})
        </h2>
        <span className="text-xs text-navy/55">Pending, approved, and rejected</span>
      </div>

      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 space-y-1">
              <Link
                href={`/claims/${item.id}`}
                className="font-mono text-xs font-semibold text-primary hover:underline"
              >
                {item.id}
              </Link>
              <p className="text-sm text-navy">{item.summary}</p>
              <p className="font-mono text-xs text-navy/60">
                Customer {item.customerId}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-navy/70">{item.date}</span>
              <StatusBadge status={item.status} showIcon={false} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
