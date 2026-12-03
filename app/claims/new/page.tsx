"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { useNotifications } from "@/app/context/NotificationContext";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  AlertBanner,
  DatePicker,
  FileUpload,
  PageHeader,
  SelectDropdown,
  TextArea,
  TextInput,
  UploadedFileItem,
  useToast,
} from "@/app/components/ui";

const INCIDENT_OPTIONS = [
  { value: "Rear-End Collision", label: "Rear-End Collision" },
  { value: "Side-Impact Collision", label: "Side-Impact Collision" },
  { value: "Windshield & ADAS Sensor Damage", label: "Windshield & ADAS Sensor Damage" },
  { value: "Parking / Stationary Impact", label: "Parking / Stationary Impact" },
  { value: "Weather / Hail Damage", label: "Weather / Hail Damage" },
];

export default function NewClaimPage() {
  const router = useRouter();
  const { currentUser } = useAuth();
  const { emitSystemNotification } = useNotifications();
  const { showToast } = useToast();

  const [policyNumber, setPolicyNumber] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");
  const [incidentType, setIncidentType] = useState("Rear-End Collision");
  const [incidentDate, setIncidentDate] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<UploadedFileItem[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!policyNumber.trim()) nextErrors.policyNumber = "Policy number is required.";
    if (!vehicleModel.trim()) nextErrors.vehicleModel = "Vehicle make and model is required.";
    if (!incidentDate) nextErrors.incidentDate = "Incident date is required.";
    if (!location.trim()) nextErrors.location = "Incident location is required.";
    if (!description.trim() || description.trim().length < 15) {
      nextErrors.description = "Please provide at least 15 characters describing the incident.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const generatedId = `CLM-${Math.floor(9490 + Math.random() * 500)}`;
    setSubmittedId(generatedId);
    emitSystemNotification({
      title: "New claim submitted",
      message: `${incidentType} reported for ${vehicleModel.trim()} (${policyNumber}).`,
      type: "Assignment",
      relatedModule: "Claim Operations",
      relatedRecord: generatedId,
      href: "/claims",
      requiredPermission: "claim:view",
      targetPermission: "claim:view",
    });
    window.dispatchEvent(new Event("accisure:claims-updated"));
    showToast({
      type: "success",
      title: `Claim ${generatedId} submitted`,
      message: "Your claim has been queued for processing.",
    });
  }

  return (
    <RoleGuard requiredPermission="create:claim">
      <AppShell
        breadcrumbs={[
          { label: "Claims Queue", href: "/claims" },
          { label: "File New Claim" },
        ]}
      >
        <div className="mx-auto max-w-4xl space-y-6">
          <PageHeader
            title="File New Motor Accident Claim"
            description="Submit incident details and supporting photos or police reports for instant AI evidence triage."
          />

          {submittedId && (
            <AlertBanner
              type="success"
              title={`Claim ${submittedId} registered`}
              message="Your claim has been submitted for triage. Track updates in the Claims Queue."
            />
          )}

          <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-6 rounded-3xl border border-navy/10 bg-card p-6 shadow-2xs sm:p-8"
          >
            <div className="flex items-center gap-2.5 rounded-2xl bg-page px-4 py-3 text-xs text-navy/80">
              <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
              <span>
                Filing as{" "}
                <strong>
                  {currentUser?.firstName} {currentUser?.lastName}
                </strong>{" "}
                ({currentUser?.email})
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput
                label="Policy Number"
                required
                value={policyNumber}
                onChange={(e) => setPolicyNumber(e.target.value)}
                error={errors.policyNumber}
              />
              <TextInput
                label="Vehicle Make, Model & Year"
                required
                value={vehicleModel}
                onChange={(e) => setVehicleModel(e.target.value)}
                placeholder="e.g. 2024 Polestar 2 Long Range"
                error={errors.vehicleModel}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <SelectDropdown
                label="Incident Type"
                required
                value={incidentType}
                onChange={(e) => setIncidentType(e.target.value)}
                options={INCIDENT_OPTIONS}
              />
              <DatePicker
                label="Date of Incident"
                required
                value={incidentDate}
                max="2026-12-31"
                onChange={(e) => setIncidentDate(e.target.value)}
                error={errors.incidentDate}
              />
              <TextInput
                label="Incident Location"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City / Intersection"
                error={errors.location}
              />
            </div>

            <TextArea
              label="Incident Summary & Damage Details"
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what happened, affected vehicle panels, and whether roadside towing is required..."
              error={errors.description}
            />

            <FileUpload
              files={files}
              onChange={setFiles}
              label="Upload Accident Photos & Police Report"
            />

            <div className="flex flex-wrap justify-end gap-3 border-t border-navy/10 pt-5">
              <ActionButton
                intent="cancel"
                size="md"
                onClick={() => router.push("/claims")}
              />
              <ActionButton intent="submit" type="submit" size="md">
                Submit Claim
              </ActionButton>
            </div>
          </form>
        </div>
      </AppShell>
    </RoleGuard>
  );
}
