"use client";

import { useEffect, useState } from "react";
import { Button, PageHeader } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import { markRsifsNotificationRead, rsifsNotifications } from "@/app/lib/rsifs-api";
import { RsifsGuard } from "../_components/RsifsGuard";

export default function RsifsNotificationsPage() {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    setRows(await rsifsNotifications());
  }

  useEffect(() => {
    reload().catch((caught) => setError(nestErrorMessage(caught)));
  }, []);

  return (
    <RsifsGuard breadcrumbs={[{ label: "Notifications" }]}>
      <div className="space-y-5">
        <PageHeader title="Notifications" description="Referral, assignment, approval, and payment notices for this RSIFS workspace." />
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <div className={`${panel} divide-y divide-navy/10`}>
          {rows.map((row) => (
            <div key={String(row.id)} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
              <div>
                <p className="font-semibold text-navy">{String(row.title)}</p>
                <p className="text-navy/70">{String(row.body)}</p>
              </div>
              {row.readAt ? (
                <span className="text-xs text-navy/50">Read</span>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    markRsifsNotificationRead(String(row.id))
                      .then(reload)
                      .catch((caught) => setError(nestErrorMessage(caught)))
                  }
                >
                  Mark read
                </Button>
              )}
            </div>
          ))}
          {rows.length === 0 && !error ? <p className="p-4 text-sm text-navy/60">No notifications yet.</p> : null}
        </div>
      </div>
    </RsifsGuard>
  );
}
