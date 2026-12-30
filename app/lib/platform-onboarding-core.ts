import { isValidEmail, normalizeEthiopianPhone, normalizePermission } from "./auth-core";
import type { Permission, UserRole } from "./auth-types";
import {
  REQUIRED_APPLICATION_DOCUMENTS,
  type ApplicationDocument,
  type ApplicationDocumentType,
  type ApplicationReviewEntry,
  type DocumentVerificationStatus,
  type InsurerApplication,
  type Invitation,
  type InvitationEvent,
  type InvitationStatus,
  type LicenceVerificationMethod,
  type LicenceVerificationRecord,
  type LicenceVerificationResult,
  type PlatformActionResult,
  type PlatformActor,
  type PlatformOnboardingState,
} from "./platform-onboarding-types";

export const DEFAULT_INVITATION_TTL_HOURS = 72;

export const ALLOWED_MANUAL_VERIFICATION_METHODS: LicenceVerificationMethod[] = [
  "Manual Document Inspection",
  "Manual Regulator Public Register Cross-Check",
  "Manual Official Written Confirmation",
];

export const VERIFICATION_RESULTS: LicenceVerificationResult[] = [
  "Verified",
  "Invalid / Mismatch",
  "Expired",
  "Inconclusive",
];

// Compact synchronous SHA-256 for browser + Node token/file fingerprinting.
const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

export function sha256HexSync(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000) >>> 0, false);

  const h = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i += 1) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (hh + s1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + maj) >>> 0;

      hh = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
    h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0;
    h[7] = (h[7] + hh) >>> 0;
  }

  return h.map((word) => word.toString(16).padStart(8, "0")).join("");
}

function hasAdminPermission(actor: PlatformActor | null): boolean {
  if (!actor) return false;
  const set = new Set(
    actor.permissions.map((perm) => normalizePermission(perm as Permission))
  );
  return set.has("user:manage");
}

function nextSeqId(prefix: string, existingIds: string[]): string {
  let max = 0;
  const re = new RegExp(`^${prefix}-(\\d+)$`);
  for (const id of existingIds) {
    const m = re.exec(id);
    if (m) {
      const num = Number.parseInt(m[1], 10);
      if (num > max) max = num;
    }
  }
  return `${prefix}-${String(max + 1).padStart(3, "0")}`;
}

export function generateInviteToken(seedHint: string, nowIso: string): string {
  const bytes = new Uint8Array(18);
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    const fallback = sha256HexSync(`${seedHint}:${nowIso}:${Math.random()}`);
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Number.parseInt(fallback.slice(i * 2, i * 2 + 2), 16);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `inv_${hex}`;
}

function addHoursIso(iso: string, hours: number): string {
  const baseMs = Date.parse(iso);
  const ms = Number.isFinite(baseMs) ? baseMs : Date.now();
  return new Date(ms + hours * 60 * 60 * 1000).toISOString();
}

export function slugifyInsurerId(companyName: string, existingIds: string[]): string {
  const slug = companyName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 18) || "insurer";
  const base = `insurer-${slug}`;
  if (!existingIds.includes(base)) return base;
  let counter = 2;
  while (existingIds.includes(`${base}-${counter}`)) counter += 1;
  return `${base}-${counter}`;
}

export interface SubmitApplicationInput {
  companyName: string;
  registrationNumber: string;
  tinNumber: string;
  headOfficeAddress: string;
  region: string;
  city: string;
  contactPersonName: string;
  contactEmail: string;
  contactPhone: string;
  licenceNumber: string;
  issuingAuthority: string;
  authorizedClasses: string[];
  licenceIssueDate: string;
  licenceExpiryDate: string;
  preferredPlanCode?: string;
  expectedEmployees?: number;
  expectedBranches?: number;
  requiredModules?: string[];
  additionalRequirements?: string;
  documents: Array<{
    docType: ApplicationDocumentType;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    note?: string;
    previewDataUrl?: string;
  }>;
}

