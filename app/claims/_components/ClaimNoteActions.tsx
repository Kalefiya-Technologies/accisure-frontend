"use client";

import { useState, type ReactNode } from "react";
import {
  AlertBanner,
  Button,
  SelectDropdown,
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import type { OpsActionResult } from "@/app/lib/insurance-ops-types";

export function ClaimNoteActions({
  title,
  description,
  readOnlyMessage,
  actions,
  extraFields,
}: {
  title: string;
  description?: string;
  readOnlyMessage?: string | null;
  extraFields?: ReactNode;
  actions: {
    label: string;
    run: (note: string) => OpsActionResult | Promise<OpsActionResult>;
  }[];
}) {
  const { showToast } = useToast();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (readOnlyMessage) {
    return (
      <AlertBanner type="info" title={title} message={readOnlyMessage} />
    );
  }

  return (
    <section className={`${panel} space-y-4 p-5`}>
      <div>
        <h2 className="text-lg font-semibold text-midnight">{title}</h2>
        {description ? (
          <p className="mt-1 text-sm text-navy/70">{description}</p>
        ) : null}
      </div>
      {error && (
        <AlertBanner
          type="error"
          title="Action could not be completed"
          message={error}
        />
      )}
      {extraFields}
      <TextArea
        label="Note"
        required
        rows={4}
        value={note}
        onChange={(event) => {
          setNote(event.target.value);
          setError(null);
        }}
      />
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => (
          <Button
            key={action.label}
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => {
              if (busy) return;
              void (async () => {
                setBusy(true);
                const result = await action.run(note);
                if (!result.ok) {
                  setError(result.error);
                  setBusy(false);
                  return;
                }
                showToast({
                  type: "success",
                  title: "Claim updated",
                  message: action.label,
                });
                setBusy(false);
              })();
            }}
          >
            {action.label}
          </Button>
        ))}
      </div>
    </section>
  );
}
