"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ImagePlus,
  Phone,
  RotateCcw,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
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
import { guestPhotoPayloadFromFile } from "@/app/lib/guest-report-photo";
import {
  nestDescribeGuestAccidentPhoto,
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

  const [anyoneHurt, setAnyoneHurt] = useState<"" | "yes" | "no" | "not_sure">("");
  const [accidentDateTime, setAccidentDateTime] = useState("");
  const [consentChecked, setConsentChecked] = useState(false);
  const [location, setLocation] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [summary, setSummary] = useState("");
  const [photo, setPhoto] = useState<{
    imageBase64: string;
    imageMimeType: "image/jpeg" | "image/png";
    previewUrl: string;
    source: "camera" | "gallery";
    accepted: boolean;
    classification?: string;
    flaggedForStaffReview?: boolean;
    notice?: string;
  } | null>(null);
  const [describing, setDescribing] = useState(false);
  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const photoMenuRef = useRef<HTMLDivElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  function stopCameraStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }

  function closeCameraModal() {
    stopCameraStream();
    setCameraOpen(false);
    setCameraError(null);
  }

  async function openLiveCamera() {
    setPhotoMenuOpen(false);
    setError(null);
    setCameraError(null);
    setCameraOpen(true);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== "function"
    ) {
      setCameraError(
        "Live camera is unavailable in this browser context (requires HTTPS or localhost). Use 'Upload from gallery or files' instead.",
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
    } catch {
      stopCameraStream();
      setCameraError(
        "Camera access was denied or no camera is available. Allow camera access or choose 'Upload from gallery or files'.",
      );
    }
  }

  async function captureCameraFrame() {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError("Camera is still starting. Wait a moment and try again.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setCameraError("Unable to capture image from camera.");
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.9),
    );
    if (!blob) {
      setCameraError("Unable to save captured photo.");
      return;
    }
    closeCameraModal();
    const file = new File([blob], "accident-photo.jpg", {
      type: "image/jpeg",
    });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    await handlePhotoSelected(transfer.files, "camera");
  }

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!photoMenuOpen) return;
    function onPointerDown(event: MouseEvent) {
      if (photoMenuRef.current && !photoMenuRef.current.contains(event.target as Node)) {
        setPhotoMenuOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setPhotoMenuOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [photoMenuOpen]);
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
            ? `SMS was not delivered. Use verification code ${issued.previewCode}.`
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
    if (!anyoneHurt) {
      setError("Please answer whether anyone is hurt.");
      return;
    }
    if (!accidentDateTime) {
      setError("Enter the date and time of the accident.");
      return;
    }
    const parsedWhen = new Date(accidentDateTime);
    if (Number.isNaN(parsedWhen.getTime())) {
      setError("Enter a valid date and time for the accident.");
      return;
    }
    if (parsedWhen.getTime() > Date.now() + 5 * 60 * 1000) {
      setError("Accident date and time cannot be in the future.");
      return;
    }
    if (!photo) {
      setError("Add a photo of the accident before submitting the report.");
      return;
    }
    if (!location.trim() || summary.trim().length < 10) {
      setError("Location and a short accident description are required.");
      return;
    }
    if (!consentChecked) {
      setError("Please confirm the consent checkbox before submitting your report.");
      return;
    }
    const pinned = requireAccidentPoint(latitude, longitude);
    if (typeof pinned === "string") {
      setError(pinned);
      return;
    }
    const headerLines = [
      `Accident date/time: ${parsedWhen.toISOString().slice(0, 16).replace("T", " ")} UTC`,
      `Anyone hurt: ${anyoneHurt === "yes" ? "YES (emergency numbers shown)" : anyoneHurt === "not_sure" ? "Not sure" : "No"}`,
    ];
    const extraNotes: string[] = [];
    if (photo.flaggedForStaffReview) {
      extraNotes.push(
        "[FLAGGED FOR STAFF REVIEW: Automated check flagged this photo as a possible poster, screen, or printed picture.]",
      );
    } else if (!photo.accepted) {
      extraNotes.push(
        "[PHOTO NEEDS MANUAL REVIEW: Automated check could not confirm damage. Sent for police/investigator review.]",
      );
    }
    const finalSummary = [
      summary.trim(),
      "",
      ...headerLines,
      ...extraNotes,
    ].join("\n");
    setBusy(true);
    try {
      const saved = await nestSubmitGuestAccident({
        guestToken,
        location: location.trim(),
        summary: finalSummary,
        plateNumber: plateNumber.trim() || undefined,
        latitude: pinned.latitude,
        longitude: pinned.longitude,
        imageBase64: photo.imageBase64,
        imageMimeType: photo.imageMimeType,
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

  function handleRemovePhoto() {
    if (photo?.previewUrl) URL.revokeObjectURL(photo.previewUrl);
    setPhoto(null);
    setError(null);
  }

  async function handlePhotoSelected(
    files: FileList | null,
    source: "camera" | "gallery",
  ) {
    const file = files?.[0];
    if (!file || !guestToken) return;
    setError(null);
    setDescribing(true);
    const previewUrl = URL.createObjectURL(file);
    try {
      const payload = await guestPhotoPayloadFromFile(file);
      if (photo?.previewUrl) URL.revokeObjectURL(photo.previewUrl);
      setPhoto({
        ...payload,
        previewUrl,
        source,
        accepted: false,
      });
      try {
        const described = await nestDescribeGuestAccidentPhoto({
          guestToken,
          imageBase64: payload.imageBase64,
          imageMimeType: payload.imageMimeType,
        });
        const classification = described.classification ?? "ACCIDENT_DAMAGE";
        const isAccepted =
          described.isAccidentOrDamage === true ||
          classification === "ACCIDENT_DAMAGE" ||
          classification === "PROPERTY_DAMAGE";
        const notice =
          described.message ||
          (!isAccepted
            ? "This photo does not look like an accident. Please take a photo of the damage, or type what happened."
            : "");

        setPhoto({
          ...payload,
          previewUrl,
          source,
          accepted: isAccepted,
          classification,
          flaggedForStaffReview: Boolean(described.flaggedForStaffReview),
          notice,
        });

        if (isAccepted && described.description?.trim()) {
          setSummary(described.description.trim());
          showToast({
            type: "success",
            title: "Damage description drafted",
            message: "Review the incident description and edit it if needed.",
          });
        } else if (classification === "UNDAMAGED_VEHICLE") {
          setSummary("No damage seen.");
          showToast({
            type: "warning",
            title: "No damage seen",
            message: notice,
          });
        } else {
          setSummary("");
          showToast({
            type: "warning",
            title:
              classification === "SCREEN_OR_POSTER"
                ? "Flagged for staff review"
                : classification === "BLURRY_OR_DARK"
                  ? "Photo unclear — retake"
                  : "Not an accident photo",
            message: notice,
          });
        }
      } catch (cause) {
        setError(
          publicErrorMessage(
            cause,
            "AI could not check the photo right now. Type what happened, then submit."
          )
        );
      }
    } catch (cause) {
      URL.revokeObjectURL(previewUrl);
      setPhoto(null);
      setError(
        cause instanceof Error
          ? cause.message
          : "Take or choose a JPEG or PNG accident photo."
      );
    } finally {
      setDescribing(false);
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
                  title="SMS was not delivered"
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
          <div className="space-y-2 rounded-lg border border-border bg-page/50 p-3.5">
            <p className="text-sm font-medium text-navy">
              Is anyone hurt? <span className="text-error">*</span>
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "yes", label: "Yes" },
                { id: "no", label: "No" },
                { id: "not_sure", label: "Not sure" },
              ].map((opt) => {
                const active = anyoneHurt === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAnyoneHurt(opt.id as "yes" | "no" | "not_sure")}
                    className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                      active
                        ? opt.id === "yes"
                          ? "border-error bg-error/10 text-error"
                          : "border-cyan bg-cyan/15 text-navy"
                        : "border-border bg-card text-navy/80 hover:bg-mist"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {anyoneHurt === "yes" || anyoneHurt === "not_sure" ? (
              <div className="space-y-1.5 rounded-lg border border-error/40 bg-error/10 p-3 text-xs text-navy">
                <p className="font-semibold text-error">
                  Call now if anyone is injured (Addis Ababa):
                </p>
                <div className="grid gap-1 sm:grid-cols-2">
                  <a href="tel:907" className="font-medium underline">
                    Ambulance (Red Cross): 907
                  </a>
                  <a href="tel:816" className="font-medium underline">
                    Traffic Accident: 816
                  </a>
                  <a href="tel:991" className="font-medium underline">
                    Police Emergency: 991
                  </a>
                  <a href="tel:939" className="font-medium underline">
                    Fire &amp; Rescue: 939
                  </a>
                </div>
              </div>
            ) : null}
          </div>

          <TextInput
            label="Date and Time of Accident"
            type="datetime-local"
            required
            value={accidentDateTime}
            onChange={(e) => setAccidentDateTime(e.target.value)}
          />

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
          <div className="space-y-2">
            <p className="text-sm font-medium text-navy">
              Accident photo <span className="text-error">*</span>
            </p>
            <input
              ref={uploadInputRef}
              type="file"
              accept="image/jpeg,image/png,image/*"
              hidden
              onChange={(event) => {
                void handlePhotoSelected(event.target.files, "gallery");
                event.target.value = "";
              }}
            />
            <div ref={photoMenuRef} className="relative inline-block">
              <Button
                type="button"
                variant="primary"
                loading={describing}
                leftIcon={<Camera className="h-4 w-4" />}
                rightIcon={<ChevronDown className="h-4 w-4" />}
                aria-expanded={photoMenuOpen}
                aria-haspopup="menu"
                onClick={() => setPhotoMenuOpen((open) => !open)}
              >
                Add photo
              </Button>
              {photoMenuOpen ? (
                <div
                  role="menu"
                  className="absolute left-0 top-full z-20 mt-1.5 w-60 overflow-hidden rounded-lg border border-border bg-card shadow-lg"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void openLiveCamera()}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm text-navy hover:bg-mist"
                  >
                    <Camera className="h-4 w-4 shrink-0 text-cyan" />
                    <span>Use camera</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setPhotoMenuOpen(false);
                      uploadInputRef.current?.click();
                    }}
                    className="flex w-full items-center gap-2.5 border-t border-border/60 px-3.5 py-2.5 text-left text-sm text-navy hover:bg-mist"
                  >
                    <ImagePlus className="h-4 w-4 shrink-0 text-navy/70" />
                    <span>Upload from gallery or files</span>
                  </button>
                </div>
              ) : null}
            </div>
            {photo ? (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-page/50 p-2.5">
                  <img
                    src={photo.previewUrl}
                    alt="Accident photo preview"
                    className="h-24 w-32 shrink-0 rounded-md border border-border object-cover"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={describing}
                      leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                      onClick={() => {
                        if (photo.source === "camera") {
                          void openLiveCamera();
                        } else {
                          uploadInputRef.current?.click();
                        }
                      }}
                    >
                      Retake
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={describing}
                      leftIcon={<Trash2 className="h-3.5 w-3.5 text-error" />}
                      onClick={handleRemovePhoto}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
                {photo.notice ? (
                  <AlertBanner
                    type="warning"
                    title={
                      photo.classification === "SCREEN_OR_POSTER"
                        ? "Flagged for staff review"
                        : photo.classification === "BLURRY_OR_DARK"
                          ? "Photo may be dark or blurry — sent for manual review"
                          : photo.classification === "UNDAMAGED_VEHICLE"
                            ? "No clear damage detected — sent for manual review"
                            : "Needs police or investigator review"
                    }
                    message={
                      photo.classification === "SCREEN_OR_POSTER"
                        ? "This photo looks like a poster, screen, or printed picture. It will still be attached and flagged for staff review. Type what happened below, or upload a real scene photo."
                        : "AI could not confirm the damage automatically. Your photo is attached and will be sent for police or investigator review. Type what happened in the Incident Description below, then submit."
                    }
                  />
                ) : null}
              </div>
            ) : (
              <p className="text-xs text-navy/60">
                A photo is required. AI checks whether the photo shows an accident
                or damage before drafting the description.
              </p>
            )}
          </div>
          <TextArea
            label="Incident Description"
            required
            placeholder="AI writes this from the photo. You can edit it."
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />
          <label className="flex items-start gap-2.5 rounded-lg border border-border bg-page/50 p-3 text-xs text-navy">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-0.5"
              required
            />
            <span>
              I confirm this report is accurate to the best of my knowledge and
              consent to AcciSure sharing it with authorized insurers and traffic
              police for intake review.
            </span>
          </label>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={busy}
            disabled={describing || busy}
          >
            Submit Guest Accident Report
          </Button>
        </form>
      )}
      {cameraOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Take accident photo with camera"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-xl border border-border bg-card shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-cyan" />
                <p className="text-sm font-semibold text-navy">Camera</p>
              </div>
              <button
                type="button"
                onClick={closeCameraModal}
                aria-label="Close camera"
                className="rounded-md p-1 text-navy/70 hover:bg-mist hover:text-navy"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="bg-black">
              {cameraError ? (
                <div className="p-6 text-center text-sm text-white/90">
                  {cameraError}
                </div>
              ) : (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="max-h-[60vh] w-full object-contain"
                />
              )}
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-3">
              <Button type="button" variant="outline" onClick={closeCameraModal}>
                Cancel
              </Button>
              {!cameraError ? (
                <Button
                  type="button"
                  variant="primary"
                  leftIcon={<Camera className="h-4 w-4" />}
                  onClick={() => void captureCameraFrame()}
                >
                  Capture Photo
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </AuthPageShell>
  );
}