export function submitInsurerApplication(
  state: PlatformOnboardingState,
  input: SubmitApplicationInput,
  nowIso: string
): PlatformActionResult<{ state: PlatformOnboardingState; application: InsurerApplication }> {
  if (!input.companyName.trim() || !input.registrationNumber.trim() || !input.licenceNumber.trim()) {
    return { ok: false, error: "Company name, registration number, and licence number are required." };
  }
  if (!isValidEmail(input.contactEmail)) {
    return { ok: false, error: "Enter a valid contact email address." };
  }
  const normalizedPhone = normalizeEthiopianPhone(input.contactPhone);
  if (!normalizedPhone) {
    return { ok: false, error: "Enter a valid Ethiopian phone number in +251 format." };
  }
  if (!input.authorizedClasses.length) {
    return { ok: false, error: "Select at least one authorized motor insurance class." };
  }
  for (const required of REQUIRED_APPLICATION_DOCUMENTS) {
    if (!input.documents.some((d) => d.docType === required.docType)) {
      return { ok: false, error: `Please attach the ${required.label}.` };
    }
  }

  const id = nextSeqId(
    `APP-ETH-${new Date(nowIso).getFullYear()}`,
    state.applications.map((a) => a.id)
  );

  const application: InsurerApplication = {
    id,
    companyName: input.companyName.trim(),
    registrationNumber: input.registrationNumber.trim(),
    tinNumber: input.tinNumber.trim(),
    headOfficeAddress: input.headOfficeAddress.trim(),
    region: input.region.trim() || "Addis Ababa",
    city: input.city.trim() || "Addis Ababa",
    contactPersonName: input.contactPersonName.trim(),
    contactEmail: input.contactEmail.trim().toLowerCase(),
    contactPhone: normalizedPhone,
    licenceNumber: input.licenceNumber.trim(),
    issuingAuthority: input.issuingAuthority.trim() || "National Bank of Ethiopia (NBE)",
    authorizedClasses: [...input.authorizedClasses],
    licenceIssueDate: input.licenceIssueDate,
    licenceExpiryDate: input.licenceExpiryDate,
    status: "Submitted",
    preferredPlanCode: input.preferredPlanCode?.trim() || undefined,
    expectedEmployees: input.expectedEmployees,
    expectedBranches: input.expectedBranches,
    requiredModules: input.requiredModules,
    additionalRequirements: input.additionalRequirements,
    submittedAt: nowIso,
    updatedAt: nowIso,
  };

  let docIds = state.documents.map((d) => d.id);
  const newDocs: ApplicationDocument[] = input.documents.map((doc) => {
    const docId = nextSeqId("APPDOC", docIds);
    docIds = [...docIds, docId];
    return {
      id: docId,
      applicationId: id,
      docType: doc.docType,
      version: 1,
      fileName: doc.fileName,
      mimeType: doc.mimeType || "application/pdf",
      sizeBytes: doc.sizeBytes,
      sha256: sha256HexSync(`${id}:${doc.docType}:${doc.fileName}:${doc.sizeBytes}:${nowIso}`),
      uploadedByRole: "Applicant",
      uploadedAt: nowIso,
      note: doc.note,
      previewDataUrl: doc.previewDataUrl,
      verificationStatus: "Pending Review" as const,
    };
  });

  const reviewEntry: ApplicationReviewEntry = {
    id: nextSeqId("APPREV", state.reviewHistory.map((r) => r.id)),
    applicationId: id,
    action: "Submitted",
    note: `Application submitted by ${application.contactPersonName} (${application.companyName}).`,
    actorId: "APPLICANT",
    actorName: application.contactPersonName,
    occurredAt: nowIso,
  };

  return {
    ok: true,
    data: {
      application,
      state: {
        ...state,
        applications: [application, ...state.applications],
        documents: [...newDocs, ...state.documents],
        reviewHistory: [reviewEntry, ...state.reviewHistory],
      },
    },
    info: `Application ${id} submitted for administrator review.`,
  };
}

