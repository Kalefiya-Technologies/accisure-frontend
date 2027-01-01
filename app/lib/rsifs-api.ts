import { nestFetch, nestFetchBlob } from "@/app/lib/nest-fetch";

export type RsifsDashboard = {
  totalReferrals: number;
  pendingReferrals: number;
  acceptedReferrals: number;
  rejectedReferrals: number;
  eligibleCases: number;
  awaitingAssessment: number;
  awaitingApproval: number;
  approvedCompensation: number;
  pendingPayments: number;
  completedCases: number;
};

export function rsifsDashboard() {
  return nestFetch<RsifsDashboard>("/api/v1/rsifs/dashboard");
}

export function rsifsOrganization() {
  return nestFetch<Record<string, unknown>>("/api/v1/rsifs/organization");
}

export function updateRsifsOrganization(body: Record<string, unknown>) {
  return nestFetch("/api/v1/rsifs/organization", {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function rsifsEmployees() {
  return nestFetch<Array<Record<string, unknown>>>("/api/v1/rsifs/employees");
}

export function createRsifsEmployee(body: Record<string, unknown>) {
  return nestFetch<Record<string, unknown>>("/api/v1/rsifs/employees", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function setRsifsEmployeeStatus(id: string, status: string) {
  return nestFetch(`/api/v1/rsifs/employees/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function setRsifsEmployeeRole(id: string, role: string) {
  return nestFetch(`/api/v1/rsifs/employees/${id}/role`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });
}

export function rsifsAssessors() {
  return nestFetch<Array<{ id: string; firstName: string; lastName: string; employeeId: string }>>(
    "/api/v1/rsifs/assessors"
  );
}

export function rsifsReferrals() {
  return nestFetch<Array<Record<string, unknown>>>("/api/v1/rsifs/referrals");
}

export function rsifsReferral(id: string) {
  return nestFetch<Record<string, unknown>>(`/api/v1/rsifs/referrals/${id}`);
}

export function receiveRsifsReferral(id: string) {
  return nestFetch(`/api/v1/rsifs/referrals/${id}/receive`, { method: "POST" });
}

export function reviewRsifsReferral(id: string, status: string, reason?: string) {
  return nestFetch(`/api/v1/rsifs/referrals/${id}/review`, {
    method: "POST",
    body: JSON.stringify({ status, reason }),
  });
}

export function registerRsifsCase(referralId: string, victimId: string, claimType: string) {
  return nestFetch(`/api/v1/rsifs/referrals/${referralId}/cases`, {
    method: "POST",
    body: JSON.stringify({ victimId, claimType }),
  });
}

export function createRsifsReferral(body: Record<string, unknown>) {
  return nestFetch("/api/v1/rsifs/referrals", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function addRsifsVictim(referralId: string, body: Record<string, unknown>) {
  return nestFetch(`/api/v1/rsifs/referrals/${referralId}/victims`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function addRsifsBeneficiary(victimId: string, body: Record<string, unknown>) {
  return nestFetch(`/api/v1/rsifs/victims/${victimId}/beneficiaries`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function uploadRsifsReferralDocument(
  referralId: string,
  file: File,
  category: string
) {
  const form = new FormData();
  form.set("file", file);
  form.set("category", category);
  return nestFetch(`/api/v1/rsifs/referrals/${referralId}/documents`, {
    method: "POST",
    body: form,
  });
}

export async function uploadRsifsCaseDocument(caseId: string, file: File, category: string) {
  const form = new FormData();
  form.set("file", file);
  form.set("category", category);
  return nestFetch(`/api/v1/rsifs/cases/${caseId}/documents`, {
    method: "POST",
    body: form,
  });
}

export async function downloadRsifsDocument(id: string, fileName: string) {
  const blob = await nestFetchBlob(`/api/v1/rsifs/documents/${id}/download`);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

export function rsifsCases(status?: string) {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return nestFetch<Array<Record<string, unknown>>>(`/api/v1/rsifs/cases${query}`);
}

export function rsifsCase(id: string) {
  return nestFetch<Record<string, unknown>>(`/api/v1/rsifs/cases/${id}`);
}

export function recordRsifsEligibility(id: string, body: Record<string, unknown>) {
  return nestFetch(`/api/v1/rsifs/cases/${id}/eligibility`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function assignRsifsAssessor(id: string, assessorId: string) {
  return nestFetch(`/api/v1/rsifs/cases/${id}/assign`, {
    method: "POST",
    body: JSON.stringify({ assessorId }),
  });
}

export function saveRsifsAssessment(id: string, body: Record<string, unknown>, submit: boolean) {
  return nestFetch(`/api/v1/rsifs/cases/${id}/assessments${submit ? "/submit" : ""}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function decideRsifsCommittee(id: string, body: Record<string, unknown>) {
  return nestFetch(`/api/v1/rsifs/cases/${id}/committee`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function rsifsApprovals() {
  return nestFetch<Array<Record<string, unknown>>>("/api/v1/rsifs/approvals");
}

export function rsifsFormulas() {
  return nestFetch<Array<Record<string, unknown>>>("/api/v1/rsifs/formulas");
}

export function createRsifsFormula(body: Record<string, unknown>) {
  return nestFetch("/api/v1/rsifs/formulas", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function submitRsifsFormula(id: string) {
  return nestFetch(`/api/v1/rsifs/formulas/versions/${id}/submit`, { method: "POST" });
}

export function decideRsifsFormula(id: string, approve: boolean, reason: string) {
  return nestFetch(`/api/v1/rsifs/formulas/versions/${id}/${approve ? "approve" : "return"}`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function activateRsifsFormula(id: string) {
  return nestFetch(`/api/v1/rsifs/formulas/versions/${id}/activate`, { method: "POST" });
}

export function archiveRsifsFormula(id: string) {
  return nestFetch(`/api/v1/rsifs/formulas/versions/${id}/archive`, { method: "POST" });
}

export function testRsifsFormula(id: string, inputs: Record<string, number>) {
  return nestFetch(`/api/v1/rsifs/formulas/versions/${id}/test`, {
    method: "POST",
    body: JSON.stringify({ inputs }),
  });
}

export function rsifsPaymentQueue() {
  return nestFetch<Array<Record<string, unknown>>>("/api/v1/rsifs/payments/queue");
}

export function rsifsPayments() {
  return nestFetch<Array<Record<string, unknown>>>("/api/v1/rsifs/payments");
}

export function recordRsifsPayment(caseId: string, body: Record<string, unknown>) {
  return nestFetch(`/api/v1/rsifs/cases/${caseId}/payments`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateRsifsPayment(id: string, body: Record<string, unknown>) {
  return nestFetch(`/api/v1/rsifs/payments/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function rsifsReports(query = "") {
  return nestFetch<Record<string, unknown>>(`/api/v1/rsifs/reports${query}`);
}

export function rsifsReportsCsv(query = "") {
  return nestFetchBlob(`/api/v1/rsifs/reports/export.csv${query}`);
}

export function rsifsAudit() {
  return nestFetch<Array<Record<string, unknown>>>("/api/v1/rsifs/audit");
}

export function rsifsNotifications() {
  return nestFetch<Array<Record<string, unknown>>>("/api/v1/rsifs/notifications");
}

export function markRsifsNotificationRead(id: string) {
  return nestFetch(`/api/v1/rsifs/notifications/${id}/read`, { method: "POST" });
}

export function companyRsifsOrganizations() {
  return nestFetch<Array<{ id: string; legalName: string }>>("/api/v1/company/rsifs/organizations");
}

export function createCompanyRsifsReferral(body: Record<string, unknown>) {
  return nestFetch("/api/v1/company/rsifs/referrals", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function companyRsifsReferrals() {
  return nestFetch<Array<Record<string, unknown>>>("/api/v1/company/rsifs/referrals");
}

export function companyRsifsReferral(id: string) {
  return nestFetch<Record<string, unknown>>(`/api/v1/company/rsifs/referrals/${id}`);
}

export function platformRsifsOrganizations() {
  return nestFetch<Array<Record<string, unknown>>>("/api/v1/platform/rsifs/organizations");
}

export function registerPlatformRsifsOrganization(body: Record<string, unknown>) {
  return nestFetch<Record<string, unknown>>("/api/v1/platform/rsifs/organizations", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function setPlatformRsifsStatus(id: string, status: string, reason?: string) {
  return nestFetch(`/api/v1/platform/rsifs/organizations/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status, ...(reason ? { reason } : {}) }),
  });
}

export function resendPlatformRsifsAdminInvitation(id: string) {
  return nestFetch<{ delivery: "Sent" | "Failed" | "Pending" }>(
    `/api/v1/platform/rsifs/organizations/${id}/admin-invitation/resend`,
    { method: "POST" }
  );
}

export function updatePlatformRsifsOrganization(id: string, body: Record<string, unknown>) {
  return nestFetch<Record<string, unknown>>(`/api/v1/platform/rsifs/organizations/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}
