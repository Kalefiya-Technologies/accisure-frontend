"use client";

import { useEffect, useState } from "react";
import {
  AlertBanner,
  Button,
  EmptyState,
  PageHeader,
  PageLoader,
  SelectDropdown,
  StatusBadge,
  TextInput,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  createPoliceOfficer,
  listPoliceOfficers,
  setPoliceOfficerPermissions,
  setPoliceOfficerStatus,
  type PoliceOfficerSummary,
  type PoliceRoleCode,
} from "@/app/lib/police-api";
import { PoliceGuard } from "@/app/police/_components/PoliceGuard";

const POLICE_PERMISSION_OPTIONS = [
  { key: "police:view", label: "View investigations" },
  { key: "police:guest:view", label: "View guest reports" },
  { key: "police:refer", label: "Refer cases for investigation" },
  { key: "police:investigate", label: "Investigate & record findings" },
  { key: "police:record-report", label: "Issue official police reports" },
  { key: "police:org:view", label: "View station officers" },
  { key: "police:org:manage", label: "Manage officers & permissions" },
];

export default function PoliceOfficersPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission("police:org:manage");

  const [officers, setOfficers] = useState<PoliceOfficerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createdBanner, setCreatedBanner] = useState<string | null>(null);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [role, setRole] = useState<PoliceRoleCode>("TRAFFIC_POLICE");
  const [saving, setSaving] = useState(false);
  const [editingPermsId, setEditingPermsId] = useState<string | null>(null);
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [savingPerms, setSavingPerms] = useState(false);

  async function reload() {
    setLoading(true);
    setError(null);
    try {
      setOfficers(await listPoliceOfficers());
    } catch (caught) {
      setError(nestErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    listPoliceOfficers()
      .then((items) => {
        if (!cancelled) setOfficers(items);
      })
      .catch((caught) => {
        if (!cancelled) setError(nestErrorMessage(caught));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleAddOfficer(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setCreatedBanner(null);
    setSaving(true);
    try {
      const result = await createPoliceOfficer({
        firstName,
        lastName,
        email,
        phone,
        employeeId,
        role,
      });
      setCreatedBanner(
        `Officer created. Login: ${result.officer.email} · Temporary password: ${result.temporaryPassword}`
      );
      setFirstName("");
      setLastName("");
      setEmail("");
      setPhone("");
      setEmployeeId("");
      setRole("TRAFFIC_POLICE");
      await reload();
    } catch (caught) {
      setError(nestErrorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <PoliceGuard
      requiredPermission="police:org:view"
      breadcrumbs={[
        { label: "Traffic Police", href: "/police" },
        { label: "Station Officers" },
      ]}
    >
      <div className="space-y-5">
        <PageHeader
          title="Station officers"
          description="Manage Traffic Police investigators and station administrators for this station."
          badge={
            <StatusBadge
              status={`${officers.length} officers`}
              tone="neutral"
              showIcon={false}
            />
          }
        />

        {error ? <AlertBanner type="error" message={error} /> : null}
        {createdBanner ? (
          <AlertBanner type="success" message={createdBanner} />
        ) : null}

        {canManage ? (
          <form
            onSubmit={handleAddOfficer}
            className={`${panel} grid gap-3 p-5 md:grid-cols-2`}
          >
            <h2 className="md:col-span-2 text-sm font-semibold text-midnight">
              Provision station officer
            </h2>
            <TextInput
              label="First name"
              required
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
            />
            <TextInput
              label="Last name"
              required
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
            />
            <TextInput
              label="Email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <TextInput
              label="Phone (optional)"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
            <TextInput
              label="Badge / Employee ID (optional)"
              value={employeeId}
              onChange={(event) => setEmployeeId(event.target.value)}
            />
            <SelectDropdown
              label="Role"
              value={role}
              options={[
                { value: "TRAFFIC_POLICE", label: "Traffic Police Officer" },
                { value: "ACCIDENT_INVESTIGATOR", label: "Accident Investigator" },
                { value: "POLICE_ADMIN", label: "Station Administrator" },
              ]}
              onChange={(event) =>
                setRole(event.target.value as PoliceRoleCode)
              }
            />
            <div className="md:col-span-2">
              <Button type="submit" variant="primary" loading={saving}>
                Add station officer
              </Button>
            </div>
          </form>
        ) : null}

        {loading ? (
          <PageLoader label="Loading station officers..." />
        ) : officers.length === 0 ? (
          <EmptyState
            title="No officers found"
            description="Add Traffic Police officers to assign and investigate cases at this station."
          />
        ) : (
          <div className={`${panel} divide-y divide-navy/10`}>
            {officers.map((officer) => {
              const isEditingPerms = editingPermsId === officer.id;
              return (
                <div key={officer.id} className="space-y-3 p-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-midnight">
                        {officer.firstName} {officer.lastName}
                        {officer.employeeId ? ` · #${officer.employeeId}` : ""}
                      </p>
                      <p className="text-xs text-navy/65">
                        {officer.email}
                        {officer.phone ? ` · ${officer.phone}` : ""} ·{" "}
                        {officer.role === "POLICE_ADMIN"
                          ? "Station Administrator"
                          : officer.role === "ACCIDENT_INVESTIGATOR"
                            ? "Accident Investigator"
                            : "Traffic Police Officer"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={officer.status} showDot />
                      {canManage ? (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              if (isEditingPerms) {
                                setEditingPermsId(null);
                              } else {
                                setEditingPermsId(officer.id);
                                setSelectedPerms(
                                  officer.effectivePermissions.filter((p) =>
                                    POLICE_PERMISSION_OPTIONS.some((o) => o.key === p)
                                  )
                                );
                              }
                            }}
                          >
                            {isEditingPerms ? "Close permissions" : "Permissions"}
                          </Button>
                          {officer.status !== "ACTIVE" ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setPoliceOfficerStatus(officer.id, "ACTIVE")
                                  .then(reload)
                                  .catch((caught) => setError(nestErrorMessage(caught)))
                              }
                            >
                              Activate
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setPoliceOfficerStatus(officer.id, "SUSPENDED")
                                  .then(reload)
                                  .catch((caught) => setError(nestErrorMessage(caught)))
                              }
                            >
                              Suspend
                            </Button>
                          )}
                        </>
                      ) : null}
                    </div>
                  </div>
                  {isEditingPerms && canManage ? (
                    <div className="space-y-2 rounded-lg border border-navy/10 bg-page p-3">
                      <p className="text-xs font-semibold text-navy/75">
                        Officer Permissions
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {POLICE_PERMISSION_OPTIONS.map((opt) => {
                          const checked = selectedPerms.includes(opt.key);
                          return (
                            <label
                              key={opt.key}
                              className="flex items-center gap-2 text-xs text-midnight"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setSelectedPerms((prev) =>
                                    checked
                                      ? prev.filter((item) => item !== opt.key)
                                      : [...prev, opt.key]
                                  )
                                }
                              />
                              <span>{opt.label}</span>
                            </label>
                          );
                        })}
                      </div>
                      <div className="flex justify-end gap-2 pt-1">
                        <Button
                          size="sm"
                          variant="primary"
                          loading={savingPerms}
                          onClick={() => {
                            setSavingPerms(true);
                            setError(null);
                            void setPoliceOfficerPermissions(officer.id, selectedPerms)
                              .then(async () => {
                                setEditingPermsId(null);
                                await reload();
                              })
                              .catch((caught) => setError(nestErrorMessage(caught)))
                              .finally(() => setSavingPerms(false));
                          }}
                        >
                          Save permissions
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </PoliceGuard>
  );
}
