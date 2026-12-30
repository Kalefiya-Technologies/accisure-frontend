"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { Button, PageHeader, StatusBadge, TextArea, TextInput, useToast } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import { useCompanyApiSession } from "@/app/lib/use-company-api-session";
import {
  nestCreateCompanyTicket,
  nestListCompanyTickets,
  nestReplyCompanyTicket,
  ticketStatusLabel,
  type NestSupportTicket,
} from "@/app/lib/billing-api";

export default function CompanySupportPage() {
  const { showToast } = useToast();
  const nestOn = useCompanyApiSession();
  const [tickets, setTickets] = useState<NestSupportTicket[]>([]);
  const [activeId, setActiveId] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const active = tickets.find((ticket) => ticket.id === activeId) ?? tickets[0];

  const refresh = useCallback(async () => {
    const rows = await nestListCompanyTickets();
    setTickets(rows);
    setActiveId((current) => current || rows[0]?.id || "");
  }, []);

  useEffect(() => {
    if (!nestOn) return;
    void refresh().catch((error) => {
      showToast({
        type: "error",
        title: "Unable to load tickets",
        message: nestErrorMessage(error),
      });
    });
  }, [nestOn, refresh, showToast]);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const created = await nestCreateCompanyTicket(subject, message);
      setSubject("");
      setMessage("");
      await refresh();
      setActiveId(created.id);
      showToast({
        type: "success",
        title: "Ticket opened",
        message: created.referenceNumber,
      });
    } catch (error) {
      showToast({
        type: "error",
        title: "Unable to open ticket",
        message: nestErrorMessage(error),
      });
    } finally {
      setBusy(false);
    }
  }

  async function onReply() {
    if (!active || !reply.trim()) return;
    setBusy(true);
    try {
      await nestReplyCompanyTicket(active.id, reply.trim());
      setReply("");
      await refresh();
      showToast({ type: "success", title: "Reply sent", message: active.referenceNumber });
    } catch (error) {
      showToast({
        type: "error",
        title: "Unable to reply",
        message: nestErrorMessage(error),
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <RoleGuard requiredPermission="dashboard:view">
      <AppShell breadcrumbs={[{ label: "Support" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Support"
            description="Open a ticket with AcciSure platform operations. Company data stays on your workspace."
          />
          {!nestOn && (
            <p className={`${panel} p-5 text-sm text-navy/70`}>
              Connect the AcciSure API to open and track live support tickets.
            </p>
          )}
          {nestOn && (
            <>
              <form onSubmit={onCreate} className={`${panel} space-y-3 p-5`}>
                <h2 className="text-sm font-semibold text-navy">New ticket</h2>
                <TextInput
                  label="Subject"
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  required
                  minLength={3}
                />
                <TextArea
                  label="Message"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  rows={4}
                  required
                  minLength={10}
                />
                <Button type="submit" disabled={busy}>
                  Open ticket
                </Button>
              </form>
              <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
                <ul className={`${panel} divide-y divide-navy/10`}>
                  {tickets.map((ticket) => (
                    <li key={ticket.id}>
                      <button
                        type="button"
                        onClick={() => setActiveId(ticket.id)}
                        className={`w-full px-4 py-3 text-left ${
                          ticket.id === active?.id ? "bg-mist" : ""
                        }`}
                      >
                        <p className="text-sm font-semibold text-navy">{ticket.subject}</p>
                        <p className="mt-1 text-xs text-navy/55">{ticket.referenceNumber}</p>
                        <div className="mt-2">
                          <StatusBadge status={ticketStatusLabel(ticket.status)} showDot />
                        </div>
                      </button>
                    </li>
                  ))}
                  {tickets.length === 0 && (
                    <li className="px-4 py-6 text-sm text-navy/60">No tickets yet.</li>
                  )}
                </ul>
                {active && (
                  <article className={`${panel} space-y-4 p-5`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="text-base font-semibold text-navy">{active.subject}</h2>
                        <p className="text-xs text-navy/55">{active.referenceNumber}</p>
                      </div>
                      <StatusBadge status={ticketStatusLabel(active.status)} showDot />
                    </div>
                    <ol className="space-y-3">
                      {active.messages.map((entry) => (
                        <li key={entry.id} className="rounded-md border border-navy/10 px-3 py-2">
                          <p className="text-xs font-semibold text-navy">{entry.authorName}</p>
                          <p className="mt-1 text-sm text-navy/75">{entry.body}</p>
                          <p className="mt-1 text-[11px] text-navy/45">
                            {new Date(entry.createdAt).toLocaleString()}
                          </p>
                        </li>
                      ))}
                    </ol>
                    <TextArea
                      label="Reply"
                      value={reply}
                      onChange={(event) => setReply(event.target.value)}
                      rows={3}
                    />
                    <Button
                      type="button"
                      disabled={busy || !reply.trim()}
                      onClick={() => void onReply()}
                    >
                      Send reply
                    </Button>
                  </article>
                )}
              </div>
            </>
          )}
        </div>
      </AppShell>
    </RoleGuard>
  );
}