export function startApplicationReview(
  state: PlatformOnboardingState,
  actor: PlatformActor | null,
  applicationId: string,
  nowIso: string
): PlatformActionResult<PlatformOnboardingState> {
  if (!hasAdminPermission(actor)) {
    return { ok: false, error: "Only System Administrators can review insurer applications." };
  }
  const app = state.applications.find((a) => a.id === applicationId);
  if (!app) return { ok: false, error: "Insurer application not found." };
  if (app.status !== "Submitted") {
    return { ok: false, error: `Cannot start review from status "${app.status}".` };
  }

  const updated: InsurerApplication = {
    ...app,
    status: "Under Review",
    updatedAt: nowIso,
  };
  const entry: ApplicationReviewEntry = {
    id: nextSeqId("APPREV", state.reviewHistory.map((r) => r.id)),
    applicationId,
    action: "Review Started",
    note: "Application opened for registration, authorization, and manual licence review.",
    actorId: actor!.accountId,
    actorName: actor!.name,
    occurredAt: nowIso,
  };

  return {
    ok: true,
    data: {
      ...state,
      applications: state.applications.map((a) => (a.id === applicationId ? updated : a)),
      reviewHistory: [entry, ...state.reviewHistory],
    },
  };
}

export function requestAdditionalDocuments(
  state: PlatformOnboardingState,
  actor: PlatformActor | null,
  applicationId: string,
  reason: string,
  requestedDocTypes: ApplicationDocumentType[],
  nowIso: string
): PlatformActionResult<PlatformOnboardingState> {
  if (!hasAdminPermission(actor)) {
    return { ok: false, error: "Only System Administrators can request additional documents." };
  }
  const app = state.applications.find((a) => a.id === applicationId);
  if (!app) return { ok: false, error: "Insurer application not found." };
  if (app.status === "Approved" || app.status === "Rejected") {
    return { ok: false, error: `Cannot request additional documents for an already ${app.status.toLowerCase()} application.` };
  }
  if (!reason.trim()) {
    return { ok: false, error: "Provide a clear reason describing which documents are required." };
  }

  const docTypes: ApplicationDocumentType[] =
    requestedDocTypes.length > 0 ? requestedDocTypes : ["Additional Document"];

  const updated: InsurerApplication = {
    ...app,
    status: "Additional Documents Requested",
    requestedDocTypes: docTypes,
    lastAdminRequestNote: reason.trim(),
    updatedAt: nowIso,
  };

  const entry: ApplicationReviewEntry = {
    id: nextSeqId("APPREV", state.reviewHistory.map((r) => r.id)),
    applicationId,
    action: "Additional Documents Requested",
    note: reason.trim(),
    requestedDocTypes: docTypes,
    actorId: actor!.accountId,
    actorName: actor!.name,
    occurredAt: nowIso,
  };

  return {
    ok: true,
    data: {
      ...state,
      applications: state.applications.map((a) => (a.id === applicationId ? updated : a)),
      reviewHistory: [entry, ...state.reviewHistory],
    },
    info: `Additional documents requested for ${app.companyName}.`,
  };
}

export function submitAdditionalDocuments(
  state: PlatformOnboardingState,
  applicationId: string,
  docs: Array<{
    docType: ApplicationDocumentType;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    note?: string;
    previewDataUrl?: string;
  }>,
  applicantNote: string,
  nowIso: string
): PlatformActionResult<PlatformOnboardingState> {
  const app = state.applications.find((a) => a.id === applicationId);
  if (!app) return { ok: false, error: "Insurer application not found." };
  if (app.status !== "Additional Documents Requested" && app.status !== "Under Review" && app.status !== "Submitted") {
    return { ok: false, error: `Cannot upload documents while status is "${app.status}".` };
  }
  if (!docs.length) {
    return { ok: false, error: "Attach at least one document file to submit." };
  }

  let docIds = state.documents.map((d) => d.id);
  const newDocs: ApplicationDocument[] = docs.map((doc) => {
    const priorVersions = state.documents.filter(
      (d) => d.applicationId === applicationId && d.docType === doc.docType
    );
    const maxVersion = priorVersions.reduce((m, d) => Math.max(m, d.version), 0);
    const docId = nextSeqId("APPDOC", docIds);
    docIds = [...docIds, docId];
    return {
      id: docId,
      applicationId,
      docType: doc.docType,
      version: maxVersion + 1,
      fileName: doc.fileName,
      mimeType: doc.mimeType || "application/pdf",
      sizeBytes: doc.sizeBytes,
      sha256: sha256HexSync(`${applicationId}:${doc.docType}:${maxVersion + 1}:${doc.fileName}:${nowIso}`),
      uploadedByRole: "Applicant",
      uploadedAt: nowIso,
      note: doc.note ?? (applicantNote.trim() || undefined),
      previewDataUrl: doc.previewDataUrl,
      verificationStatus: "Pending Review" as const,
    };
  });

  const updated: InsurerApplication = {
    ...app,
    status: "Under Review",
    updatedAt: nowIso,
  };

  const entry: ApplicationReviewEntry = {
    id: nextSeqId("APPREV", state.reviewHistory.map((r) => r.id)),
    applicationId,
    action: "Additional Documents Uploaded",
    note: applicantNote.trim() || `Uploaded ${newDocs.length} follow-up document(s).`,
    actorId: "APPLICANT",
    actorName: app.contactPersonName,
    occurredAt: nowIso,
  };

  return {
    ok: true,
    data: {
      ...state,
      applications: state.applications.map((a) => (a.id === applicationId ? updated : a)),
      documents: [...newDocs, ...state.documents],
      reviewHistory: [entry, ...state.reviewHistory],
    },
    info: "Follow-up documents uploaded; application returned to Under Review.",
  };
}

