export type SupportRequestStatus =
  | "Open"
  | "In Progress"
  | "Waiting for Company"
  | "Resolved"
  | "Closed";

export interface SupportRequest {
  id: string;
  companyId: string;
  companyName: string;
  subject: string;
  status: SupportRequestStatus;
  updatedAt: string;
  thread: { at: string; author: string; message: string }[];
}

const STORAGE_KEY = "accisure.platformSupport.v2";

export function readSupportRequests(): SupportRequest[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SupportRequest[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSupportRequests(requests: SupportRequest[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
}

export function updateSupportRequest(
  id: string,
  status: SupportRequestStatus,
  message: string
): SupportRequest[] {
  const next = readSupportRequests().map((request) => {
    if (request.id !== id) return request;
    return {
      ...request,
      status,
      updatedAt: new Date().toISOString(),
      thread: [
        ...request.thread,
        {
          at: new Date().toISOString(),
          author: "Platform Administrator",
          message,
        },
      ],
    };
  });
  writeSupportRequests(next);
  return next;
}
