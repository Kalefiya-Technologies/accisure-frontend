"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Phone, ShieldAlert } from "lucide-react";
import { AccidentLocationMap } from "@/app/components/map/AccidentLocationMap";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import {
  formatCoord,
  pointFromStrings,
  requireAccidentPoint,
} from "@/app/lib/openstreet-map";
import {
  AlertBanner,
  Button,
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { normalizeEthiopianPhone } from "@/app/lib/auth-core";
import {
  nestRequestGuestOtp,
  nestSubmitGuestAccident,
  nestVerifyGuestOtp,
  publicErrorMessage,
} from "@/app/lib/public-api";

export default function GuestReportPage() {
  const { showToast } = useToast();

  const [phone, setPhone] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState("");
  const [guestToken, setGuestToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [location, setLocation] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [summary, setSummary] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const normalized = normalizeEthiopianPhone(phone);
    if (!normalized) {
      setError("Enter a valid phone number (e.g. 0911223344 or +251911223344).");
      return;
    }
    setBusy(true);
    try {
      const issued = await nestRequestGuestOtp(normalized);
      setOtpSent(true);
      setPreviewCode(issued.previewCode ?? null);
      setGuestToken(null);
      showToast({
        type: "info",
        title: issued.delivered ? "Verification code sent" : "Verification code issued",
        message: issued.delivered
          ? `A code was sent to ${normalized}.`
          : issued.previewCode
            ? `SMS is not connected. Use verification code ${issued.previewCode}.`
            : "Check the API server log for the verification code.",
      });
    } catch (cause) {
      setError(publicErrorMessage(cause, "Unable to send a verification code."));
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const normalized = normalizeEthiopianPhone(phone);
    if (!normalized) {
      setError("Enter a valid phone number (e.g. 0911223344 or +251911223344).");
      return;
    }
    setBusy(true);
    try {
      const verified = await nestVerifyGuestOtp(normalized, otpInput.trim());
      setGuestToken(verified.guestToken);
      showToast({
        type: "success",
        title: "Phone verified",
        message: "You can now submit your guest accident report.",
      });
    } catch (cause) {
      setError(publicErrorMessage(cause, "Invalid OTP code."));
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!guestToken) {
      setError("Verify your phone before submitting a report.");
      return;
    }
    if (!location.trim() || summary.trim().length < 10) {
      setError("Location and a short accident description are required.");
      return;
    }
    const pinned = requireAccidentPoint(latitude, longitude);
    if (typeof pinned === "string") {
      setError(pinned);
      return;
    }
    setBusy(true);
    try {
      const saved = await nestSubmitGuestAccident({
        guestToken,
        location: location.trim(),
        summary: summary.trim(),
        plateNumber: plateNumber.trim() || undefined,
        latitude: pinned.latitude,
        longitude: pinned.longitude,
      });
      setSubmittedRef(saved.referenceNumber);
      showToast({
        type: "success",
        title: "Guest accident report submitted",
        message: `Reference ${saved.referenceNumber} is saved for insurer intake.`,
      });
    } catch (cause) {
      setError(publicErrorMessage(cause, "Unable to submit the guest accident report."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthPageShell maxWidth="md">
      <div className="space-y-1">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
          <ShieldAlert className="h-3.5 w-3.5" />
          Guest Reporter · Phone OTP
        </span>
        <h1 className="pt-2 font-display text-3xl tracking-tight text-navy">
          Report an accident without an account
        </h1>
        <p className="text-sm text-navy/65">
          Verify your mobile phone with a one-time code to submit an initial
          roadside accident report. You will receive a GST reference number.
        </p>
      </div>

      {error && (
        <div className="mt-4">
          <AlertBanner
            type="error"
            title="Unable to continue"
            message={error}
            onDismiss={() => setError(null)}
          />
        </div>
      )}

      {submittedRef ? (
        <div className="mt-6 space-y-4 rounded-xl border border-success/30 bg-success/5 p-5">
          <div className="flex items-center gap-2 text-success">
            <CheckCircle2 className="h-5 w-5" />
            <h2 className="text-base font-semibold">
              Report Submitted ({submittedRef})
            </h2>
          </div>
          <p className="text-sm text-navy/75">
            Thank you. Your guest accident report from{" "}
            <span className="font-mono font-semibold">{phone}</span> has been
            recorded under reference{" "}
            <span className="font-mono font-semibold">{submittedRef}</span>.
            Keep this number for follow-up with an insurance company.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/login"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-card"
            >
              Go to Sign In
            </Link>
          </div>
        </div>
      ) : !guestToken ? (
        <div className="mt-6 space-y-4">
          <form onSubmit={handleSendOtp} className="space-y-4">
            <TextInput
              label="Mobile Phone Number"
              required
              placeholder="0911223344 or +251911223344"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              leftIcon={<Phone className="h-4 w-4" />}
            />
            <Button type="submit" variant="primary" fullWidth loading={busy}>
              {otpSent ? "Resend Phone OTP" : "Send Phone OTP"}
            </Button>
          </form>

          {otpSent && (
            <form
              onSubmit={handleVerifyOtp}
              className="space-y-4 border-t border-border pt-4"
            >
              {previewCode ? (
                <AlertBanner
                  type="info"
                  title="SMS gateway not connected"
                  message={`Enter the development verification code: ${previewCode}`}
                />
              ) : (
                <AlertBanner
                  type="info"
                  title="Code sent"
                  message="Enter the 6-digit code sent to your mobile phone."
                />
              )}
              <TextInput
                label="6-Digit OTP Code"
                required
                placeholder="Enter 6-digit code"
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
              />
              <Button type="submit" variant="primary" fullWidth loading={busy}>
                Verify OTP & Continue
              </Button>
            </form>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmitReport} className="mt-6 space-y-4">
          <TextInput
            label="Accident Location"
            required
            placeholder="Bole Road near Atlas Junction"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
              OpenStreetMap
            </p>
            <AccidentLocationMap
              point={pointFromStrings(latitude, longitude)}
              interactive
              searchSeed={location}
              onPlaceLabel={setLocation}
              onPick={(point) => {
                setLatitude(formatCoord(point.latitude));
                setLongitude(formatCoord(point.longitude));
              }}
            />
            <p className="text-xs text-navy/60">
              Search a place, use My Current Location, or drag the pin. The
              report saves the map coordinates, not only the address text.
            </p>
          </div>
          <TextInput
            label="Vehicle Plate Number (Optional)"
            placeholder="AA-2-B12345"
            value={plateNumber}
            onChange={(e) => setPlateNumber(e.target.value)}
          />
          <TextArea
            label="Incident Description"
            required
            placeholder="Describe what happened, vehicles involved, and any injuries."
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />
          <Button type="submit" variant="primary" size="lg" fullWidth loading={busy}>
            Submit Guest Accident Report
          </Button>
        </form>
      )}
    </AuthPageShell>
  );
}