export interface RecordLicenceVerificationInput {
  verificationMethod: LicenceVerificationMethod;
  verificationDate: string; // YYYY-MM-DD
  result: LicenceVerificationResult;
  notes: string;
}

export function recordLicenceVerification(
  state: PlatformOnboardingState,
  actor: PlatformActor | null,
  applicationId: string,
  input: RecordLicenceVerificationInput,
  nowIso: string
): PlatformActionResult<PlatformOnboardingState> {
  if (!hasAdminPermission(actor)) {
    return { ok: false, error: "Only System Administrators can record licence verification." };
  }
  const app = state.applications.find((a) => a.id === applicationId);
  if (!app) return { ok: false, error: "Insurer application not found." };
  if (app.status === "Approved" || app.status === "Rejected") {
    return { ok: false, error: `Application is already finalized (${app.status}).` };
  }
  if (!ALLOWED_MANUAL_VERIFICATION_METHODS.includes(input.verificationMethod)) {
    return {
      ok: false,
      error: "Automated licence verification is not available in MVP. Select a manual verification method.",
    };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.verificationDate)) {
    return { ok: false, error: "Enter a valid verification date (YYYY-MM-DD)." };
  }
  if (!input.notes.trim()) {
    return { ok: false, error: "Record concise verification notes (what was checked)." };
  }

  const record: LicenceVerificationRecord = {
    id: nextSeqId("LICVER", state.licenceVerifications.map((v) => v.id)),
    applicationId,
    verificationMode: "Manual Document Review",
    verificationMethod: input.verificationMethod,
    verificationDate: input.verificationDate,
    result: input.result,
    notes: input.notes.trim(),
    verifiedByAccountId: actor!.accountId,
    verifiedByName: actor!.name,
    verifiedAt: nowIso,
  };

  const nextStatus = app.status === "Submitted" ? "Under Review" : app.status;
  const updated: InsurerApplication = {
    ...app,
    status: nextStatus,
    updatedAt: nowIso,
  };

  const entry: ApplicationReviewEntry = {
    id: nextSeqId("APPREV", state.reviewHistory.map((r) => r.id)),
    applicationId,
    action: "Licence Verification Recorded",
    note: `[Manual] Result: ${input.result} via ${input.verificationMethod} on ${input.verificationDate}. ${input.notes.trim()}`,
    actorId: actor!.accountId,
    actorName: actor!.name,
    occurredAt: nowIso,
  };

  return {
    ok: true,
    data: {
      ...state,
      applications: state.applications.map((a) => (a.id === applicationId ? updated : a)),
      licenceVerifications: [record, ...state.licenceVerifications],
      reviewHistory: [entry, ...state.reviewHistory],
    },
    info: `Manual licence verification recorded (${input.result}).`,
  };
}

