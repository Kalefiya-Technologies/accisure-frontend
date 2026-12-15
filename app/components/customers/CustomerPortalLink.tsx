"use client";

import { type FormEvent, useState } from "react";
import { Link2, Unlink } from "lucide-react";
import {
  AlertBanner,
  Button,
  ConfirmDialog,
  TextInput,
} from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import type { Customer } from "@/app/lib/insurance-ops-types";

type PortalMatch = {
  id: string;
  email: string;
};

const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function CustomerPortalLink({ customer }: { customer: Customer }) {
  const {
    currentUser,
    effectivePermissions,
    findVehicleOwnerByEmail,
    hasPermission,
  } = useAuth();
  const { apiMode, linkPortalAccount, unlinkPortalAccount } = useInsuranceOps();
  const [email, setEmail] = useState("");
  const [match, setMatch] = useState<PortalMatch | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [confirmingUnlink, setConfirmingUnlink] = useState(false);
  const canEdit = hasPermission("customer:edit");

  const actor = currentUser
    ? {
        accountId: currentUser.id,
        name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
        permissions: effectivePermissions,
      }
    : null;

  function findAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setMatch(null);

    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) {
      setError("Enter the customer email address.");
      return;
    }
    if (normalizedEmail !== normalizeEmail(customer.email)) {
      setError("Portal account email must match the customer email.");
      return;
    }
    if (apiMode) {
      setMatch({ id: "", email: normalizedEmail });
      return;
    }

    const account = findVehicleOwnerByEmail(normalizedEmail);
    if (
      !account ||
      normalizeEmail(account.email) !== normalizeEmail(customer.email)
    ) {
      setError(
        "No Vehicle Owner portal account matches the customer email."
      );
      return;
    }
    setMatch(account);
  }

  async function linkAccount() {
    if (!match || !actor) {
      setError("You must be signed in to link a portal account.");
      return;
    }
    const result = await linkPortalAccount(actor, customer.id, {
      ...match,
      role: "Vehicle Owner",
    });
    if (!result.ok) {
      setError(result.error ?? "Unable to link the portal account.");
      return;
    }
    setError("");
    setMatch(null);
    setEmail("");
    setMessage("Portal account linked.");
  }

  async function unlinkAccount() {
    if (!actor) {
      setError("You must be signed in to unlink a portal account.");
      setConfirmingUnlink(false);
      return;
    }
    setConfirmingUnlink(false);
    const result = await unlinkPortalAccount(actor, customer.id);
    if (!result.ok) {
      setError(result.error ?? "Unable to unlink the portal account.");
      return;
    }
    setError("");
    setMessage("Portal account unlinked. Both records were preserved.");
  }

  return (
    <div
      className="mt-5 border-t border-border pt-5"
      aria-labelledby="portal-account-heading"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3
            id="portal-account-heading"
            className="text-sm font-semibold text-midnight"
          >
            Portal account
          </h3>
          {customer.linkedAccountId ? (
            <p className="mt-1 text-sm text-navy/70">
              Linked to account{" "}
              <span className="font-mono text-sm font-semibold text-primary">
                {customer.linkedAccountId}
              </span>
            </p>
          ) : (
            <p className="mt-1 text-sm text-navy/70">
              No portal account is linked to this customer.
            </p>
          )}
        </div>
        {canEdit && customer.linkedAccountId && (
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Unlink className="h-4 w-4" />}
            onClick={() => {
              setError("");
              setMessage("");
              setConfirmingUnlink(true);
            }}
          >
            Unlink account
          </Button>
        )}
      </div>

      {error && (
        <div className="mt-4">
          <AlertBanner type="error" message={error} />
        </div>
      )}
      {message && (
        <div className="mt-4">
          <AlertBanner type="success" message={message} />
        </div>
      )}

      {canEdit && !customer.linkedAccountId && (
        <form
          className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
          onSubmit={findAccount}
        >
          <TextInput
            type="email"
            label="Vehicle Owner email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setMatch(null);
              setError("");
              setMessage("");
            }}
            placeholder={customer.email}
            autoComplete="off"
          />
          <Button type="submit" variant="outline">
            Find account
          </Button>
        </form>
      )}

      {canEdit && !customer.linkedAccountId && match && (
        <div className="mt-4 flex flex-col gap-3 rounded-md border border-success/30 bg-success/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-midnight">
              {apiMode ? "Ready to link" : "Vehicle Owner account found"}
            </p>
            <p className="mt-0.5 text-sm text-navy/75">{match.email}</p>
          </div>
          <Button
            variant="success"
            size="sm"
            leftIcon={<Link2 className="h-4 w-4" />}
            onClick={linkAccount}
          >
            Link portal account
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={confirmingUnlink}
        title="Unlink portal account?"
        description="This removes only the link. The customer and portal account records will both be preserved."
        confirmLabel="Confirm unlink"
        intent="warning"
        onConfirm={unlinkAccount}
        onCancel={() => setConfirmingUnlink(false)}
      />
    </div>
  );
}
