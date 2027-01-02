import { nestApiUrl } from "@/app/lib/backend-auth";

export type NestPublicError = {
  code: string;
  message: string;
  status: number;
};

export type GuestOtpResponse = {
  ok: true;
  delivered: boolean;
  previewCode?: string;
};

export type GuestVerifyResponse = {
  guestToken: string;
  phone: string;
};

export type GuestAccidentResponse = {
  id: string;
  referenceNumber: string;
  phone: string;
  location: string;
  summary: string;
  plateNumber: string | null;
  latitude: number | null;
  longitude: number | null;
  photoMimeType?: string | null;
  status: string;
  createdAt: string;
};

export type ContactResponse = {
  id: string;
  referenceNumber: string;
  createdAt: string;
};

export function isNestPublicError(error: unknown): error is NestPublicError {
  return Boolean(
    error &&
      typeof error === "object" &&
      typeof (error as NestPublicError).message === "string" &&
      typeof (error as NestPublicError).status === "number"
  );
}

export function publicErrorMessage(error: unknown, fallback: string): string {
  if (isNestPublicError(error)) return error.message;
  if (error instanceof Error) return error.message;
  return fallback;
}

async function postPublic<T>(path: string, body: unknown, fallback: string): Promise<T> {
  const response = await fetch(nestApiUrl(path), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const record = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    const statusHint =
      response.status === 409
        ? "This Traffic Police station code or administrator is already registered. Use a unique station code."
        : response.status === 413
          ? "Uploaded file is too large (keep it under 3 MB)."
          : response.status === 502 || response.status === 503 || response.status === 504
            ? "Backend service is starting or unavailable. Wait a minute and retry."
            : `${fallback} (HTTP ${response.status})`;
    throw {
      code: typeof record.code === "string" ? record.code : "HTTP_ERROR",
      message:
        typeof record.message === "string"
          ? record.message
          : Array.isArray(record.message)
            ? record.message.join(", ")
            : statusHint,
      status: response.status,
    } satisfies NestPublicError;
  }
  return data as T;
}

export function nestRequestGuestOtp(phone: string): Promise<GuestOtpResponse> {
  return postPublic(
    "/api/v1/public/guest-accidents/otp",
    { phone },
    "Unable to send a verification code."
  );
}

export function nestVerifyGuestOtp(
  phone: string,
  otpCode: string
): Promise<GuestVerifyResponse> {
  return postPublic(
    "/api/v1/public/guest-accidents/otp/verify",
    { phone, otpCode },
    "Unable to verify the phone code."
  );
}

export type AccidentPhotoClassification =
  | "ACCIDENT_DAMAGE"
  | "PROPERTY_DAMAGE"
  | "UNDAMAGED_VEHICLE"
  | "NOT_ACCIDENT"
  | "SCREEN_OR_POSTER"
  | "BLURRY_OR_DARK";

export function nestDescribeGuestAccidentPhoto(input: {
  guestToken: string;
  imageBase64: string;
  imageMimeType: "image/jpeg" | "image/png";
}): Promise<{
  description: string;
  isAccidentOrDamage?: boolean;
  classification?: AccidentPhotoClassification;
  flaggedForStaffReview?: boolean;
  message?: string;
}> {
  return postPublic(
    "/api/v1/public/guest-accidents/describe",
    {
      guestToken: input.guestToken,
      imageBase64: input.imageBase64,
      imageMimeType: input.imageMimeType,
    },
    "AI could not write the description from this photo right now. Type what happened below, then submit."
  );
}

export function nestSubmitGuestAccident(input: {
  guestToken: string;
  location: string;
  summary: string;
  plateNumber?: string;
  latitude: number;
  longitude: number;
  imageBase64: string;
  imageMimeType: "image/jpeg" | "image/png";
}): Promise<GuestAccidentResponse> {
  return postPublic(
    "/api/v1/public/guest-accidents",
    {
      guestToken: input.guestToken,
      location: input.location,
      summary: input.summary,
      plateNumber: input.plateNumber,
      latitude: input.latitude,
      longitude: input.longitude,
      imageBase64: input.imageBase64,
      imageMimeType: input.imageMimeType,
    },
    "Unable to submit the guest accident report."
  );
}

export function nestSubmitContact(input: {
  fullName: string;
  email: string;
  phone?: string;
  topic: string;
  message: string;
}): Promise<ContactResponse> {
  return postPublic("/api/v1/public/contact", input, "Unable to send the message.");
}

export type PublicBillingPlan = {
  id: string;
  code: string;
  name: string;
  description: string;
  monthlyPriceEtb: number;
  yearlyPriceEtb: number;
  maxUsers: number | null;
  maxCustomers: number | null;
  maxClaimsPerMonth: number | null;
  maxBranches?: number | null;
  maxStorageMb?: number | null;
  modules?: string[];
  supportLevel?: string;
  trialEligible?: boolean;
  trialDays?: number;
  features: string[];
};

