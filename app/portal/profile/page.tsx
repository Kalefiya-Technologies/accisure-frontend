"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertBanner,
  Button,
  PageHeader,
  PageLoader,
  PasswordInput,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { loadBackendTokens } from "@/app/lib/backend-session";
import { isCustomerApiSession, nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  changePortalPassword,
  fetchCustomerPortalDashboard,
  listPortalDocuments,
  updatePortalProfile,
  uploadPortalForm,
  type PortalCustomerDocument,
  type PortalDashboardPayload,
} from "@/app/lib/portal-api";

export default function PortalProfilePage() {
  const router = useRouter();
  const { logout } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<PortalDashboardPayload | null>(null);
  const [documents, setDocuments] = useState<PortalCustomerDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [purpose, setPurpose] = useState("National ID");
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    if (!isCustomerApiSession() || loadBackendTokens()?.portal !== "CUSTOMER") {
      router.replace("/portal/login");
      return;
    }
    fetchCustomerPortalDashboard()
      .then(async (payload) => {
        setData(payload);
        setPhone(payload.profile.phone ?? "");
        if (payload.customers[0]) {
          setDocuments(await listPortalDocuments(payload.customers[0].id));
        }
      })
      .catch((cause) => setError(nestErrorMessage(cause)))
      .finally(() => setLoading(false));
  }, [router]);

  async function handlePhone(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const saved = await updatePortalProfile(phone.trim());
      if (saved.phoneVerificationRequired) {
        showToast({
          type: "info",
          title: "Verify your new phone",
          message: "A new SMS code was sent. Confirm it to keep the account active.",
        });
        router.push("/portal/verify");
        return;
      }
      showToast({ type: "success", title: "Profile updated", message: "Phone number unchanged." });
    } catch (cause) {
      setError(nestErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function handlePassword(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await changePortalPassword({ currentPassword, newPassword });
      showToast({
        type: "success",
        title: "Password changed",
        message: "Sign in again with your new password.",
      });
      logout();
      router.push("/portal/login");
    } catch (cause) {
      setError(nestErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function handleDocument(event: React.FormEvent) {
    event.preventDefault();
    const customerId = data?.customers[0]?.id;
    if (!customerId || !file) {
      setError("Choose a file to upload.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("purpose", purpose);
      await uploadPortalForm(`/api/v1/portal/customers/${customerId}/documents`, form);
      setDocuments(await listPortalDocuments(customerId));
      setFile(null);
      showToast({ type: "success", title: "Document uploaded", message: file.name });
    } catch (cause) {
      setError(nestErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <PageLoader label="Loading profile..." />;

  return (
    <div className="min-h-screen bg-page px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader
          title="Profile"
          description={data ? data.profile.email : "Manage your vehicle-owner account"}
          actions={
            <Link
              href="/portal"
              className="rounded-md border border-border px-3 py-1.5 text-xs font-semibold text-navy hover:bg-card"
            >
              Back to portal
            </Link>
          }
        />
        {error ? <AlertBanner type="error" message={error} /> : null}

        <form onSubmit={handlePhone} className={`${panel} space-y-4 p-5`}>
          <h2 className="text-sm font-semibold text-navy">Phone number</h2>
          <TextInput
            label="Mobile phone"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="+251911555010"
          />
          <Button type="submit" variant="primary" loading={busy}>
            Update phone
          </Button>
        </form>

        <form onSubmit={handlePassword} className={`${panel} space-y-4 p-5`}>
          <h2 className="text-sm font-semibold text-navy">Password</h2>
          <PasswordInput
            label="Current password"
            required
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
          <PasswordInput
            label="New password"
            required
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
          <Button type="submit" variant="outline" loading={busy}>
            Change password
          </Button>
        </form>

        <section className={`${panel} space-y-3 p-5`}>
          <h2 className="text-sm font-semibold text-navy">Identity documents</h2>
          {documents.length === 0 ? (
            <p className="text-xs text-navy/55">No documents uploaded yet.</p>
          ) : (
            documents.map((document) => (
              <p key={document.id} className="text-xs text-navy/75">
                {document.fileName} · {document.purpose}
              </p>
            ))
          )}
          <form onSubmit={handleDocument} className="space-y-3 border-t border-border pt-3">
            <TextInput
              label="Purpose"
              value={purpose}
              onChange={(event) => setPurpose(event.target.value)}
            />
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="block w-full text-xs"
            />
            <Button type="submit" variant="outline" size="sm" loading={busy}>
              Upload document
            </Button>
          </form>
        </section>
      </div>
    </div>
  );
}
