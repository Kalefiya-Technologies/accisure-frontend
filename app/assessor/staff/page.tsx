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
  createFirmStaff,
  listFirmStaff,
  setFirmStaffStatus,
  type AssessorStaffMember,
} from "@/app/lib/assessor-api";
import { AssessorGuard } from "@/app/assessor/_components/AssessorGuard";

export default function AssessorStaffPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission("assessor:org:manage");

  const [staff, setStaff] = useState<AssessorStaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createdBanner, setCreatedBanner] = useState<string | null>(null);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [professionalQualification, setProfessionalQualification] = useState("");
  const [professionalLicenseNumber, setProfessionalLicenseNumber] = useState("");
  const [role, setRole] = useState<"INDEPENDENT_ASSESSOR" | "ASSESSOR_ADMIN">(
    "INDEPENDENT_ASSESSOR"
  );
  const [saving, setSaving] = useState(false);

  async function reload() {
    setLoading(true);
    setError(null);
    try {
      setStaff(await listFirmStaff());
    } catch (caught) {
      setError(nestErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    listFirmStaff()
      .then((items) => {
        if (!cancelled) setStaff(items);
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

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setCreatedBanner(null);
    setSaving(true);
    try {
      const result = await createFirmStaff({
        firstName,
        lastName,
        email,
        phone,
        jobTitle,
        professionalQualification,
        professionalLicenseNumber,
        role,
      });
      setCreatedBanner(
        `Staff account created. Login: ${result.staff.email ?? result.staff.phone} · Temporary password: ${result.temporaryPassword}`
      );
      setFirstName("");
      setLastName("");
      setEmail("");
      setPhone("");
      setJobTitle("");
      setProfessionalQualification("");
      setProfessionalLicenseNumber("");
      setRole("INDEPENDENT_ASSESSOR");
      await reload();
    } catch (caught) {
      setError(nestErrorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AssessorGuard
      requiredPermission="assessor:org:view"
      breadcrumbs={[
        { label: "Assignments", href: "/assessor" },
        { label: "Firm Staff" },
      ]}
    >
      <div className="space-y-5">
        <PageHeader
          title="Firm assessors & staff"
          description="Provision licensed independent assessors and administrators inside your firm."
          badge={
            <StatusBadge
              status={`${staff.length} members`}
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
            onSubmit={handleCreate}
            className={`${panel} grid gap-3 p-5 md:grid-cols-2`}
          >
            <h2 className="md:col-span-2 text-sm font-semibold text-midnight">
              Add firm staff member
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
              label="Email (optional)"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <TextInput
              label="Phone (Ethiopian mobile)"
              required
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
            <TextInput
              label="Job title (optional)"
              placeholder="e.g. Senior Motor Loss Assessor"
              value={jobTitle}
              onChange={(event) => setJobTitle(event.target.value)}
            />
            <TextInput
              label="Professional qualification"
              required={role === "INDEPENDENT_ASSESSOR"}
              placeholder="e.g. B.Sc. Mechanical Engineering / Certified Loss Adjuster"
              value={professionalQualification}
              onChange={(event) => setProfessionalQualification(event.target.value)}
            />
            <TextInput
              label="Professional license / certificate number (optional)"
              placeholder="e.g. NBE-ASS-2026-041"
              value={professionalLicenseNumber}
              onChange={(event) => setProfessionalLicenseNumber(event.target.value)}
            />
            <SelectDropdown
              label="Role"
              value={role}
              options={[
                { value: "INDEPENDENT_ASSESSOR", label: "Independent Assessor" },
                { value: "ASSESSOR_ADMIN", label: "Firm Administrator" },
              ]}
              onChange={(event) =>
                setRole(
                  event.target.value as "INDEPENDENT_ASSESSOR" | "ASSESSOR_ADMIN"
                )
              }
            />
            <div className="md:col-span-2">
              <Button type="submit" variant="primary" loading={saving}>
                Add staff member
              </Button>
            </div>
          </form>
        ) : null}

        {loading ? (
          <PageLoader label="Loading firm staff..." />
        ) : staff.length === 0 ? (
          <EmptyState
            title="No staff members"
            description="Add independent assessors so incoming instructions can be assigned."
          />
        ) : (
          <div className={`${panel} divide-y divide-navy/10`}>
            {staff.map((member) => (
              <div
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm"
              >
                <div>
                  <p className="font-medium text-midnight">
                    {member.firstName} {member.lastName}
                    {member.employeeId ? ` · ${member.employeeId}` : ""}
                  </p>
                  <p className="text-xs text-navy/65">
                    {[member.email, member.phone, member.jobTitle]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={member.status} showDot />
                  {canManage ? (
                    member.status === "ACTIVE" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setFirmStaffStatus(member.id, "SUSPENDED")
                            .then(reload)
                            .catch((caught) => setError(nestErrorMessage(caught)))
                        }
                      >
                        Suspend
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setFirmStaffStatus(member.id, "ACTIVE")
                            .then(reload)
                            .catch((caught) => setError(nestErrorMessage(caught)))
                        }
                      >
                        Activate
                      </Button>
                    )
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AssessorGuard>
  );
}
