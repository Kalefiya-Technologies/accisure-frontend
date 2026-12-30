"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertBanner,
  Button,
  SelectDropdown,
  StatusBadge,
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { isCompanyApiSession, nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  EXTERNAL_ASSESSMENT_SCOPES,
  instructCompanyAssessor,
  listCompanyActiveAssessorFirms,
  listCompanyAssessorAssignments,
  scopeLabel,
  statusLabel,
  type AssessorOrganization,
  type ExternalAssessmentRecord,
  type ExternalAssessmentScope,
} from "@/app/lib/assessor-api";

export function CompanyAssessorSection({
  accidentId,
  claimId,
}: {
  accidentId?: string;
  claimId?: string;
}) {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canView = hasPermission("assessor:view");
  const canInstruct = hasPermission("assessor:instruct");

  const [firms, setFirms] = useState<AssessorOrganization[]>([]);
  const [assignments, setAssignments] = useState<ExternalAssessmentRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [firmId, setFirmId] = useState("");
  const [scope, setScope] = useState<ExternalAssessmentScope>(
    claimId ? "DAMAGE_VALUATION" : "ACCIDENT_INVESTIGATION"
  );
  const [instructionNotes, setInstructionNotes] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const activeSession = isCompanyApiSession();

  async function reload() {
    if (!activeSession || (!canView && !canInstruct)) return;
    try {
      const [rows, firmRows] = await Promise.all([
        listCompanyAssessorAssignments({
          ...(claimId ? { claimId } : { accidentId }),
        }),
        canInstruct
          ? listCompanyActiveAssessorFirms()
          : Promise.resolve([] as AssessorOrganization[]),
      ]);
      setAssignments(rows);
      setFirms(firmRows);
      if (firmRows.length > 0) {
        setFirmId((prev) => prev || firmRows[0].id);
      }
    } catch (caught) {
      setError(nestErrorMessage(caught));
    }
  }

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accidentId, claimId, canView, canInstruct]);

  if (!activeSession || (!canView && !canInstruct)) return null;

  async function handleInstruct(event: React.FormEvent) {
    event.preventDefault();
    if (!firmId) {
      setError("Select a licensed independent assessor firm.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const created = await instructCompanyAssessor({
        assessorOrganizationId: firmId,
        ...(accidentId ? { accidentId } : {}),
        ...(claimId ? { claimId } : {}),
        scope,
        instructionNotes,
        inspectionContactName: contactName,
        inspectionContactPhone: contactPhone,
      });
      setInstructionNotes("");
      setContactName("");
      setContactPhone("");
      setShowForm(false);
      showToast({
        type: "success",
        title: "Assessor firm instructed",
        message: `${created.referenceNumber} sent to ${created.assessorFirmName}.`,
      });
      await reload();
    } catch (caught) {
      setError(nestErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className={`${panel} space-y-4 p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-midnight">
            External independent loss assessors
          </h2>
          <p className="text-xs text-navy/65">
            Instruct a licensed third-party assessor firm using a privacy-scoped case
            snapshot (no policy pricing, reserves, or internal surveyor notes are
            shared).
          </p>
        </div>
        {canInstruct ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowForm((prev) => !prev)}
          >
            {showForm ? "Close form" : "Instruct independent assessor"}
          </Button>
        ) : null}
      </div>

      {error ? <AlertBanner type="error" message={error} /> : null}

      {canInstruct && showForm ? (
        <form
          onSubmit={handleInstruct}
          className="grid gap-3 rounded-md border border-navy/10 bg-mist/40 p-4 md:grid-cols-2"
        >
          <SelectDropdown
            label="Licensed assessor firm"
            value={firmId}
            options={[
              {
                value: "",
                label:
                  firms.length > 0
                    ? "Select assessor firm"
                    : "No active assessor firms registered",
              },
              ...firms.map((firm) => ({
                value: firm.id,
                label: `${firm.firmName} (${firm.licenseNumber})`,
              })),
            ]}
            onChange={(event) => setFirmId(event.target.value)}
          />
          <SelectDropdown
            label="Assessment scope"
            value={scope}
            options={EXTERNAL_ASSESSMENT_SCOPES}
            onChange={(event) =>
              setScope(event.target.value as ExternalAssessmentScope)
            }
          />
          <TextInput
            label="Inspection contact name (optional)"
            value={contactName}
            onChange={(event) => setContactName(event.target.value)}
          />
          <TextInput
            label="Inspection contact phone (optional)"
            value={contactPhone}
            onChange={(event) => setContactPhone(event.target.value)}
          />
          <TextArea
            className="md:col-span-2"
            label="Instructions to assessor firm (min 10 characters)"
            required
            value={instructionNotes}
            onChange={(event) => setInstructionNotes(event.target.value)}
            placeholder="Specify what to inspect, verify, or value..."
          />
          <div className="md:col-span-2 flex gap-2">
            <Button type="submit" variant="primary" loading={submitting}>
              Send instruction
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      {assignments.length === 0 ? (
        <p className="text-sm text-navy/65">
          No external independent assessors instructed on this record yet.
        </p>
      ) : (
        <div className="divide-y divide-navy/10">
          {assignments.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
            >
              <div className="space-y-0.5">
                <p className="font-medium text-midnight">
                  <span className="font-mono text-xs text-primary">
                    {item.referenceNumber}
                  </span>{" "}
                  · {item.assessorFirmName} · {scopeLabel(item.scope)}
                </p>
                {item.reportVisible && item.report ? (
                  <p className="text-xs text-navy/75">
                    Severity: {item.report.damageSeverity ?? "—"}
                    {item.report.estimatedLossAmount !== null
                      ? ` · Est. Loss: ETB ${item.report.estimatedLossAmount.toLocaleString()}`
                      : ""}
                    {item.report.recommendedAction
                      ? ` · Rec: ${item.report.recommendedAction}`
                      : ""}
                  </p>
                ) : (
                  <p className="text-xs text-navy/60">
                    Report pending submission by assessor firm.
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={statusLabel(item.status)} showDot />
                <Link
                  href={`/assessors/${item.id}`}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Open
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