export function getLatestLicenceVerification(
  state: PlatformOnboardingState,
  applicationId: string
): LicenceVerificationRecord | undefined {
  return state.licenceVerifications
    .filter((v) => v.applicationId === applicationId)
    .sort((a, b) => b.verifiedAt.localeCompare(a.verifiedAt))[0];
}

export function decideInsurerApplication(
  state: PlatformOnboardingState,
  actor: PlatformActor | null,
  applicationId: string,
  decision: "Approved" | "Rejected",
  reason: string,
  nowIso: string,
  initialInviteRole: UserRole = "Insurance Officer"
): PlatformActionResult<{
  state: PlatformOnboardingState;
  application: InsurerApplication;
  invitation?: Invitation;
}> {
  if (!hasAdminPermission(actor)) {
    return { ok: false, error: "Only System Administrators can approve or reject insurer applications." };
  }
  const app = state.applications.find((a) => a.id === applicationId);
  if (!app) return { ok: false, error: "Insurer application not found." };
  if (app.status === "Approved" || app.status === "Rejected") {
    return { ok: false, error: `Application is already ${app.status.toLowerCase()}.` };
  }
  if (!reason.trim()) {
    return { ok: false, error: `A written reason is required to ${decision === "Approved" ? "approve" : "reject"} this application.` };
  }

  const latestVerification = getLatestLicenceVerification(state, applicationId);
  if (decision === "Approved") {
    if (!latestVerification || latestVerification.result !== "Verified") {
      return {
        ok: false,
        error: "Cannot approve until a manual licence verification with result \"Verified\" has been recorded.",
      };
    }
  }

  const existingInsurerIds = [
    ...state.applications.map((a) => a.approvedInsurerId).filter((x): x is string => Boolean(x)),
    ...state.invitations.map((i) => i.insurerId),
  ];
  const approvedInsurerId =
    decision === "Approved"
      ? slugifyInsurerId(app.companyName, existingInsurerIds)
      : undefined;

  const updatedApp: InsurerApplication = {
    ...app,
    status: decision,
    decisionReason: reason.trim(),
    decidedByAccountId: actor!.accountId,
    decidedByName: actor!.name,
    decidedAt: nowIso,
    approvedInsurerId,
    updatedAt: nowIso,
  };

  const reviewEntry: ApplicationReviewEntry = {
    id: nextSeqId("APPREV", state.reviewHistory.map((r) => r.id)),
    applicationId,
    action: decision,
    note: reason.trim(),
    actorId: actor!.accountId,
    actorName: actor!.name,
    occurredAt: nowIso,
  };

  let nextState: PlatformOnboardingState = {
    ...state,
    applications: state.applications.map((a) => (a.id === applicationId ? updatedApp : a)),
    reviewHistory: [reviewEntry, ...state.reviewHistory],
  };

  let createdInvite: Invitation | undefined;
  if (decision === "Approved" && approvedInsurerId) {
    const inviteRes = createInvitation(
      nextState,
      actor,
      {
        insurerId: approvedInsurerId,
        insurerName: app.companyName,
        applicationId: app.id,
        recipientName: app.contactPersonName,
        email: app.contactEmail,
        phone: app.contactPhone,
        role: initialInviteRole,
        ttlHours: DEFAULT_INVITATION_TTL_HOURS,
      },
      nowIso
    );
    if (inviteRes.ok) {
      nextState = inviteRes.data.state;
      createdInvite = inviteRes.data.invitation;
    }
  }

  return {
    ok: true,
    data: {
      state: nextState,
      application: updatedApp,
      invitation: createdInvite,
    },
    info:
      decision === "Approved"
        ? `${app.companyName} approved and onboarding invitation issued to ${app.contactEmail}.`
        : `${app.companyName} application rejected.`,
  };
}

export interface CreateInvitationInput {
  insurerId: string;
  insurerName: string;
  applicationId?: string;
  recipientName: string;
  email: string;
  phone: string;
  role: UserRole;
  ttlHours?: number;
}

