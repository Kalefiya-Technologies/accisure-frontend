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

const STORAGE_KEY = "accisure.platformSupport.v1";

const SEED: SupportRequest[] = [
  {
    id: "SUP-1042",
    companyId: "insurer-demo-002",
    companyName: "Northstar General",
    subject: "Cannot resend company administrator invitation",
    status: "Open",
    updatedAt: "2026-12-09T09:10:00.000Z",
    thread: [
      {
        at: "2026-12-09T09:10:00.000Z",
        author: "Northstar General",
        message: "The invitation email for our company administrator expired. Please resend it.",
      },
    ],
  },
  {
    id: "SUP-1038",
    companyId: "insurer-ethiosafe-demo",
    companyName: "EthioSafe Comprehensive S.C.",
    subject: "Workspace shows suspended after renewal",
    status: "In Progress",
    updatedAt: "2026-12-08T15:40:00.000Z",
    thread: [
      {
        at: "2026-12-08T14:05:00.000Z",
        author: "EthioSafe Comprehensive S.C.",
        message: "Staff cannot sign in after we submitted the renewal documents.",
      },
      {
        at: "2026-12-08T15:40:00.000Z",
        author: "Platform Support",
        message: "We are checking the subscription status. The workspace remains suspended until billing is current.",
      },
    ],
  },
  {
    id: "SUP-1011",
    companyId: "insurer-demo-001",
    companyName: "Harbor Mutual",
    subject: "Need a second branch listed on the workspace",
    status: "Resolved",
    updatedAt: "2026-11-18T11:00:00.000Z",
    thread: [
      {
        at: "2026-11-18T11:00:00.000Z",
        author: "Platform Support",
        message: "Branch count updated. Company staff can manage branch operations inside their workspace.",
      },
    ],
  },
];

export function readSupportRequests(): SupportRequest[] {
  if (typeof window === "undefined") return SEED.map((item) => ({ ...item, thread: [...item.thread] }));
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED.map((item) => ({ ...item, thread: [...item.thread] }));
    const parsed = JSON.parse(raw) as SupportRequest[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED;
  } catch {
    return SEED;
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
