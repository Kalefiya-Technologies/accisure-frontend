"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AccidentDetailShell } from "@/app/accidents/_components/AccidentDetailShell";
import { AlertBanner, EmptyState, PageLoader } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { fetchAccidentHistory } from "@/app/lib/accidents-api";
import { formatDisplayDate } from "@/app/lib/date-utils";
import type { ActivityEvent } from "@/app/lib/insurance-ops-types";
import { nestErrorMessage } from "@/app/lib/nest-fetch";

type ServerHistory = {
  accidentId: string;
  events: ActivityEvent[];
  error: string | null;
};

export default function AccidentHistoryPage() {
  const { id } = useParams<{ id: string }>();
  const { state, apiMode } = useInsuranceOps();
  const accident = state.accidents.find((entry) => entry.id === id);
  const refreshKey =
    apiMode && accident?.access === "Owner"
      ? `${accident.updatedAt}:${accident.attachments.length}`
      : null;
  const [server, setServer] = useState<ServerHistory | null>(null);

  useEffect(() => {
    if (!refreshKey) return;
    let current = true;
    fetchAccidentHistory(id).then(
      (events) => {
        if (current) setServer({ accidentId: id, events, error: null });
      },
      (error: unknown) => {
        if (current) {
          setServer({ accidentId: id, events: [], error: nestErrorMessage(error) });
        }
      }
    );
    return () => {
      current = false;
    };
  }, [id, refreshKey]);

  const loaded = refreshKey && server?.accidentId === id ? server : null;
  const source = refreshKey
    ? (loaded?.events ?? [])
    : state.activityEvents.filter(
        (event) => event.entityId === id && event.entityType === "accident"
      );
  const events = [...source].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <AccidentDetailShell accidentId={id}>
      {refreshKey && !loaded ? (
        <PageLoader label="Loading history..." />
      ) : loaded?.error ? (
        <AlertBanner type="error" message={loaded.error} />
      ) : events.length === 0 ? (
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
              {event.meta?.note ? (
                <p className="mt-1 text-sm text-navy/80">{event.meta.note}</p>
              ) : null}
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