export function createInvitation(
  state: PlatformOnboardingState,
  actor: PlatformActor | null,
  input: CreateInvitationInput,
  nowIso: string
): PlatformActionResult<{ state: PlatformOnboardingState; invitation: Invitation; rawToken: string }> {
  if (!hasAdminPermission(actor)) {
    return { ok: false, error: "Only System Administrators can create onboarding invitations." };
  }
  if (!input.insurerName.trim() || !input.recipientName.trim()) {
    return { ok: false, error: "Insurer name and recipient name are required." };
  }
  if (!isValidEmail(input.email)) {
    return { ok: false, error: "Enter a valid invitee email address." };
  }
  const normalizedPhone = normalizeEthiopianPhone(input.phone);
  if (!normalizedPhone) {
    return { ok: false, error: "Enter a valid Ethiopian phone number in +251 format." };
  }

  const ttl = Math.max(1, input.ttlHours ?? DEFAULT_INVITATION_TTL_HOURS);
  const id = nextSeqId("INV", state.invitations.map((i) => i.id));
  const rawToken = generateInviteToken(`${id}:${input.email}`, nowIso);
  const tokenHash = sha256HexSync(rawToken);
  const expiresAt = addHoursIso(nowIso, ttl);

  const invitation: Invitation = {
    id,
    insurerId: input.insurerId.trim(),
    insurerName: input.insurerName.trim(),
    applicationId: input.applicationId,
    recipientName: input.recipientName.trim(),
    email: input.email.trim().toLowerCase(),
    phone: normalizedPhone,
    role: input.role,
    tokenHash,
    demoToken: rawToken,
    status: "Pending",
    resendCount: 0,
    expiresAt,
    createdByAccountId: actor!.accountId,
    createdByName: actor!.name,
    createdAt: nowIso,
  };

  const event: InvitationEvent = {
    id: nextSeqId("INVEVT", state.invitationEvents.map((e) => e.id)),
    invitationId: id,
    eventType: "Created",
    actorId: actor!.accountId,
    actorName: actor!.name,
    note: `Invitation created for ${invitation.email} (${invitation.role}) at ${invitation.insurerName}.`,
    expiresAt,
    tokenHashSnapshot: tokenHash,
    occurredAt: nowIso,
  };

  return {
    ok: true,
    data: {
      invitation,
      rawToken,
      state: {
        ...state,
        invitations: [invitation, ...state.invitations],
        invitationEvents: [event, ...state.invitationEvents],
      },
    },
    info: `Invitation ${id} created for ${invitation.email}.`,
  };
}

export function resendInvitation(
  state: PlatformOnboardingState,
  actor: PlatformActor | null,
  invitationId: string,
  nowIso: string,
  ttlHours: number = DEFAULT_INVITATION_TTL_HOURS
): PlatformActionResult<{ state: PlatformOnboardingState; invitation: Invitation; rawToken: string }> {
  if (!hasAdminPermission(actor)) {
    return { ok: false, error: "Only System Administrators can resend invitations." };
  }
  const invite = state.invitations.find((i) => i.id === invitationId);
  if (!invite) return { ok: false, error: "Invitation not found." };
  if (invite.status === "Accepted") {
    return { ok: false, error: "Cannot resend an invitation that has already been accepted." };
  }
  if (invite.status === "Revoked") {
    return { ok: false, error: "Cannot resend a revoked invitation. Create a new invitation instead." };
  }

  const rawToken = generateInviteToken(`${invite.id}:resend:${invite.resendCount + 1}`, nowIso);
  const tokenHash = sha256HexSync(rawToken);
  const expiresAt = addHoursIso(nowIso, Math.max(1, ttlHours));

  const updated: Invitation = {
    ...invite,
    tokenHash,
    demoToken: rawToken,
    status: "Resent",
    resendCount: invite.resendCount + 1,
    expiresAt,
    lastResentAt: nowIso,
    expiredAt: undefined,
  };

  const event: InvitationEvent = {
    id: nextSeqId("INVEVT", state.invitationEvents.map((e) => e.id)),
    invitationId: invite.id,
    eventType: "Resent",
    actorId: actor!.accountId,
    actorName: actor!.name,
    note: `Invitation resent (#${updated.resendCount}); previous token invalidated and expiry extended.`,
    expiresAt,
    tokenHashSnapshot: tokenHash,
    occurredAt: nowIso,
  };

  return {
    ok: true,
    data: {
      invitation: updated,
      rawToken,
      state: {
        ...state,
        invitations: state.invitations.map((i) => (i.id === invitationId ? updated : i)),
        invitationEvents: [event, ...state.invitationEvents],
      },
    },
    info: `Invitation ${invite.id} resent with a fresh token.`,
  };
}

