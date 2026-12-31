"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { FileText, UploadCloud, X } from "lucide-react";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import {
  AlertBanner,
  Button,
  PasswordInput,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";
import {
  nestRegisterPoliceOrganization,
  publicErrorMessage,
} from "@/app/lib/public-api";
import { redirect } from "next/navigation";

function isValidEthiopianPhone(value: string): boolean {
  return /^\+251\d{9}$/.test(value.replace(/\s+/g, ""));
}

export default function PoliceOrganizationRegisterPage() {
  redirect("/police/login");

  const { showToast } = useToast();

  const [name, setName] = useState("");
  const [stationCode, setStationCode] = useState("");
  const [region, setRegion] = useState("Addis Ababa");
  const [city, setCity] = useState("Addis Ababa");
  const [subCityOrZone, setSubCityOrZone] = useState("");
  const [woreda, setWoreda] = useState("");
  const [address, setAddress] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");

  const [adminFirstName, setAdminFirstName] = useState("");
  const [adminLastName, setAdminLastName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [authDocFile, setAuthDocFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [submittedOrg, setSubmittedOrg] = useState<{
    name: string;
    stationCode: string;
    adminEmail: string;
  } | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submittingRef.current) return;
    setError(null);

    if (!isValidEthiopianPhone(contactPhone)) {
      setError("Official phone must be in +251 format (e.g. +251116000000).");
      return;
    }
    if (!isValidEthiopianPhone(adminPhone)) {
      setError("Administrator phone must be in +251 format (e.g. +251911223344).");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!authDocFile) {
      setError(
        "Upload the official authorization letter or appointment document (PDF, JPG, or PNG)."
      );
      return;
    }
    if (authDocFile.size > 3 * 1024 * 1024) {
      setError("Authorization document must be 3 MB or smaller.");
      return;
    }

    const mime: "image/jpeg" | "image/png" | "application/pdf" =
      authDocFile.type === "image/png"
        ? "image/png"
        : authDocFile.type === "application/pdf"
          ? "application/pdf"
          : "image/jpeg";

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          resolve(typeof reader.result === "string" ? reader.result : "");
        reader.onerror = () => reject(new Error("Unable to read selected file."));
        reader.readAsDataURL(authDocFile);
      });

      const result = await nestRegisterPoliceOrganization({
        name: name.trim(),
        ...(stationCode.trim()
          ? { stationCode: stationCode.trim().toUpperCase() }
          : {}),
        region: region.trim(),
        city: city.trim(),
        subCityOrZone: subCityOrZone.trim() || undefined,
        woreda: woreda.trim() || undefined,
        address: address.trim(),
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.replace(/\s+/g, ""),
        adminFirstName: adminFirstName.trim(),
        adminLastName: adminLastName.trim(),
        adminEmail: adminEmail.trim(),
        adminPhone: adminPhone.replace(/\s+/g, ""),
        password,
        authorizationDocFileName: authDocFile.name,
        authorizationDocMimeType: mime,
        authorizationDocBase64: base64,
      });

      showToast({
        type: "success",
        title: "Registration submitted (Pending)",
        message: "Platform Administrator will review your authorization letter.",
      });
      setSubmittedOrg({
        name: result.organization.name,
        stationCode: result.organization.stationCode,
        adminEmail: result.initialAdmin.email ?? adminEmail.trim(),
      });
    } catch (caught) {
      setError(
        publicErrorMessage(
          caught,
          "Unable to register the Traffic Police organization."
        )
      );
    } finally {
      setSubmitting(false);
      submittingRef.current = false;
    }
  }

  if (submittedOrg) {
    return (
      <AuthPageShell
        maxWidth="md"
        backHref="/police/login"
        backLabel="Go to Police Sign In"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-display text-2xl text-navy">
              Registration Submitted
            </h1>
            <StatusBadge status="PENDING" showDot />
          </div>
          <p className="text-sm text-navy/75">
            <strong>{submittedOrg!.name}</strong> (Code:{" "}
            <span className="font-mono">{submittedOrg!.stationCode}</span>) has been
            registered and is now <strong>Pending</strong> Platform Administrator
            approval.
          </p>
          <div className="rounded-xl border border-border bg-page p-4 text-sm text-navy/80 space-y-2">
            <p className="font-semibold text-midnight">What happens next:</p>
            <ol className="list-decimal space-y-1 pl-5">
              <li>
                Verify the administrator&apos;s email ({submittedOrg!.adminEmail}).
              </li>
              <li>
                The Platform Administrator reviews your uploaded authorization letter
                and approves or rejects the organization.
              </li>
              <li>
                Once approved, sign in at{" "}
                <Link href="/police/login" className="font-semibold text-primary underline">
                  Police Sign In
                </Link>{" "}
                to add police stations, invite officers, and manage permissions.
              </li>
            </ol>
          </div>
        </div>
      </AuthPageShell>
    );
  }

  return (
    <AuthPageShell
      maxWidth="lg"
      backHref="/police/login"
      backLabel="Back to Police Sign In"
    >
      <div className="space-y-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Traffic Police Registration
          </p>
          <h1 className="font-display text-2xl text-navy">
            Register Police Organization
          </h1>
          <p className="text-sm text-navy/65">
            Submit your organization details, administrator account, and official
            authorization letter. Platform Administrator approval is required before
            accessing accident or personal data.
          </p>
        </div>

        {error ? <AlertBanner type="error" message={error} /> : null}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-3 rounded-xl border border-border bg-page/60 p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-navy/70">
              1. Organization Details
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput
                label="Official Organization Name"
                required
                placeholder="Bole Traffic Police Division"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <TextInput
                label="Organization Code (optional)"
                placeholder="AA-BOLE-01"
                value={stationCode}
                onChange={(e) => setStationCode(e.target.value.toUpperCase())}
              />
              <TextInput
                label="Region"
                required
                placeholder="Addis Ababa"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
              />
              <TextInput
                label="City"
                required
                placeholder="Addis Ababa"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
              <TextInput
                label="Sub-city or Zone (optional)"
                placeholder="Bole Sub-City"
                value={subCityOrZone}
                onChange={(e) => setSubCityOrZone(e.target.value)}
              />
              <TextInput
                label="Woreda (optional)"
                placeholder="Woreda 03"
                value={woreda}
                onChange={(e) => setWoreda(e.target.value)}
              />
              <div className="sm:col-span-2">
                <TextInput
                  label="Office Address"
                  required
                  placeholder="Bole Road, near Atlas Junction"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
              <TextInput
                label="Official Email"
                type="email"
                required
                placeholder="office@police.gov.et"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
              />
              <TextInput
                label="Official Phone (+251)"
                required
                placeholder="+251116000000"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-page/60 p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-navy/70">
              2. Administrator Account
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput
                label="First Name"
                required
                value={adminFirstName}
                onChange={(e) => setAdminFirstName(e.target.value)}
              />
              <TextInput
                label="Last Name"
                required
                value={adminLastName}
                onChange={(e) => setAdminLastName(e.target.value)}
              />
              <TextInput
                label="Work Email"
                type="email"
                required
                placeholder="admin@police.gov.et"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
              />
              <TextInput
                label="Phone Number (+251)"
                required
                placeholder="+251911223344"
                value={adminPhone}
                onChange={(e) => setAdminPhone(e.target.value)}
              />
              <PasswordInput
                label="Password"
                required
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <PasswordInput
                label="Confirm Password"
                required
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-page/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-navy/80">
                  3. Authorization Letter / Appointment Document
                </h2>
              </div>
              <span className="rounded-full bg-danger/10 px-2.5 py-0.5 text-[11px] font-semibold text-danger">
                Required
              </span>
            </div>
            <p className="text-xs text-navy/65">
              Upload your official authorization letter or appointment document for Platform Administrator verification.
            </p>
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) setAuthDocFile(dropped);
              }}
              className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-navy/25 bg-white px-4 py-6 text-center transition hover:border-primary/60 hover:bg-primary/5"
            >
              <UploadCloud className="h-7 w-7 text-primary" />
              <span className="mt-2 text-sm font-semibold text-midnight">
                Choose file or drag it here
              </span>
              <span className="mt-1 text-xs text-navy/60">
                PDF, JPG, PNG · Maximum 3 MB
              </span>
              <input
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                onChange={(e) => setAuthDocFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </label>
            {authDocFile ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-success/30 bg-success/5 px-3 py-2 text-xs">
                <span className="truncate font-medium text-midnight">
                  {authDocFile!.name} ({Math.max(1, Math.round(authDocFile!.size / 1024))} KB)
                </span>
                <button
                  type="button"
                  onClick={() => setAuthDocFile(null)}
                  className="inline-flex items-center gap-1 font-semibold text-danger hover:underline"
                >
                  <X className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
            ) : null}
          </div>

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            loading={submitting}
          >
            Register Police Organization
          </Button>
        </form>

        <p className="text-center text-xs text-navy/60">
          Already approved?{" "}
          <Link
            href="/police/login"
            className="font-semibold text-primary hover:underline"
          >
            Sign in to Police Organization
          </Link>
        </p>
      </div>
    </AuthPageShell>
  );
}
