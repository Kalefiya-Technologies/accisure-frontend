"use client";

import { useParams } from "next/navigation";
import { AccidentDetailShell } from "@/app/accidents/_components/AccidentDetailShell";
import { EmptyState } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { formatDisplayDate } from "@/app/lib/date-utils";

export default function AccidentHistoryPage() {
  const { id } = useParams<{ id: string }>();
  const { state } = useInsuranceOps();
  const events = state.activityEvents
    .filter((event) => event.entityId === id && event.entityType === "accident")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <AccidentDetailShell accidentId={id}>
      {events.length === 0 ? (
        <EmptyState
          title="No history yet"
          description="Status changes and edits are recorded here."
        />
      ) : (
        <ol className="space-y-3">
          {events.map((event) => (
            <li key={event.id} className={`${panel} p-4`}>
              <p className="text-sm font-semibold text-midnight">
                {event.summary}
              </p>
              <p className="mt-1 text-xs text-navy/65">
                {event.actorName} · {formatDisplayDate(event.createdAt.slice(0, 10))}{" "}
                · {event.action}
              </p>
            </li>
          ))}
        </ol>
      )}
    </AccidentDetailShell>
  );
}