export function sweepExpiredInvitations(
  state: PlatformOnboardingState,
  nowIso: string
): { state: PlatformOnboardingState; expiredCount: number } {
  const nowMs = Date.parse(nowIso);
  if (!Number.isFinite(nowMs)) return { state, expiredCount: 0 };

  let evtIds = state.invitationEvents.map((e) => e.id);
  const newEvents: InvitationEvent[] = [];
  let expiredCount = 0;

  const nextInvitations = state.invitations.map((invite) => {
    const isActiveStatus = invite.status === "Pending" || invite.status === "Resent";
    if (!isActiveStatus) return invite;
    const expMs = Date.parse(invite.expiresAt);
    if (!Number.isFinite(expMs) || nowMs < expMs) return invite;

    expiredCount += 1;
    const evtId = nextSeqId("INVEVT", evtIds);
    evtIds = [...evtIds, evtId];
    newEvents.push({
      id: evtId,
      invitationId: invite.id,
      eventType: "Expired",
      actorId: "SYSTEM_SWEEP",
      actorName: "Expiry Monitor",
      note: `Invitation expired automatically at ${invite.expiresAt} without acceptance.`,
      expiresAt: invite.expiresAt,
      tokenHashSnapshot: invite.tokenHash,
      occurredAt: nowIso,
    });

    return {
      ...invite,
      status: "Expired" as const,
      expiredAt: nowIso,
    };
  });

  if (expiredCount === 0) return { state, expiredCount: 0 };

  return {
    expiredCount,
    state: {
      ...state,
      invitations: nextInvitations,
      invitationEvents: [...newEvents.reverse(), ...state.invitationEvents],
    },
  };
}

export function findInvitationByRawToken(
  state: PlatformOnboardingState,
  rawToken: string
): Invitation | undefined {
  const trimmed = rawToken.trim();
  if (!trimmed) return undefined;
  const hash = sha256HexSync(trimmed);
  return state.invitations.find((i) => i.tokenHash === hash);
}

export function acceptInvitation(
  state: PlatformOnboardingState,
  rawToken: string,
  acceptedUserId: string,
  acceptedUserName: string,
  nowIso: string
): PlatformActionResult<{ state: PlatformOnboardingState; invitation: Invitation }> {
  const invite = findInvitationByRawToken(state, rawToken);
  if (!invite) {
    return { ok: false, error: "Invalid or superseded invitation token." };
  }
  if (invite.status === "Accepted") {
    return { ok: false, error: "This invitation has already been accepted." };
  }
  if (invite.status === "Revoked") {
    return { ok: false, error: "This invitation has been revoked by an administrator." };
  }

  const nowMs = Date.parse(nowIso);
  const expMs = Date.parse(invite.expiresAt);
  if (invite.status === "Expired" || (Number.isFinite(nowMs) && Number.isFinite(expMs) && nowMs >= expMs)) {
    return {
      ok: false,
      error: "This invitation has expired. Ask a System Administrator to resend it.",
    };
  }

  const updated: Invitation = {
    ...invite,
    status: "Accepted",
    acceptedAt: nowIso,
    acceptedUserId,
  };

  const acceptEvent: InvitationEvent = {
    id: nextSeqId("INVEVT", state.invitationEvents.map((e) => e.id)),
    invitationId: invite.id,
    eventType: "Accepted",
    actorId: acceptedUserId,
    actorName: acceptedUserName,
    note: `Invitation accepted by ${acceptedUserName} (${invite.email}) for role ${invite.role}.`,
    expiresAt: invite.expiresAt,
    tokenHashSnapshot: invite.tokenHash,
    occurredAt: nowIso,
  };

  return {
    ok: true,
    data: {
      invitation: updated,
      state: {
        ...state,
        invitations: state.invitations.map((i) => (i.id === invite.id ? updated : i)),
        invitationEvents: [acceptEvent, ...state.invitationEvents],
      },
    },
    info: `Invitation accepted. Account activated for ${invite.insurerName}.`,
  };
}

