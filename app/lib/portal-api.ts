import { nestApiUrl } from "@/app/lib/backend-auth";
import { nestFetch, nestFetchBlob } from "@/app/lib/nest-fetch";

export type PortalVerificationState = {
  ok: true;
  emailVerified: boolean;
  phoneVerified: boolean;
  active: boolean;
};

export type PortalDashboardPayload = {
  profile: {
    id: string;
    email: string;
    phone: string | null;
    emailVerified: boolean;
    phoneVerified: boolean;
    status: string;
  };
  customers: Array<{
    id: string;
    insurerId: string;
    insurerName: string;
    firstName: string;
    middleName: string | null;
    lastName: string;
    email: string;
    phone: string;
    verificationStatus: string;
    accountStatus: string;
    accidentCategories: Array<{ id: string; name: string; active: boolean }>;
    vehicles: Array<{
      id: string;
      registrationNumber: string;
      make: string;
      model: string;
      year: number;
      status: string;
    }>;
    policies: Array<{
      id: string;
      policyNumber: string;
      productType: string;
      status: string;
      startDate: string;
      endDate: string;
      currency: string;
    }>;
    claims: Array<{
      id: string;
      referenceNumber: string;
      status: string;
      submittedAt: string;
      description: string;
      appealCount: number;
      accidentId: string;
      updatedAt: string;
    }>;
    accidents: Array<{
      id: string;
      referenceNumber: string;
      status: string;
      accidentDate: string;
      location: string;
      description: string;
    }>;
  }>;
  settlements: Array<{
    id: string;
    insurerId: string;
    claimReference: string;
    amount: string;
    currency: string;
    status: string;
    payeeName: string;
    paidAt: string | null;
    updatedAt: string;
  }>;
};

export type PortalClaimDetail = {
  id: string;
  referenceNumber: string;
  status: string;
  appealCount: number;
  accidentId: string;
  accidentReference: string;
  description: string;
  damageType: string;
  submittedAt: string;
  accidentDate: string;
  updatedAt: string;
  decisions: Array<{
    id: string;
    action: string;
    fromStatus: string | null;
    toStatus: string;
    note: string;
    createdAt: string;
  }>;
  attachments: Array<{
    id: string;
    category: string;
    fileName: string;
    downloadPath: string;
    createdAt: string;
  }>;
};

export type PortalAccidentDetail = {
  access: string;
  id: string;
  referenceNumber: string;
  status: string;
  accidentDate: string;
  accidentTime: string;
  location: string;
  region: string;
  city: string;
  categoryName: string;
  description: string;
  attachments: Array<{
    id: string;
    category: string;
    fileName: string;
    downloadPath: string;
    uploadedAt: string;
  }>;
};

export type PortalCustomerDocument = {
  id: string;
  fileName: string;
  purpose: string;
  downloadPath: string;
  uploadedAt: string;
};

async function postCustomerAuth<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(nestApiUrl(`/api/v1/auth/customer/${path}`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      data && typeof data === "object" && typeof (data as { message?: unknown }).message === "string"
        ? (data as { message: string }).message
        : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return data as T;
}

export function registerCustomerPortal(input: {
  email: string;
  password: string;
  phone: string;
  firstName: string;
  lastName: string;
}): Promise<{ ok: true }> {
  return postCustomerAuth("register", input);
}

export function verifyCustomerEmail(input: {
  email: string;
  otpCode: string;
}): Promise<PortalVerificationState> {
  return postCustomerAuth("verify-email", input);
}

export function verifyCustomerPhone(input: {
  email: string;
  otpCode: string;
}): Promise<PortalVerificationState> {
  return postCustomerAuth("verify-phone", input);
}

export function resendCustomerOtp(input: {
  email: string;
  channel: "email" | "phone";
}): Promise<{ ok: true }> {
  return postCustomerAuth("resend", input);
}

export function fetchCustomerPortalDashboard(): Promise<PortalDashboardPayload> {
  return nestFetch<PortalDashboardPayload>("/api/v1/portal/dashboard");
}

export function fetchPortalClaim(id: string): Promise<PortalClaimDetail> {
  return nestFetch<PortalClaimDetail>(`/api/v1/portal/claims/${id}`);
}

export function appealPortalClaim(
  id: string,
  note: string,
  expectedUpdatedAt: string
): Promise<PortalClaimDetail> {
  return nestFetch<PortalClaimDetail>(`/api/v1/portal/claims/${id}/appeal`, {
    method: "POST",
    body: JSON.stringify({ note, expectedUpdatedAt }),
  });
}

export function fetchPortalAccident(id: string): Promise<PortalAccidentDetail> {
  return nestFetch<PortalAccidentDetail>(`/api/v1/portal/accidents/${id}`);
}

export function reportPortalAccident(input: {
  customerId: string;
  accidentDate: string;
  accidentTime: string;
  location: string;
  region: string;
  city: string;
  categoryName: string;
  description: string;
  driverName: string;
  driverPhone?: string;
  vehicleId: string;
  otherPlate?: string;
  policeReportRef?: string;
  latitude: number;
  longitude: number;
}): Promise<PortalAccidentDetail> {
  return nestFetch<PortalAccidentDetail>("/api/v1/portal/accidents", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updatePortalProfile(phone: string): Promise<{
  profile: PortalDashboardPayload["profile"];
  phoneVerificationRequired: boolean;
}> {
  return nestFetch("/api/v1/portal/profile", {
    method: "PATCH",
    body: JSON.stringify({ phone }),
  });
}

export function changePortalPassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ ok: true }> {
  return nestFetch("/api/v1/portal/profile/password", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function listPortalDocuments(customerId: string): Promise<PortalCustomerDocument[]> {
  return nestFetch(`/api/v1/portal/customers/${customerId}/documents`);
}

export function uploadPortalForm<T>(path: string, form: FormData): Promise<T> {
  return nestFetch<T>(path, { method: "POST", body: form });
}

export function downloadPortalFile(path: string): Promise<Blob> {
  return nestFetchBlob(path);
}
