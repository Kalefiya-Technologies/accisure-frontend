"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Phone, ShieldAlert } from "lucide-react";
import { AccidentLocationMap } from "@/app/components/map/AccidentLocationMap";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import { formatCoord, pointFromStrings } from "@/app/lib/openstreet-map";
import {
  AlertBanner,
  Button,
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { normalizeEthiopianPhone } from "@/app/lib/auth-core";

export default function GuestReportPage() {
  const { showToast } = useToast();

  const [phone, setPhone] = useState("");
  const [issuedOtp, setIssuedOtp] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState("");
  const [otpVerified, setOtpVerified] = useState(false);

  const [location, setLocation] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [summary, setSummary] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const normalized = normalizeEthiopianPhone(phone);
    if (!normalized && phone.trim().length < 7) {
      setError("Enter a valid phone number (e.g. 0911223344 or +251911223344).");
      return;
    }
    const demoCode = String(Math.floor(100000 + Math.random() * 900000));
    setIssuedOtp(demoCode);
    setOtpVerified(false);
    showToast({
      type: "info",
      title: "Demo OTP issued",
      message: `Use verification code ${demoCode} to continue.`,
    });
  }

  function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!issuedOtp || otpInput.trim() !== issuedOtp) {
      setError("Invalid OTP code. Check the simulated OTP banner above.");
      return;
    }
    setOtpVerified(true);
    showToast({
      type: "success",
      title: "Phone verified",
      message: "You can now submit your guest accident report.",
    });
  }

  function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!location.trim() || !summary.trim()) {
      setError("Location and accident description are required.");
      return;
    }
    const ref = `GST-${Date.now().toString().slice(-6)}`;
    setSubmittedRef(ref);
    showToast({
      type: "success",
      title: "Guest accident report submitted",
      message: `Reference ${ref} logged for insurer intake.`,
    });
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
          roadside accident report.
        </p>
      </div>

      <div className="mt-4">
        <AlertBanner
          type="warning"
          title="Demo only — not saved to Nest"
          message="Guest accident reports are not persisted on the server yet. This flow is hidden from public navigation until a guest accident API ships. Use company sign-in for real accident intake."
        />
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
      ) : !otpVerified ? (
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
            <Button type="submit" variant="primary" fullWidth>
              {issuedOtp ? "Resend Phone OTP" : "Send Phone OTP"}
            </Button>
          </form>

          {issuedOtp && (
            <form
              onSubmit={handleVerifyOtp}
              className="space-y-4 border-t border-border pt-4"
            >
              <AlertBanner
                type="info"
                title="Simulated Demo OTP"
                message={`No live SMS gateway is connected. Enter code: ${issuedOtp}`}
              />
              <TextInput
                label="6-Digit OTP Code"
                required
                placeholder="Enter 6-digit code"
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
              />
              <Button type="submit" variant="primary" fullWidth>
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
              OpenStreetMap (optional)
            </p>
            <AccidentLocationMap
              point={pointFromStrings(latitude, longitude)}
              interactive
              onPick={(point) => {
                setLatitude(formatCoord(point.latitude));
                setLongitude(formatCoord(point.longitude));
              }}
            />
            <p className="text-xs text-navy/60">
              Click to pin the place. Map tiles are OpenStreetMap.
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
          <Button type="submit" variant="primary" size="lg" fullWidth>
            Submit Guest Accident Report
          </Button>
        </form>
      )}
    </AuthPageShell>
  );
}
