import Link from "next/link";
import { CarFront } from "lucide-react";
import { EmptyState, StatusBadge } from "@/app/components/ui";
import type { StaffDashboardAccidentItem } from "@/app/lib/dashboard-ops-core";

export function RecentAccidentList({
  items,
}: {
  items: StaffDashboardAccidentItem[];
}) {
  return (
    <section className="space-y-3" aria-label="Recent accidents">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-navy/65">
          Recent accidents ({items.length})
        </h2>
        <Link
          href="/accidents"
          className="text-xs font-semibold text-primary hover:underline"
        >
          View all
        </Link>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<CarFront className="h-5 w-5" />}
          title="No accidents yet"
          description="Accidents registered by staff will appear here."
        />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={`/accidents/${item.id}`}
                className="flex flex-col gap-1.5 px-4 py-3 transition hover:bg-mist sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-primary">
                    {item.referenceNumber}
                  </p>
                  <p className="truncate text-sm text-navy">{item.location}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-navy/70">
                    {item.date}
                  </span>
                  <StatusBadge status={item.status} showIcon={false} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
