"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CloudUpload, FileCheck2, FileText, X } from "lucide-react";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import {
  AlertBanner,
  Button,
  PasswordInput,
  TextInput,
  useToast,
} from "@/app/components/ui";
import {
  isBackendAuthConfigured,
  nestLogin,
} from "@/app/lib/backend-auth";
import {
  GARAGE_SERVICE_CATEGORIES,
  registerGarageSupplier,
  uploadOwnGarageSupplierDocument,
  type NestSupplierDocType,
} from "@/app/lib/garages-api";

const MAX_DOC_BYTES = 5 * 1024 * 1024;
const ALLOWED_DOC_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function DocumentUploadCard({
  title,
  description,
  icon = "check",
  file,
  onFileChange,
  onInvalidFile,
}: {
  title: string;
  description: string;
  icon?: "text" | "check";
  file: File | null;
  onFileChange: (next: File | null) => void;
  onInvalidFile: (message: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  function acceptFile(candidate: File | undefined) {
    if (!candidate) return;
    const ext = candidate.name.split(".").pop()?.toLowerCase() ?? "";
    const validType =
      ALLOWED_DOC_TYPES.has(candidate.type) || ["pdf", "jpg", "jpeg", "png"].includes(ext);
    if (!validType) {
      onInvalidFile(`${title}: upload a PDF, JPG, or PNG file.`);
      return;
    }
    if (candidate.size > MAX_DOC_BYTES) {
      onInvalidFile(`${title}: file must be 5 MB or smaller.`);
      return;
    }
    onFileChange(candidate);
  }

  const HeaderIcon = icon === "text" ? FileText : FileCheck2;

  return (
    <div className="space-y-3 rounded-xl border border-navy/15 bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <HeaderIcon className="h-4 w-4 shrink-0 text-navy/80" />
            <span className="text-sm font-semibold text-navy">{title}</span>
          </div>
          <p className="text-xs text-navy/65">{description}</p>
        </div>
        <span className="shrink-0 rounded-full border border-error/30 bg-error/10 px-2.5 py-0.5 text-[11px] font-semibold text-error">
          Required
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        className="hidden"
        onChange={(event) => {
          acceptFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />

      {file ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-success/35 bg-success/10 px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-navy">{file.name}</p>
            <p className="text-[11px] text-navy/60">{formatBytes(file.size)}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Replace
            </button>
            <button
              type="button"
              aria-label={`Remove ${title}`}
              onClick={() => onFileChange(null)}
              className="rounded-md p-1 text-navy/60 hover:bg-navy/10 hover:text-navy"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            acceptFile(event.dataTransfer.files?.[0]);
          }}
          className={`flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed px-4 py-6 text-center transition ${
            dragging
              ? "border-primary bg-primary/5"
              : "border-navy/25 bg-page/40 hover:border-primary/60 hover:bg-page/70"
          }`}
        >
          <CloudUpload className="h-5 w-5 text-navy/70" />
          <span className="text-sm font-semibold text-navy">Choose file or drag it here</span>
          <span className="text-xs text-navy/55">PDF, JPG, PNG · Maximum 5 MB</span>
        </button>
      )}
    </div>
  );
}

export default function GarageSupplierRegisterPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    businessName: "",
    commercialRegistrationNumber: "",
    licenceNumber: "",
    licenceExpiryDate: "",
    tinNumber: "",
    address: "",
    woreda: "",
    city: "",
    region: "",
    contactPersonName: "",
    email: "",
    phone: "",
    password: "",
  });
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [commercialRegFile, setCommercialRegFile] = useState<File | null>(null);
  const [licenceFile, setLicenceFile] = useState<File | null>(null);
  const [tinFile, setTinFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function toggleService(category: string) {
    setSelectedServices((prev) =>
      prev.includes(category) ? prev.filter((item) => item !== category) : [...prev, category]
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!isBackendAuthConfigured()) {
      setError("Authentication API is not configured.");
      return;
    }
    if (selectedServices.length === 0) {
      setError("Select at least one repair service category.");
      return;
    }
    if (!commercialRegFile || !licenceFile || !tinFile) {
      setError(
        "Upload all three required documents: Commercial Registration Certificate, Trade Licence, and TIN Certificate."
      );
      return;
    }
    setSubmitting(true);
    try {
      const email = form.email.trim().toLowerCase();
      await registerGarageSupplier({
        businessName: form.businessName.trim(),
        commercialRegistrationNumber: form.commercialRegistrationNumber.trim(),
        licenceNumber: form.licenceNumber.trim(),
        licenceExpiryDate: form.licenceExpiryDate,
        tinNumber: form.tinNumber.trim(),
        address: form.address.trim(),
        woreda: form.woreda.trim(),
        city: form.city.trim(),
        region: form.region.trim(),
        serviceCategories: selectedServices.join(", "),
        contactPersonName: form.contactPersonName.trim(),
        email,
        phone: form.phone.trim(),
        password: form.password,
      });

      const outcome = await nestLogin("GARAGE", email, form.password);
      if (outcome.kind === "mfa") {
        showToast({
          type: "success",
          title: "Account created",
          message: "Please sign in on the Garage Portal to upload your documents and continue.",
        });
        router.push("/garage/login");
        return;
      }

      const uploads: Array<{ file: File; docType: NestSupplierDocType; expiryDate?: string }> = [
        { file: commercialRegFile, docType: "COMMERCIAL_REGISTRATION" },
        { file: licenceFile, docType: "TRADE_LICENCE", expiryDate: form.licenceExpiryDate || undefined },
        { file: tinFile, docType: "TIN_CERTIFICATE" },
      ];
      const failedUploads: string[] = [];
      for (const item of uploads) {
        try {
          await uploadOwnGarageSupplierDocument(
            item.file,
            item.docType,
            item.expiryDate,
            outcome.tokens.accessToken
          );
        } catch {
          failedUploads.push(item.file.name);
        }
      }

      showToast({
        type: failedUploads.length > 0 ? "warning" : "success",
        title: "Account created — please sign in",
        message:
          failedUploads.length > 0
            ? `Could not upload: ${failedUploads.join(", ")}. Sign in and re-upload from Garage Profile.`
            : "Your documents were submitted for verification. Sign in to access your Garage Portal.",
      });
      router.push("/garage/login");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not register garage supplier account."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthPageShell maxWidth="lg" backHref="/garage/login" backLabel="Back to Garage Sign In">
      <div className="space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Garage Supplier Registration Portal
          </p>
          <h1 className="font-display text-2xl text-navy">
            Register your garage on AcciSure
          </h1>
          <p className="text-sm text-navy/65">
            Create one active supplier account. No insurer approval is granted automatically — each insurance company independently reviews your business documents, location, and repair capabilities.
          </p>
        </div>

        {error ? <AlertBanner type="error" message={error} /> : null}

        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <TextInput
              label="Legal Business Name"
              required
              value={form.businessName}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, businessName: event.target.value }))
              }
            />
          </div>
          <TextInput
            label="TIN"
            required
            value={form.tinNumber}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, tinNumber: event.target.value }))
            }
          />
          <TextInput
            label="Commercial Registration Number"
            required
            value={form.commercialRegistrationNumber}
            onChange={(event) =>
              setForm((prev) => ({
                ...prev,
                commercialRegistrationNumber: event.target.value,
              }))
            }
          />
          <TextInput
            label="Trade Licence Number"
            required
            value={form.licenceNumber}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, licenceNumber: event.target.value }))
            }
          />
          <TextInput
            label="Trade Licence Expiry Date"
            type="date"
            required
            value={form.licenceExpiryDate}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, licenceExpiryDate: event.target.value }))
            }
          />
          <TextInput
            label="Owner / Manager Name"
            required
            value={form.contactPersonName}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, contactPersonName: event.target.value }))
            }
          />
          <TextInput
            label="Business Phone (+251... or 09...)"
            required
            value={form.phone}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, phone: event.target.value }))
            }
          />
          <TextInput
            label="Official Email"
            type="email"
            required
            value={form.email}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, email: event.target.value }))
            }
          />
          <PasswordInput
            label="Create password"
            required
            value={form.password}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, password: event.target.value }))
            }
          />
          <TextInput
            label="Region"
            required
            value={form.region}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, region: event.target.value }))
            }
          />
          <TextInput
            label="City"
            required
            value={form.city}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, city: event.target.value }))
            }
          />
          <TextInput
            label="Woreda"
            required
            value={form.woreda}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, woreda: event.target.value }))
            }
          />
          <TextInput
            label="Specific Address"
            required
            value={form.address}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, address: event.target.value }))
            }
          />

          <div className="space-y-2 border-t border-navy/10 pt-3 sm:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-navy/60">
              Services Offered (select at least one)
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              {GARAGE_SERVICE_CATEGORIES.map((category) => (
                <label
                  key={category}
                  className="flex cursor-pointer items-center gap-2 rounded-md border border-navy/15 px-2.5 py-1.5 text-xs text-navy hover:bg-page"
                >
                  <input
                    type="checkbox"
                    checked={selectedServices.includes(category)}
                    onChange={() => toggleService(category)}
                  />
                  <span>{category}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-3 border-t border-navy/10 pt-3 sm:col-span-2">
            <DocumentUploadCard
              title="Commercial Registration Certificate"
              description="Upload the official certificate showing your business name and registration number."
              icon="text"
              file={commercialRegFile}
              onFileChange={setCommercialRegFile}
              onInvalidFile={(message) => setError(message)}
            />
            <DocumentUploadCard
              title="Current Trade Licence"
              description="Upload your valid business trade licence."
              icon="check"
              file={licenceFile}
              onFileChange={setLicenceFile}
              onInvalidFile={(message) => setError(message)}
            />
            <DocumentUploadCard
              title="TIN Certificate"
              description="Upload your official Tax Identification Number certificate."
              icon="check"
              file={tinFile}
              onFileChange={setTinFile}
              onInvalidFile={(message) => setError(message)}
            />
          </div>

          <div className="sm:col-span-2">
            <Button type="submit" variant="primary" className="w-full" loading={submitting}>
              Create Garage Supplier Account
            </Button>
          </div>
        </form>

        <p className="text-center text-xs text-navy/60">
          Already registered?{" "}
          <Link href="/garage/login" className="font-semibold text-primary hover:underline">
            Sign in to Garage Portal
          </Link>
        </p>
      </div>
    </AuthPageShell>
  );
}