export async function nestListPublicPlans(): Promise<PublicBillingPlan[]> {
  const response = await fetch(nestApiUrl("/api/v1/public/plans"), {
    cache: "no-store",
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(data)) {
    throw {
      code: "HTTP_ERROR",
      message: "Unable to load subscription plans.",
      status: response.status,
    } satisfies NestPublicError;
  }
  return data as PublicBillingPlan[];
}

export type RegisterPoliceOrganizationInput = {
  name: string;
  stationCode?: string;
  jurisdiction?: string;
  region: string;
  city: string;
  subCityOrZone?: string;
  woreda?: string;
  address: string;
  contactEmail: string;
  contactPhone: string;
  adminFirstName: string;
  adminLastName: string;
  adminEmail: string;
  adminPhone: string;
  password: string;
  authorizationDocFileName: string;
  authorizationDocMimeType: "image/jpeg" | "image/png" | "application/pdf";
  authorizationDocBase64: string;
};

export type RegisterPoliceOrganizationResponse = {
  organization: {
    id: string;
    name: string;
    stationCode: string;
    status: string;
  };
  initialAdmin: {
    id: string;
    email: string | null;
    phone: string | null;
  };
};

export function nestRegisterPoliceOrganization(
  input: RegisterPoliceOrganizationInput
): Promise<RegisterPoliceOrganizationResponse> {
  return postPublic(
    "/api/v1/public/police/register",
    input,
    "Unable to register the Traffic Police organization."
  );
}

export type AssessorApplicationDocUpload = {
  docType:
    | "BUSINESS_REGISTRATION"
    | "PROFESSIONAL_LICENSE"
    | "TIN_CERTIFICATE"
    | "REPRESENTATIVE_ID"
    | "QUALIFICATION_CERTIFICATE";
  fileName: string;
  mimeType: "image/jpeg" | "image/png" | "application/pdf";
  fileBase64: string;
};

export type SubmitAssessorApplicationInput = {
  saveAsDraft?: boolean;
  legalCompanyName: string;
  tradeName?: string;
  businessRegNumber: string;
  tinNumber: string;
  businessType: string;
  yearEstablished: number;
  businessAddress: string;
  region: string;
  city: string;
  businessEmail: string;
  businessPhone: string;
  licenseNumber: string;
  issuingAuthority: string;
  licenseIssueDate: string;
  licenseExpiryDate: string;
  specializations: string[];
  repFullName: string;
  repPosition: string;
  repEmail: string;
  repPhone: string;
  repAuthorized: boolean;
  documents: AssessorApplicationDocUpload[];
};

export type AssessorApplicationStatusResponse = {
  id: string;
  referenceNumber: string;
  status: string;
  legalCompanyName: string;
  licenseNumber: string;
  licenseExpiryDate: string;
  isLicenseExpired: boolean;
  reviewNotes: string | null;
  rejectionReason: string | null;
  submittedAt: string | null;
  documents: Array<{
    id: string;
    docType: string;
    fileName: string;
    mimeType: string;
    uploadedAt: string;
  }>;
};

export function nestSubmitAssessorFirmApplication(
  input: SubmitAssessorApplicationInput
): Promise<AssessorApplicationStatusResponse> {
  return postPublic(
    "/api/v1/public/assessors/applications",
    input,
    "Unable to submit the assessor firm application."
  );
}

export async function nestCheckAssessorApplicationStatus(
  ref: string,
  email: string
): Promise<AssessorApplicationStatusResponse> {
  const qs = new URLSearchParams({
    ref: ref.trim(),
    email: email.trim(),
  });
  const response = await fetch(
    nestApiUrl(`/api/v1/public/assessors/applications/status?${qs.toString()}`),
    { cache: "no-store" }
  );
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const record =
      data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    throw {
      code: typeof record.code === "string" ? record.code : "HTTP_ERROR",
      message:
        typeof record.message === "string"
          ? record.message
          : "Application not found for the provided reference and email.",
      status: response.status,
    } satisfies NestPublicError;
  }
  return data as AssessorApplicationStatusResponse;
}

export function nestResubmitAssessorApplication(
  ref: string,
  input: {
    email: string;
    licenseNumber?: string;
    licenseExpiryDate?: string;
    documents?: AssessorApplicationDocUpload[];
  }
): Promise<AssessorApplicationStatusResponse> {
  return postPublic(
    `/api/v1/public/assessors/applications/${encodeURIComponent(ref.trim())}/resubmit`,
    input,
    "Unable to resubmit the assessor firm application."
  );
}
