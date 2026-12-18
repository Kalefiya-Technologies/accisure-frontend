"use client";

import { useCallback, useEffect, useState } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { Button, PageHeader, StatusBadge, useToast } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import {
  nestListPlatformTickets,
  nestReplyPlatformTicket,
  ticketStatusLabel,
  TICKET_STATUS_API,
  type NestSupportTicket,
} from "@/app/lib/billing-api";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  readSupportRequests,
  updateSupportRequest,
  type SupportRequest,
  type SupportRequestStatus,
} from "@/app/lib/platform-support";

const NEXT_STATUS: Record<SupportRequestStatus, SupportRequestStatus | null> = {
  Open: "In Progress",
  "In Progress": "Waiting for Company",
  "Waiting for Company": "Resolved",
  Resolved: "Closed",
  Closed: null,
};

function asRequest(ticket: NestSupportTicket): SupportRequest {
  return {
    id: ticket.id,
    companyId: ticket.companyId,
    companyName: ticket.companyName,
    subject: ticket.subject,
    status: (ticketStatusLabel(ticket.status) as SupportRequestStatus) ?? "Open",
    updatedAt: ticket.updatedAt,
    thread: ticket.messages.map((message) => ({
      at: message.createdAt,
      author: message.authorName,
      message: message.body,
    })),
  };
}

export default function PlatformSupportPage() {
  const { showToast } = useToast();
  const nestOn = isBackendAuthConfigured();
  const [requests, setRequests] = useState<SupportRequest[]>([]);
  const [activeId, setActiveId] = useState("");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const active = requests.find((request) => request.id === activeId) ?? requests[0];

  const refresh = useCallback(async () => {
    if (!nestOn) {
      const rows = readSupportRequests();
      setRequests(rows);
      setActiveId((current) => current || rows[0]?.id || "");
      return;
    }
    const rows = (await nestListPlatformTickets()).map(asRequest);
    setRequests(rows);
    setActiveId((current) => current || rows[0]?.id || "");
  }, [nestOn]);

  useEffect(() => {
    void refresh().catch((error) => {
      showToast({
        type: "error",
        title: "Unable to load support tickets",
        message: nestErrorMessage(error),
      });
    });
  }, [refresh, showToast]);

  async function apply(status: SupportRequestStatus, message: string) {
    if (!active) return;
    setBusy(true);
    try {
      if (nestOn) {
        await nestReplyPlatformTicket(active.id, message, TICKET_STATUS_API[status]);
        await refresh();
      } else {
        const next = updateSupportRequest(active.id, status, message);
        setRequests(next);
      }
      setReply("");
      showToast({
        type: "success",
        title: `${active.companyName} updated`,
        message: `Status is now ${status}.`,
      });
    } catch (error) {
      showToast({
        type: "error",
        title: "Unable to update ticket",
        message: nestErrorMessage(error),
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "Support Center" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Support Center"
            description="Handle support requests from insurance companies without opening their policies, claims or customers."
          />

          <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
            <ul className={`${panel} divide-y divide-navy/10`}>
              {requests.map((request) => (
                <li key={request.id}>
                  <button
                    type="button"
                    onClick={() => setActiveId(request.id)}
                    className={`w-full px-4 py-3 text-left ${
                      request.id === active?.id ? "bg-mist" : ""
                    }`}
                  >
                    <p className="text-sm font-semibold text-navy">{request.subject}</p>
                    <p className="mt-1 text-xs text-navy/55">{request.companyName}</p>
                    <div className="mt-2">
                      <StatusBadge status={request.status} showDot />
                    </div>
                  </button>
                </li>
              ))}
              {requests.length === 0 && (
                <li className="px-4 py-6 text-sm text-navy/60">No support requests.</li>
              )}
            </ul>

            {active && (
              <article className={`${panel} space-y-4 p-5`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-navy">{active.subject}</h2>
                    <p className="text-xs text-navy/55">
                      {active.id} · {active.companyName}
                    </p>
                  </div>
                  <StatusBadge status={active.status} showDot />
                </div>
                <ol className="space-y-3">
                  {active.thread.map((entry) => (
                    <li key={`${entry.at}-${entry.author}`} className="rounded-md border border-navy/10 px-3 py-2">
                      <p className="text-xs font-semibold text-navy">{entry.author}</p>
                      <p className="mt-1 text-sm text-navy/75">{entry.message}</p>
                      <p className="mt-1 text-[11px] text-navy/45">
                        {new Date(entry.at).toLocaleString()}
                      </p>
                    </li>
                  ))}
                </ol>
                <label className="block text-xs font-semibold text-navy/65" htmlFor="support-reply">
                  Reply
                </label>
                <textarea
                  id="support-reply"
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                  rows={3}
                  className="w-full rounded-md border border-navy/15 px-3 py-2 text-sm text-navy outline-none focus:border-primary"
                  placeholder="Response visible on this support case"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={busy || !reply.trim()}
                    onClick={() =>
                      void apply(
                        active.status === "Open" ? "In Progress" : active.status,
                        reply.trim()
                      )
                    }
                  >
                    Respond
                  </Button>
                  {NEXT_STATUS[active.status] && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void apply(
                          NEXT_STATUS[active.status]!,
                          reply.trim() || `Status moved to ${NEXT_STATUS[active.status]}.`
                        )
                      }
                    >
                      Move to {NEXT_STATUS[active.status]}
                    </Button>
                  )}
                  {active.status !== "Closed" && active.status !== "In Progress" && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void apply(
                          "In Progress",
                          reply.trim() || "Case escalated to platform operations."
                        )
                      }
                    >
                      Escalate
                    </Button>
                  )}
                  {active.status !== "Closed" && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => void apply("Closed", reply.trim() || "Case closed.")}
                    >
                      Close case
                    </Button>
                  )}
                </div>
              </article>
            )}
          </div>
        </div>
      </AppShell>
    </RoleGuard>
  );
}
