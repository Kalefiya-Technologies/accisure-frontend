import { Activity } from "lucide-react";
import { EmptyState } from "@/app/components/ui";
import type { ActivityEvent } from "@/app/lib/insurance-ops-types";

export interface ActivityPanelProps {
  items: ActivityEvent[];
}

export function ActivityPanel({ items }: ActivityPanelProps) {
  return (
    <section className="space-y-3" aria-label="Recent activity">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-navy/65">
          Recent activity ({items.length})
        </h2>
        <span className="text-xs text-navy/55">Filtered by date range</span>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<Activity className="h-5 w-5" />}
          title="No activity in this range"
          description="Operational events for the selected dates will appear here."
        />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {items.map((event) => (
            <li key={event.id} className="space-y-1 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-midnight">
                  {event.summary}
                </p>
                <span className="font-mono text-xs text-navy/60">
                  {event.createdAt}
                </span>
              </div>
              <p className="text-xs text-navy/70">
                {event.actorName} · {event.action} ·{" "}
                <span className="font-mono">{event.entityId}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
