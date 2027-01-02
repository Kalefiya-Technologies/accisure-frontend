"use client";

import { useEffect, useRef, useState } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  AlertBanner,
  Button,
  ConfirmDialog,
  PageHeader,
  StatusBadge,
  TextInput,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  platformRsifsOrganizations,
  resendPlatformRsifsAdminInvitation,
  registerPlatformRsifsOrganization,
  setPlatformRsifsStatus,
  updatePlatformRsifsOrganization,
} from "@/app/lib/rsifs-api";

type PendingStatusAction = {
  id: string;
  name: string;
  status: "SUSPENDED" | "ACTIVE" | "INACTIVE";
  reason?: string;
};

export default function PlatformRsifsPage() {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [legalName, setLegalName] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [adminFirstName, setAdminFirstName] = useState("");
  const [adminLastName, setAdminLastName] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [created, setCreated] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [pendingAction, setPendingAction] = useState<PendingStatusAction | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFields, setEditFields] = useState({ legalName: "", contactEmail: "", contactPhone: "", region: "", city: "", address: "" });

  async function reload() {
    setRows(await platformRsifsOrganizations());
  }

  useEffect(() => {
    let cancelled = false;
    platformRsifsOrganizations()
      .then((items) => {
        if (!cancelled) setRows(items);
      })
      .catch((caught) => {
        if (!cancelled) {
          setError(nestErrorMessage(caught));
          setCreated(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleRegister(event: React.FormEvent) {
    event.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    setCreated(null);
    try {
      const result = await registerPlatformRsifsOrganization({
        legalName,
        registrationNumber,
        contactEmail,
        adminFirstName,
        adminLastName,
        adminPhone,
        adminEmail,
      });
      const administrator = (result.administrator ?? {}) as Record<string, unknown>;
      const delivery = administrator.invitationStatus;
      if (delivery === "Sent") {
        setCreated("Organization registered. A secure, expiring administrator invitation was sent by email.");
      } else {
        setError("Organization registered, but the administrator invitation could not be sent. Check email configuration and resend the setup invitation.");
      }
      setLegalName("");
      setRegistrationNumber("");
      setContactEmail("");
      setAdminFirstName("");
      setAdminLastName("");
      setAdminPhone("");
      setAdminEmail("");
      await reload();
    } catch (caught) {
      setCreated(null);
      setError(nestErrorMessage(caught));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  async function confirmStatusAction() {
    if (!pendingAction) return;
    setActionLoading(true);
    try {
      await setPlatformRsifsStatus(
        pendingAction.id,
        pendingAction.status,
        pendingAction.reason
      );
      setError(null);
      setCreated(`${pendingAction.name} status updated to ${pendingAction.status.toLowerCase()}.`);
      setPendingAction(null);
      await reload();
    } catch (caught) {
      setCreated(null);
      setError(nestErrorMessage(caught));
    } finally {
      setActionLoading(false);
    }
  }

  function beginEdit(row: Record<string, unknown>) {
    setEditingId(String(row.id));
    setEditFields({
      legalName: String(row.legalName ?? ""),
      contactEmail: String(row.contactEmail ?? ""),
      contactPhone: String(row.contactPhone ?? ""),
      region: String(row.region ?? ""),
      city: String(row.city ?? ""),
      address: String(row.address ?? ""),
    });
  }

  async function saveEdit(id: string) {
    setSubmitting(true);
    setError(null);
    setCreated(null);
    try {
      await updatePlatformRsifsOrganization(id, editFields);
      setCreated("Organization details updated.");
      setEditingId(null);
      await reload();
    } catch (caught) {
      setCreated(null);
      setError(nestErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "RSIFS organizations" }]}>
        <div className="space-y-5">
          <PageHeader
            title="RSIFS Organizations"
            description="Register and manage Road Safety & Insurance Fund Service (RSIFS) workspaces for uninsured and hit-and-run fund referrals. Administrators receive a secure, expiring setup invitation."
          />
          {error ? <AlertBanner type="error" message={error} /> : null}
          {created ? <AlertBanner type="success" message={created} /> : null}

          <form onSubmit={handleRegister} className={`${panel} grid gap-3 p-5 md:grid-cols-2`}>
            <TextInput label="Legal name" required value={legalName} onChange={(event) => setLegalName(event.target.value)} />
            <TextInput label="Registration number" required value={registrationNumber} onChange={(event) => setRegistrationNumber(event.target.value)} />
            <TextInput label="Contact email" type="email" required value={contactEmail} onChange={(event) => setContactEmail(event.target.value)} />
            <TextInput label="Administrator email" type="email" required value={adminEmail} onChange={(event) => setAdminEmail(event.target.value)} />
            <TextInput label="Administrator first name" required value={adminFirstName} onChange={(event) => setAdminFirstName(event.target.value)} />
            <TextInput label="Administrator last name" required value={adminLastName} onChange={(event) => setAdminLastName(event.target.value)} />
            <TextInput label="Administrator phone" required value={adminPhone} onChange={(event) => setAdminPhone(event.target.value)} />
            <div className="md:col-span-2">
              <Button type="submit" variant="primary" loading={submitting} disabled={submitting}>
                Register RSIFS organization
              </Button>
            </div>
          </form>

          <div className={`${panel} divide-y divide-navy/10`}>
            {rows.length === 0 ? (
              <p className="p-4 text-sm text-navy/65">No RSIFS organizations registered yet.</p>
            ) : rows.map((row) => {
              const status = String(row.status ?? "ACTIVE");
              const administrators = Array.isArray(row.administrators) ? row.administrators as Array<Record<string, unknown>> : [];
              const admin = administrators[0];
              const isView = viewId === String(row.id);
              const isEditing = editingId === String(row.id);
              return (
                <div key={String(row.id)} className="space-y-3 p-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium text-midnight">{String(row.legalName)} · {String(row.registrationNumber)}</p>
                      <p className="text-xs text-navy/65">
                        {[row.city, row.region, row.contactEmail].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <StatusBadge status={status === "PENDING" ? "Invitation Pending" : status} showDot />
                      <Button size="sm" variant="outline" onClick={() => setViewId(isView ? null : String(row.id))}>View</Button>
                      <Button size="sm" variant="outline" onClick={() => beginEdit(row)}>Edit</Button>
                      {status === "PENDING" ? (
                        admin?.email ? (
                          <Button
                            size="sm"
                            variant="outline"
                            loading={resendingId === String(row.id)}
                            disabled={resendingId !== null}
                            onClick={() => {
                              setResendingId(String(row.id));
                              setError(null);
                              setCreated(null);
                              resendPlatformRsifsAdminInvitation(String(row.id))
                                .then((result) => {
                                  if (result.delivery === "Sent") {
                                    setCreated("A fresh, expiring administrator setup invitation was sent.");
                                  } else {
                                    setError("The administrator invitation could not be delivered. Check email configuration and retry.");
                                  }
                                })
                                .catch((caught) => {
                                  setCreated(null);
                                  setError(nestErrorMessage(caught));
                                })
                                .finally(() => setResendingId(null));
                            }}
                          >
                            Resend setup invitation
                          </Button>
                        ) : null
                      ) : status === "ACTIVE" ? (
                        <>
                          <Button size="sm" variant="outline" onClick={() => {
                            setError(null);
                            setCreated(null);
                            const reason = window.prompt("Reason for suspending this organization (required):")?.trim();
                            if (reason && reason.length >= 3) setPendingAction({ id: String(row.id), name: String(row.legalName), status: "SUSPENDED", reason });
                            else if (reason !== undefined) setError("Enter a suspension reason of at least 3 characters.");
                          }}>Suspend</Button>
                          <Button size="sm" variant="outline" onClick={() => {
                            setError(null);
                            setCreated(null);
                            const reason = window.prompt("Reason for deactivating this organization (required):")?.trim();
                            if (reason && reason.length >= 3) setPendingAction({ id: String(row.id), name: String(row.legalName), status: "INACTIVE", reason });
                            else if (reason !== undefined) setError("Enter a deactivation reason of at least 3 characters.");
                          }}>Deactivate</Button>
                        </>
                      ) : status === "SUSPENDED" ? (
                        <Button size="sm" variant="outline" onClick={() => setPendingAction({ id: String(row.id), name: String(row.legalName), status: "ACTIVE" })}>Activate</Button>
                      ) : null}
                    </div>
                  </div>

                  {isView ? (
                    <div className="grid gap-2 rounded-lg bg-page p-3 md:grid-cols-3">
                      <p><span className="text-navy/60">Administrator:</span> {admin ? `${String(admin.firstName ?? "")} ${String(admin.lastName ?? "")}`.trim() : "Not provisioned"}</p>
                      <p><span className="text-navy/60">Phone:</span> {admin?.phone ? String(admin.phone) : "—"}</p>
                      <p><span className="text-navy/60">Email:</span> {admin?.email ? String(admin.email) : "—"}</p>
                      <p><span className="text-navy/60">Registered:</span> {row.createdAt ? new Date(String(row.createdAt)).toLocaleString() : "—"}</p>
                      <p><span className="text-navy/60">Address:</span> {row.address ? String(row.address) : "—"}</p>
                      <p><span className="text-navy/60">Administrator status:</span> {admin?.status ? String(admin.status) : "—"}</p>
                    </div>
                  ) : null}

                  {isEditing ? (
                    <div className="grid gap-3 rounded-lg border border-border p-3 md:grid-cols-2">
                      <TextInput label="Legal name" value={editFields.legalName} onChange={(event) => setEditFields((value) => ({ ...value, legalName: event.target.value }))} />
                      <TextInput label="Contact email" type="email" value={editFields.contactEmail} onChange={(event) => setEditFields((value) => ({ ...value, contactEmail: event.target.value }))} />
                      <TextInput label="Contact phone" value={editFields.contactPhone} onChange={(event) => setEditFields((value) => ({ ...value, contactPhone: event.target.value }))} />
                      <TextInput label="Region" value={editFields.region} onChange={(event) => setEditFields((value) => ({ ...value, region: event.target.value }))} />
                      <TextInput label="City" value={editFields.city} onChange={(event) => setEditFields((value) => ({ ...value, city: event.target.value }))} />
                      <TextInput label="Address" value={editFields.address} onChange={(event) => setEditFields((value) => ({ ...value, address: event.target.value }))} />
                      <div className="md:col-span-2 flex gap-2">
                        <Button size="sm" variant="primary" loading={submitting} onClick={() => saveEdit(String(row.id))}>Save changes</Button>
                        <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>Cancel</Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        <ConfirmDialog
          open={Boolean(pendingAction)}
          title={pendingAction?.status === "INACTIVE" ? "Deactivate organization?" : pendingAction?.status === "SUSPENDED" ? "Suspend organization?" : "Activate organization?"}
          description={pendingAction ? `This changes ${pendingAction.name} to ${pendingAction.status.toLowerCase()}. Please confirm.` : ""}
          confirmLabel={pendingAction?.status === "INACTIVE" ? "Deactivate" : pendingAction?.status === "SUSPENDED" ? "Suspend" : "Activate"}
          intent={pendingAction?.status === "ACTIVE" ? "primary" : "danger"}
          loading={actionLoading}
          onCancel={() => setPendingAction(null)}
          onConfirm={confirmStatusAction}
        />
      </AppShell>
    </RoleGuard>
  );
}
