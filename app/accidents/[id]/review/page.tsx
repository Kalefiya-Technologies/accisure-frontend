"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { AccidentDetailShell } from "@/app/accidents/_components/AccidentDetailShell";
import { accidentStatusNeedsNote } from "@/app/accidents/accident-list-core";
import {
  AlertBanner,
  Button,
  SelectDropdown,
  TextArea,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { accidentStatusOptionsFrom } from "@/app/lib/insurance-ops-core";
import type { AccidentStatus } from "@/app/lib/insurance-ops-types";

export default function AccidentReviewPage() {
  const { id } = useParams<{ id: string }>();
  const { currentUser, effectivePermissions } = useAuth();
  const { state, setAccidentStatus } = useInsuranceOps();
  const { showToast } = useToast();
  const accident = state.accidents.find((entry) => entry.id === id);
  const nextStatuses = accident
    ? accidentStatusOptionsFrom(accident.status)
    : [];
  const [status, setStatus] = useState<AccidentStatus | "">(
    nextStatuses[0] ?? ""
  );
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const noteRequired =
    !!accident && !!status && accidentStatusNeedsNote(accident.status, status);

  async function handleSubmit() {
    setError(null);
    if (!currentUser || !accident) return;
    if (!status) {
      setError("Select the next accident status.");
      return;
    }
    if (noteRequired && !note.trim()) {
      setError("Add a review note for this status change.");
      return;
    }
    setSaving(true);
    const result = await setAccidentStatus(
      {
        accountId: currentUser.id,
        name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
        permissions: effectivePermissions,
      },
      accident.id,
      status,
      note
    );
    setSaving(false);
    if (!result.ok) {
      setError(result.error ?? "Unable to update accident status.");
      return;
    }
    showToast({
      type: "success",
      title: "Accident reviewed",
      message: `Status is now ${status}.`,
    });
    setNote("");
    setStatus(accidentStatusOptionsFrom(status)[0] ?? "");
  }

  return (
    <AccidentDetailShell accidentId={id}>
      {accident ? (
        <section className={`${panel} space-y-4 p-5`}>
          <h2 className="text-base font-semibold text-midnight">
            Review accident
          </h2>
          <p className="text-sm text-navy/70">
            Verify the report, request more information, mark it Reviewed, or
            close the record. A Reviewed accident can later be used to register
            a claim.
          </p>
          {error ? <AlertBanner type="error" message={error} /> : null}
          {nextStatuses.length === 0 ? (
            <AlertBanner
              type="info"
              message="This accident is closed and cannot change status."
            />
          ) : (
            <>
              <SelectDropdown
                label="Next status"
                value={status}
                options={nextStatuses.map((value) => ({
                  value,
                  label: value,
                }))}
                onChange={(event) =>
                  setStatus(event.target.value as AccidentStatus)
                }
              />
              <TextArea
                label={noteRequired ? "Review note (required)" : "Review note"}
                rows={4}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
              <Button
                variant="primary"
                loading={saving}
                onClick={() => void handleSubmit()}
              >
                Save review
              </Button>
            </>
          )}
        </section>
      ) : null}
    </AccidentDetailShell>
  );
}
