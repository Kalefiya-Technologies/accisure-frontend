"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import { AlertBanner, Button, PasswordInput, useToast } from "@/app/components/ui";
import {
  decodeAccessToken,
  loadBackendTokens,
  mapNestRolesToFrontend,
  redirectForBackendPortal,
  saveBackendTokens,
  backendTokensRemembered,
} from "@/app/lib/backend-session";
import { nestChangePassword, nestErrorMessage } from "@/app/lib/nest-fetch";

export default function ChangePasswordPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("Choose a new password that is different from the temporary password.");
      return;
    }
    if (confirmPassword !== newPassword) {
      setError("The new passwords do not match.");
      return;
    }
    const session = loadBackendTokens();
    if (!session) {
      router.replace("/login");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const tokens = await nestChangePassword(currentPassword, newPassword);
      saveBackendTokens(tokens, session.portal, backendTokensRemembered());
      const claims = decodeAccessToken(tokens.accessToken);
      const roles = mapNestRolesToFrontend(claims?.roles ?? []);
      showToast({
        type: "success",
        title: "Password updated",
        message: "Your new password is active. Opening your dashboard.",
      });
      router.replace(
        redirectForBackendPortal(claims?.portal ?? session.portal, roles),
      );
    } catch (caught) {
      setError(nestErrorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AuthPageShell
      headerLabel="Change password"
      backHref="/login"
      backLabel="Sign in"
      maxWidth="sm"
    >
      <div className="space-y-4">
        <h1 className="text-xl font-bold text-midnight">Change your temporary password</h1>
        <p className="text-sm text-navy/75">
          Sign-in used a temporary password. Choose a new password to open your dashboard.
        </p>
        {error && <AlertBanner type="error" message={error} />}
        <form onSubmit={handleSubmit} className="space-y-4">
          <PasswordInput
            label="Temporary password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            autoComplete="current-password"
            required
          />
          <PasswordInput
            label="New password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            autoComplete="new-password"
            required
          />
          <PasswordInput
            label="Confirm new password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            autoComplete="new-password"
            required
          />
          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={saving}
            leftIcon={<KeyRound className="h-4 w-4" />}
          >
            Save and continue
          </Button>
        </form>
      </div>
    </AuthPageShell>
  );
}
