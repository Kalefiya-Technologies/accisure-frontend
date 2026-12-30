"use client";

import { FormEvent, useEffect, useState, useSyncExternalStore } from "react";
import {
  Button,
  PageHeader,
  SelectDropdown,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import {
  GARAGE_SERVICE_CATEGORIES,
  analyzeOwnGarageSupplierDocument,
  downloadOwnGarageSupplierDocument,
  downloadOwnGarageSupplierDocumentById,
  formatEnumLabel,
  triggerBlobDownload,
  updateOwnGarageSupplier,
  uploadOwnGarageSupplierDocument,
  type NestSupplierDocType,
} from "@/app/lib/garages-api";
import { MapPin } from "lucide-react";
import { OpenStreetMapView } from "@/app/components/map/OpenStreetMapView";
import { normalizeEthiopianPhone } from "@/app/lib/auth-core";
import { formatCoord, type MapPoint } from "@/app/lib/openstreet-map";
import { DocumentVerificationStages } from "../_components/DocumentVerificationStages";

const ETHIOPIAN_REGIONS: Record<string, string[]> = {
  "Addis Ababa": [
    "Addis Ketema",
    "Akaky Kaliti",
    "Arada",
    "Bole",
    "Gullele",
    "Kirkos",
    "Kolfe Keranio",
    "Lemi Kura",
    "Lideta",
    "Nifas Silk-Lafto",
    "Yeka",
  ],
  "Afar": ["Semera", "Logiya", "Awash", "Asayita"],
  "Amhara": ["Bahir Dar", "Gondar", "Dessie", "Debre Birhan", "Debre Markos", "Kombolcha", "Woldia"],
  "Benishangul-Gumuz": ["Assosa", "Metekel", "Kamashi"],
  "Central Ethiopia": ["Hossana", "Wolkite", "Butajira", "Werabe"],
  "Dire Dawa": ["Dire Dawa"],
  "Gambela": ["Gambela"],
  "Harari": ["Harar"],
  "Oromia": ["Adama", "Bishoftu", "Jimma", "Shashamane", "Nekemte", "Ambo", "Sebeta", "Bale Robe", "Assela", "Burayu"],
  "Sidama": ["Hawassa", "Yirgalem", "Aleta Wondo"],
  "Somali": ["Jijiga", "Gode", "Kebri Dehar", "Degehabur"],
  "South Ethiopia": ["Wolaita Sodo", "Arba Minch", "Dilla", "Jinka"],
  "South West Ethiopia": ["Bonga", "Mizan Teferi", "Tepi"],
  "Tigray": ["Mekelle", "Adigrat", "Axum", "Shire", "Adwa"],
};

const WOREDA_OPTIONS = Array.from({ length: 15 }, (_, i) => String(i + 1).padStart(2, "0"));

function documentActionSummary(doc: {
  docType: string;
  verificationStatus?: string;
  verificationResult?: string;
  validationStatus?: string;
}): { label: string; action: string } {
  const typeLabel = doc.docType.toLowerCase().replaceAll("_", " ");
  if (doc.verificationStatus === "EXPIRED" || doc.validationStatus === "EXPIRED") {
    return { label: "Expired", action: `Expired: upload the renewed ${typeLabel}` };
  }
  if (doc.verificationStatus === "VERIFIED") {
    return { label: "Verified", action: "Verified: no action needed" };
  }
  if (doc.verificationStatus === "REJECTED") {
    return { label: "Rejected", action: `Rejected: upload a valid replacement ${typeLabel}` };
  }
  if (doc.verificationStatus === "NEEDS_CORRECTION") {
    return { label: "Needs correction", action: `Needs correction: upload a clear ${typeLabel}` };
  }
  if (doc.verificationResult === "MANUAL_REVIEW_LOW_CONFIDENCE") {
    return { label: "Manual review", action: "Unclear scan: upload a clearer copy or wait for review" };
  }
  if (doc.verificationResult === "MANUAL_REVIEW_READING_FAILED") {
    return { label: "Manual review", action: "Could not read automatically: waiting for human review" };
  }
  if (doc.validationStatus === "MISMATCH") {
    return { label: "Manual review", action: "Mismatch detected: check profile details or wait for review" };
  }
  return { label: "Pending review", action: "Awaiting insurer review" };
}
import { linkedGarage } from "@/app/lib/garage-portal";
import { isGarageSupplierSession, nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  EMPTY_WORKFLOW,
  readGarageSupplier,
  readWorkflow,
  saveGarage,
  saveGarageProfile,
  subscribeWorkflow,
  syncGarageSupplierFromServer,
} from "@/app/lib/staff-workflow-store";
import { GarageGuard } from "../_components/GarageGuard";

function useWorkflow() {
  return useSyncExternalStore(subscribeWorkflow, readWorkflow, () => EMPTY_WORKFLOW);
}

function useSupplier() {
  return useSyncExternalStore(subscribeWorkflow, readGarageSupplier, () => null);
}

export default function GarageProfilePage() {
  const { currentUser, hasPermission } = useAuth();
  const { showToast } = useToast();
  const workflow = useWorkflow();
  const supplier = useSupplier();
  const isSupplier = isGarageSupplierSession();
  const canEdit = hasPermission("garage:users:manage");
  const garage = linkedGarage(workflow, currentUser?.id);
  const [form, setForm] = useState({
    name: "",
    city: "",
    region: "",
    phone: "",
    serviceCategories: "",
  });
  const [supplierDraft, setSupplierDraft] = useState<
    Partial<{
      businessName: string;
      licenceNumber: string;
      tinNumber: string;
      commercialRegistrationNumber: string;
      licenceExpiryDate: string;
      address: string;
      woreda: string;
      city: string;
      region: string;
      serviceCategories: string;
      contactPersonName: string;
      phone: string;
    }>
  >({});
  const [docType, setDocType] = useState<NestSupplierDocType>("TRADE_LICENCE");
  const [docExpiry, setDocExpiry] = useState("");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [analyzingDocId, setAnalyzingDocId] = useState<string | null>(null);
  const [showAddressMap, setShowAddressMap] = useState(false);
  const [addressPin, setAddressPin] = useState<MapPoint | null>(null);
  const [needsReverification, setNeedsReverification] = useState(false);
  const [changeHistory, setChangeHistory] = useState<
    Array<{
      at: string;
      previous: { businessName: string; tinNumber: string; licenceNumber: string };
      next: { businessName: string; tinNumber: string; licenceNumber: string };
    }>
  >([]);

  const supplierForm = {
    businessName: supplierDraft.businessName ?? supplier?.businessName ?? "",
    licenceNumber: supplierDraft.licenceNumber ?? supplier?.licenceNumber ?? "",
    tinNumber: supplierDraft.tinNumber ?? supplier?.tinNumber ?? "",
    commercialRegistrationNumber:
      supplierDraft.commercialRegistrationNumber ??
      supplier?.commercialRegistrationNumber ??
      "",
    licenceExpiryDate:
      supplierDraft.licenceExpiryDate ?? supplier?.licenceExpiryDate ?? "",
    address: supplierDraft.address ?? supplier?.address ?? "",
    woreda: supplierDraft.woreda ?? supplier?.woreda ?? "",
    city: supplierDraft.city ?? supplier?.city ?? "",
    region: supplierDraft.region ?? supplier?.region ?? "",
    serviceCategories:
      supplierDraft.serviceCategories ?? supplier?.serviceCategories ?? "",
    contactPersonName:
      supplierDraft.contactPersonName ?? supplier?.contactPersonName ?? "",
    phone: supplierDraft.phone ?? supplier?.phone ?? "",
  };

  const selectedServiceList = supplierForm.serviceCategories
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  function toggleCategory(category: string) {
    const next = selectedServiceList.includes(category)
      ? selectedServiceList.filter((item) => item !== category)
      : [...selectedServiceList, category];
    setSupplierDraft((prev) => ({ ...prev, serviceCategories: next.join(", ") }));
  }

  useEffect(() => {
    if (!garage) return;
    setForm({
      name: garage.name,
      city: garage.city,
      region: garage.region,
      phone: garage.phone,
      serviceCategories: garage.serviceCategories,
    });
  }, [garage?.id, garage?.name, garage?.city, garage?.region, garage?.phone, garage?.serviceCategories]);

  async function onSubmitSupplier(event: FormEvent) {
    event.preventDefault();
    const tinDigits = supplierForm.tinNumber.trim();
    if (!/^\d{10}$/.test(tinDigits)) {
      showToast({
        type: "error",
        title: "Invalid TIN",
        message: "TIN must be exactly 10 digits.",
      });
      return;
    }
    if (!supplierForm.licenceExpiryDate) {
      showToast({
        type: "error",
        title: "Licence expiry required",
        message: "Select the trade licence expiry date from the calendar.",
      });
      return;
    }
    const normalizedPhone = normalizeEthiopianPhone(supplierForm.phone.trim());
    if (!normalizedPhone) {
      showToast({
        type: "error",
        title: "Invalid phone number",
        message: "Enter a valid Ethiopian phone number (e.g. +251911223344 or 0911223344).",
      });
      return;
    }

    const identityChanged = Boolean(
      supplier &&
        (supplierForm.businessName.trim() !== supplier.businessName ||
          tinDigits !== supplier.tinNumber ||
          supplierForm.licenceNumber.trim() !== supplier.licenceNumber),
    );
    const prevSnapshot = supplier
      ? {
          businessName: supplier.businessName,
          tinNumber: supplier.tinNumber,
          licenceNumber: supplier.licenceNumber,
        }
      : null;

    try {
      await updateOwnGarageSupplier({
        businessName: supplierForm.businessName.trim(),
        licenceNumber: supplierForm.licenceNumber.trim(),
        tinNumber: tinDigits,
        commercialRegistrationNumber: supplierForm.commercialRegistrationNumber.trim(),
        licenceExpiryDate: supplierForm.licenceExpiryDate,
        address: supplierForm.address.trim(),
        woreda: supplierForm.woreda.trim(),
        city: supplierForm.city.trim(),
        region: supplierForm.region.trim(),
        serviceCategories: supplierForm.serviceCategories.trim(),
        contactPersonName: supplierForm.contactPersonName.trim(),
        phone: normalizedPhone,
      });
      if (identityChanged && prevSnapshot) {
        setNeedsReverification(true);
        setChangeHistory((prev) => [
          {
            at: new Date().toISOString(),
            previous: prevSnapshot,
            next: {
              businessName: supplierForm.businessName.trim(),
              tinNumber: tinDigits,
              licenceNumber: supplierForm.licenceNumber.trim(),
            },
          },
          ...prev,
        ]);
      }
      setSupplierDraft({});
      await syncGarageSupplierFromServer();
      showToast({
        type: identityChanged ? "warning" : "success",
        title: identityChanged ? "Needs re-verification" : "Supplier profile updated",
        message: identityChanged
          ? "Legal name, TIN, or licence changed. Previous values are saved in history and partner insurers may re-verify."
          : "Changes are recorded in the audit log.",
      });
    } catch (error) {
      showToast({
        type: "error",
        title: "Could not save profile",
        message: nestErrorMessage(error),
      });
    }
  }

  async function onUploadDocument(event: FormEvent) {
    event.preventDefault();
    if (!docFile) return;
    setUploading(true);
    try {
      await uploadOwnGarageSupplierDocument(docFile, docType, docExpiry || undefined);
      await syncGarageSupplierFromServer();
      setDocFile(null);
      setDocExpiry("");
      showToast({
        type: "success",
        title: "Document uploaded",
        message: "Automated reading and business information matching completed. Official verification remains separate.",
      });
    } catch (error) {
      showToast({
        type: "error",
        title: "Upload failed",
        message: nestErrorMessage(error),
      });
    } finally {
      setUploading(false);
    }
  }

  async function onAnalyzeDocument(documentId: string) {
    setAnalyzingDocId(documentId);
    try {
      await analyzeOwnGarageSupplierDocument(documentId);
      await syncGarageSupplierFromServer();
      showToast({
        type: "success",
        title: "Verification updated",
        message: "Document reading and matching re-run. Official registry verification remains separate.",
      });
    } catch (error) {
      showToast({
        type: "error",
        title: "Analysis failed",
        message: nestErrorMessage(error),
      });
    } finally {
      setAnalyzingDocId(null);
    }
  }

  async function onDownloadDocument(doc: { id?: string; index: number; fileName: string }) {
    try {
      const blob = doc.id
        ? await downloadOwnGarageSupplierDocumentById(doc.id)
        : await downloadOwnGarageSupplierDocument(doc.index);
      triggerBlobDownload(blob, doc.fileName);
    } catch (error) {
      showToast({
        type: "error",
        title: "Download failed",
        message: nestErrorMessage(error),
      });
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!currentUser) return;
    if (garage) {
      const result = await saveGarageProfile(garage.id, form);
      if (!result.ok) {
        showToast({ type: "error", title: "Could not save profile", message: result.error });
        return;
      }
      showToast({ type: "success", title: "Garage profile updated", message: form.name });
      return;
    }
    const result = await saveGarage(currentUser.id, {
      ...form,
      managerAccountId: currentUser.id,
      status: "Pending",
    });
    if (!result.ok) {
      showToast({ type: "error", title: "Could not create profile", message: result.error });
      return;
    }
    showToast({
      type: "success",
      title: "Garage profile created",
      message: "Pending insurer certification before tender awards.",
    });
  }

  return (
    <GarageGuard breadcrumbs={[{ label: "Garage Profile" }]}>
      <div className="space-y-5">
        <PageHeader
          title="Business Profile & Documents"
          description="Manage your registered business details, repair capabilities, and compliance documents. Critical changes are logged for insurer re-verification."
        />

        {isSupplier ? (
          <>
            <form onSubmit={onSubmitSupplier} className={`${panel} grid gap-3 p-5 sm:grid-cols-2`}>
              {supplier ? (
                <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      status={needsReverification ? "Needs re-verification" : formatEnumLabel(supplier.status)}
                      showDot
                    />
                  </div>
                  <p className="text-xs text-navy/65">
                    Licence: {supplier.licenceNumber} · TIN: {supplier.tinNumber} · Email: {supplier.contactEmail}
                  </p>
                </div>
              ) : null}
              {changeHistory.length > 0 ? (
                <details className="rounded-lg border border-warning/30 bg-warning/5 px-3 py-2 text-xs sm:col-span-2">
                  <summary className="cursor-pointer font-semibold text-navy">
                    Profile change history ({changeHistory.length}) — old values saved
                  </summary>
                  <ul className="mt-1.5 space-y-1 text-navy/75">
                    {changeHistory.map((item, idx) => (
                      <li key={`${item.at}-${idx}`}>
                        <span className="font-medium">{new Date(item.at).toLocaleString()}:</span>{" "}
                        {item.previous.businessName} (TIN {item.previous.tinNumber}, Lic {item.previous.licenceNumber})
                        {" → "}
                        {item.next.businessName} (TIN {item.next.tinNumber}, Lic {item.next.licenceNumber})
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
              <TextInput
                label="Legal Business Name"
                value={supplierForm.businessName}
                onChange={(event) =>
                  setSupplierDraft((prev) => ({ ...prev, businessName: event.target.value }))
                }
                disabled={!canEdit}
                required
              />
              <TextInput
                label="Commercial Registration Number"
                value={supplierForm.commercialRegistrationNumber}
                onChange={(event) =>
                  setSupplierDraft((prev) => ({
                    ...prev,
                    commercialRegistrationNumber: event.target.value,
                  }))
                }
                disabled={!canEdit}
              />
              <TextInput
                label="TIN (10 digits)"
                inputMode="numeric"
                maxLength={10}
                pattern="\d{10}"
                placeholder="0012345678"
                value={supplierForm.tinNumber}
                onChange={(event) =>
                  setSupplierDraft((prev) => ({
                    ...prev,
                    tinNumber: event.target.value.replace(/\D/g, "").slice(0, 10),
                  }))
                }
                disabled={!canEdit}
                required
              />
              <TextInput
                label="Trade Licence Number"
                value={supplierForm.licenceNumber}
                onChange={(event) =>
                  setSupplierDraft((prev) => ({ ...prev, licenceNumber: event.target.value }))
                }
                disabled={!canEdit}
                required
              />
              <TextInput
                label="Trade Licence Expiry Date (Calendar)"
                type="date"
                value={supplierForm.licenceExpiryDate}
                onChange={(event) =>
                  setSupplierDraft((prev) => ({ ...prev, licenceExpiryDate: event.target.value }))
                }
                disabled={!canEdit}
                required
              />
              <TextInput
                label="Owner / Manager Name"
                value={supplierForm.contactPersonName}
                onChange={(event) =>
                  setSupplierDraft((prev) => ({ ...prev, contactPersonName: event.target.value }))
                }
                disabled={!canEdit}
                required
              />
              <TextInput
                label="Business Phone (+251 format)"
                placeholder="+251911223344"
                value={supplierForm.phone}
                onChange={(event) =>
                  setSupplierDraft((prev) => ({ ...prev, phone: event.target.value }))
                }
                disabled={!canEdit}
                required
              />
              <SelectDropdown
                label="Region"
                value={supplierForm.region}
                onChange={(event) =>
                  setSupplierDraft((prev) => ({
                    ...prev,
                    region: event.target.value,
                    city: "",
                  }))
                }
                disabled={!canEdit}
                options={[
                  { value: "", label: "Select region..." },
                  ...Object.keys(ETHIOPIAN_REGIONS).map((r) => ({ value: r, label: r })),
                  ...(supplierForm.region && !(supplierForm.region in ETHIOPIAN_REGIONS)
                    ? [{ value: supplierForm.region, label: supplierForm.region }]
                    : []),
                ]}
              />
              <SelectDropdown
                label="City / Sub-city"
                value={supplierForm.city}
                onChange={(event) =>
                  setSupplierDraft((prev) => ({ ...prev, city: event.target.value }))
                }
                disabled={!canEdit}
                required
                options={[
                  { value: "", label: "Select city..." },
                  ...(ETHIOPIAN_REGIONS[supplierForm.region] ?? []).map((c) => ({
                    value: c,
                    label: c,
                  })),
                  ...(supplierForm.city &&
                  !(ETHIOPIAN_REGIONS[supplierForm.region] ?? []).includes(supplierForm.city)
                    ? [{ value: supplierForm.city, label: supplierForm.city }]
                    : []),
                ]}
              />
              <SelectDropdown
                label="Woreda"
                value={supplierForm.woreda}
                onChange={(event) =>
                  setSupplierDraft((prev) => ({ ...prev, woreda: event.target.value }))
                }
                disabled={!canEdit}
                options={[
                  { value: "", label: "Select woreda..." },
                  ...WOREDA_OPTIONS.map((w) => ({ value: w, label: `Woreda ${w}` })),
                  ...(supplierForm.woreda && !WOREDA_OPTIONS.includes(supplierForm.woreda)
                    ? [{ value: supplierForm.woreda, label: supplierForm.woreda }]
                    : []),
                ]}
              />
              <div className="space-y-2 sm:col-span-2">
                <div className="flex flex-wrap items-end gap-2">
                  <div className="min-w-0 flex-1">
                    <TextInput
                      label="Specific Address"
                      placeholder="Street, building, or landmark"
                      value={supplierForm.address}
                      onChange={(event) =>
                        setSupplierDraft((prev) => ({ ...prev, address: event.target.value }))
                      }
                      disabled={!canEdit}
                    />
                  </div>
                  {canEdit ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      leftIcon={<MapPin className="h-4 w-4 text-cyan" />}
                      onClick={() => setShowAddressMap((open) => !open)}
                    >
                      {showAddressMap ? "Hide map" : "Pin on map"}
                    </Button>
                  ) : null}
                </div>
                {addressPin ? (
                  <p className="font-mono text-[11px] text-navy/65">
                    Pinned location: {formatCoord(addressPin.latitude)}, {formatCoord(addressPin.longitude)}
                  </p>
                ) : null}
                {showAddressMap ? (
                  <div className="rounded-lg border border-border p-2">
                    <OpenStreetMapView
                      point={addressPin}
                      interactive
                      searchSeed={[supplierForm.address, supplierForm.city, supplierForm.region]
                        .filter(Boolean)
                        .join(", ")}
                      onPick={(pt) => setAddressPin(pt)}
                      onPlaceLabel={(label) =>
                        setSupplierDraft((prev) => ({ ...prev, address: label }))
                      }
                    />
                  </div>
                ) : null}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-navy/60">
                  Repair Service Categories
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {GARAGE_SERVICE_CATEGORIES.map((category) => (
                    <label
                      key={category}
                      className="flex cursor-pointer items-center gap-2 rounded-md border border-navy/15 px-2.5 py-1.5 text-xs text-navy hover:bg-page"
                    >
                      <input
                        type="checkbox"
                        disabled={!canEdit}
                        checked={selectedServiceList.includes(category)}
                        onChange={() => toggleCategory(category)}
                      />
                      <span>{category}</span>
                    </label>
                  ))}
                </div>
              </div>
              {canEdit ? (
                <div className="sm:col-span-2">
                  <Button type="submit">Save supplier profile</Button>
                </div>
              ) : (
                <p className="text-xs text-navy/60 sm:col-span-2">
                  Only the Garage Owner / Administrator can modify the business profile.
                </p>
              )}
            </form>

            <section className={`${panel} space-y-3 p-5`}>
              <div>
                <h2 className="text-sm font-semibold text-navy">Business &amp; Compliance Documents</h2>
                <p className="text-xs text-navy/65">
                  Three separate checks are tracked: (1) AI Document Reading, (2) Business Information Matching, and (3) Official Verification (requires an authorized registry integration or manual insurer review).
                </p>
              </div>
              {supplier && supplier.documents.length > 0 ? (
                <ul className="space-y-3 text-sm">
                  {supplier.documents.map((doc) => {
                    const summary = documentActionSummary(doc);
                    return (
                      <li
                        key={doc.id ?? `${doc.index}-${doc.fileName}`}
                        className="space-y-2 rounded-lg border border-navy/10 px-3 py-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium text-navy">{doc.fileName}</span>
                              <span className="text-xs text-navy/60">
                                {formatEnumLabel(doc.docType)}
                                {doc.version ? ` · v${doc.version}` : ""}
                                {doc.active === false ? " (archived)" : ""}
                              </span>
                              <StatusBadge status={summary.label} showDot />
                            </div>
                            <p className="text-xs font-medium text-navy/80">
                              {summary.action}
                              {doc.expiryDate ? ` · Expires ${doc.expiryDate}` : ""}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {canEdit && doc.id ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                loading={analyzingDocId === doc.id}
                                onClick={() => void onAnalyzeDocument(doc.id!)}
                              >
                                Re-run Verification
                              </Button>
                            ) : null}
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => void onDownloadDocument(doc)}
                            >
                              Download
                            </Button>
                          </div>
                        </div>
                        <details className="pt-1">
                          <summary className="cursor-pointer text-xs font-medium text-cyan hover:underline">
                            See details
                          </summary>
                          <DocumentVerificationStages doc={doc} />
                        </details>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-navy/65">No documents uploaded yet.</p>
              )}

              {canEdit ? (
                <form onSubmit={onUploadDocument} className="grid gap-3 border-t border-navy/10 pt-3 sm:grid-cols-4 sm:items-end">
                  <SelectDropdown
                    label="Document type"
                    value={docType}
                    onChange={(event) => setDocType(event.target.value as NestSupplierDocType)}
                    options={[
                      { value: "COMMERCIAL_REGISTRATION", label: "Commercial registration" },
                      { value: "TRADE_LICENCE", label: "Trade licence" },
                      { value: "TIN_CERTIFICATE", label: "TIN certificate" },
                      { value: "OTHER", label: "Other" },
                    ]}
                  />
                  <TextInput
                    label="Expiry date (optional)"
                    type="date"
                    value={docExpiry}
                    onChange={(event) => setDocExpiry(event.target.value)}
                  />
                  <label className="block space-y-1 text-xs font-medium text-navy">
                    <span>Renewed file (PDF, JPG, PNG — max 5 MB)</span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(event) => setDocFile(event.target.files?.[0] ?? null)}
                      required
                      className="block w-full text-xs text-navy/75"
                    />
                  </label>
                  <div>
                    <Button type="submit" size="sm" loading={uploading}>
                      Upload renewal
                    </Button>
                  </div>
                </form>
              ) : null}
            </section>
          </>
        ) : (
          <form onSubmit={onSubmit} className={`${panel} grid gap-3 p-5 sm:grid-cols-2`}>
            {garage ? (
              <div className="sm:col-span-2">
                <StatusBadge status={garage.status} showDot />
              </div>
            ) : null}
            <TextInput
              label="Garage name"
              value={form.name}
              onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
              required
            />
            <TextInput
              label="Phone"
              value={form.phone}
              onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))}
              required
            />
            <TextInput
              label="City"
              value={form.city}
              onChange={(event) => setForm((prev) => ({ ...prev, city: event.target.value }))}
              required
            />
            <TextInput
              label="Region"
              value={form.region}
              onChange={(event) => setForm((prev) => ({ ...prev, region: event.target.value }))}
            />
            <div className="sm:col-span-2">
              <TextInput
                label="Service categories"
                value={form.serviceCategories}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, serviceCategories: event.target.value }))
                }
                placeholder="Bodywork, mechanical, electrical"
              />
            </div>
            <div>
              <Button type="submit">{garage ? "Save profile" : "Create garage profile"}</Button>
            </div>
          </form>
        )}
      </div>
    </GarageGuard>
  );
}