export function revokeInvitation(
  state: PlatformOnboardingState,
  actor: PlatformActor | null,
  invitationId: string,
  reason: string,
  nowIso: string
): PlatformActionResult<PlatformOnboardingState> {
  if (!hasAdminPermission(actor)) {
    return { ok: false, error: "Only System Administrators can revoke invitations." };
  }
  const invite = state.invitations.find((i) => i.id === invitationId);
  if (!invite) return { ok: false, error: "Invitation not found." };
  if (invite.status === "Accepted") {
    return { ok: false, error: "Cannot revoke an already accepted invitation." };
  }
  if (!reason.trim()) {
    return { ok: false, error: "Provide a reason for revoking this invitation." };
  }

  const updated: Invitation = {
    ...invite,
    status: "Revoked",
    revokedAt: nowIso,
    revokeReason: reason.trim(),
  };

  const event: InvitationEvent = {
    id: nextSeqId("INVEVT", state.invitationEvents.map((e) => e.id)),
    invitationId: invite.id,
    eventType: "Revoked",
    actorId: actor!.accountId,
    actorName: actor!.name,
    note: `Invitation revoked: ${reason.trim()}`,
    expiresAt: invite.expiresAt,
    tokenHashSnapshot: invite.tokenHash,
    occurredAt: nowIso,
  };

  return {
    ok: true,
    data: {
      ...state,
      invitations: state.invitations.map((i) => (i.id === invitationId ? updated : i)),
      invitationEvents: [event, ...state.invitationEvents],
    },
    info: `Invitation ${invite.id} revoked.`,
  };
}

export function updateDocumentVerification(
  state: PlatformOnboardingState,
  actor: PlatformActor | null,
  documentId: string,
  verificationStatus: DocumentVerificationStatus,
  reviewerFeedback: string,
  nowIso: string
): PlatformActionResult<PlatformOnboardingState> {
  if (!hasAdminPermission(actor)) {
    return {
      ok: false,
      error: "Only System Administrators can update document verification status.",
    };
  }
  const document = state.documents.find((entry) => entry.id === documentId);
  if (!document) return { ok: false, error: "Document not found." };
  if (
    verificationStatus !== "Verified" &&
    verificationStatus !== "Pending Review" &&
    !reviewerFeedback.trim()
  ) {
    return {
      ok: false,
      error: "Add reviewer feedback when rejecting or requesting a re-upload.",
    };
  }

  const updated = {
    ...document,
    verificationStatus,
    reviewerFeedback: reviewerFeedback.trim() || undefined,
    verifiedByName: actor!.name,
    verifiedAt: nowIso,
  };

  const entry: ApplicationReviewEntry = {
    id: nextSeqId("APPREV", state.reviewHistory.map((r) => r.id)),
    applicationId: document.applicationId,
    action: "Document Verification Updated",
    note: `Document ${document.fileName} marked ${verificationStatus}${
      reviewerFeedback.trim() ? `: ${reviewerFeedback.trim()}` : ""
    }.`,
    actorId: actor!.accountId,
    actorName: actor!.name,
    occurredAt: nowIso,
  };

  return {
    ok: true,
    data: {
      ...state,
      documents: state.documents.map((entryDoc) =>
        entryDoc.id === documentId ? updated : entryDoc
      ),
      reviewHistory: [entry, ...state.reviewHistory],
    },
    info: `Document marked as ${verificationStatus}.`,
  };
}

export function buildDemoInvitationLink(rawToken: string, origin?: string): string {
  const base =
    origin ??
    (typeof window !== "undefined" ? window.location.origin : "http://localhost:3000");
  return `${base}/invite/accept?token=${encodeURIComponent(rawToken)}`;
}

export function invitationDisplayStatus(status: InvitationStatus): string {
  return status === "Accepted" ? "Activated" : status;
}
