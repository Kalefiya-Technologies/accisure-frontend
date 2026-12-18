import Link from "next/link";
import { ArrowRight, ClipboardList } from "lucide-react";
import { EmptyState, StatusBadge } from "@/app/components/ui";
import type { StaffDashboardWorkQueueItem } from "@/app/lib/dashboard-ops-core";

const KIND_LABEL: Record<StaffDashboardWorkQueueItem["kind"], string> = {
  "customer-verification": "Customer verification",
  "premium-collection": "Premium collection",
  "assigned-claim": "Assigned claim",
  "flagged-claim": "Flagged claim",
  "pending-assessment": "Pending assessment",
  "active-repair": "Active repair",
  "settlement-approval": "Settlement approval",
  "recovery-open": "Open recovery",
};

export interface WorkQueuePanelProps {
  items: StaffDashboardWorkQueueItem[];
}

export function WorkQueuePanel({ items }: WorkQueuePanelProps) {
  return (
    <section className="space-y-3" aria-label="Work queues">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-navy/65">
          Work queues ({items.length})
        </h2>
        <span className="text-xs text-navy/55">Actionable items only</span>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-5 w-5" />}
          title="No queued work"
          description="Role-relevant verifications, collections, flagged claims, assessments, and repairs for your company will appear here."
        />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={item.href}
                className="group flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-mist"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-navy/55">
                    {KIND_LABEL[item.kind]}
                  </p>
                  <p className="truncate text-sm font-semibold text-midnight group-hover:text-primary">
                    {item.label}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {item.status && (
                      <StatusBadge status={item.status} showIcon={false} />
                    )}
                    {item.detail && (
                      <span className="font-mono text-xs text-navy/70">
                        {item.detail}
                      </span>
                    )}
                  </div>
                </div>
                <ArrowRight className="size-4 shrink-0 text-navy/40 transition group-hover:translate-x-0.5 group-hover:text-primary" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
