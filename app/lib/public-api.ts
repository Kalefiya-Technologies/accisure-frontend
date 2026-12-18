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
    throw {
      code: typeof record.code === "string" ? record.code : "HTTP_ERROR",
      message:
        typeof record.message === "string"
          ? record.message
          : Array.isArray(record.message)
            ? record.message.join(", ")
            : fallback,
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

export function nestSubmitGuestAccident(input: {
  guestToken: string;
  location: string;
  summary: string;
  plateNumber?: string;
  latitude: number;
  longitude: number;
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
