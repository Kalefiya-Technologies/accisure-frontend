import { labels } from "@/app/lib/api-labels";
import { nestFetch } from "@/app/lib/nest-fetch";
import type { AiAssessorDecision, AiAssessment, EvidenceDecision, EvidenceReview } from "@/app/lib/staff-workflow-core";

const CRM = "/api/v1/company";
const SEVERITY = labels({ MINOR: "Minor", MODERATE: "Moderate", SEVERE: "Severe", TOTAL_LOSS: "Total loss" } as const);
const DECISION = labels({ PENDING: "Pending", ACCEPTED: "Accepted", EDITED: "Edited", REJECTED: "Rejected" } as const);
const EVIDENCE = labels({ ACCEPTED: "Accepted", REJECTED: "Rejected", CLARIFICATION_REQUESTED: "Clarification requested" } as const);
export const ASSESSMENT_SEVERITIES = ["Minor", "Moderate", "Severe", "Total loss"] as const;
export type AssessmentSeverityLabel = (typeof ASSESSMENT_SEVERITIES)[number];
type SeverityCode = "MINOR" | "MODERATE" | "SEVERE" | "TOTAL_LOSS";
type DecisionCode = "PENDING" | "ACCEPTED" | "EDITED" | "REJECTED";
type EvidenceCode = "ACCEPTED" | "REJECTED" | "CLARIFICATION_REQUESTED";
export type NestAssessment = {
  id: string; referenceNumber: string; claimId: string; claimReference: string; accidentId: string;
  damageTypes: string[]; severity: SeverityCode; confidencePercent: number; suggestedParts: string[];
  explanation: string; assessorDecision: DecisionCode; assessorNotes: string;
  final: { damageTypes: string[]; severity: SeverityCode; suggestedParts: string[]; explanation: string } | null;
  createdBy: { id: string; name: string }; createdAt: string; updatedAt: string;
};
export type NestEvidenceReview = {
  id: string; accidentId: string; attachmentId: string; decision: EvidenceCode; note: string;
  reusedPhoto: boolean; actorId: string; createdAt: string;
};
function joinList(values: string[]) { return values.join(", "); }
function splitList(value: string) { return value.split(",").map((part) => part.trim()).filter(Boolean); }
export function parseConfidence(value: string) { return Number(value.trim().replace(/%$/, "")); }
export function mapAssessment(row: NestAssessment): AiAssessment {
  return {
    id: row.id, claimId: row.claimId, accidentId: row.accidentId,
    suggestedParts: joinList(row.suggestedParts), damageTypes: joinList(row.damageTypes),
    severity: SEVERITY.label(row.severity), confidence: `${row.confidencePercent}%`,
    explanation: row.explanation, assessorDecision: DECISION.label(row.assessorDecision),
    assessorNotes: row.assessorNotes, createdAt: row.createdAt, updatedAt: row.updatedAt,
    createdBy: row.createdBy.id, referenceNumber: row.referenceNumber,
    finalDamageTypes: row.final ? joinList(row.final.damageTypes) : undefined,
    finalSeverity: row.final ? SEVERITY.label(row.final.severity) : undefined,
    finalSuggestedParts: row.final ? joinList(row.final.suggestedParts) : undefined,
    finalExplanation: row.final?.explanation,
  };
}
export function mapEvidenceReview(row: NestEvidenceReview): EvidenceReview {
  return { id: row.id, accidentId: row.accidentId, attachmentId: row.attachmentId, decision: EVIDENCE.label(row.decision), note: row.note, reusedPhoto: row.reusedPhoto, createdAt: row.createdAt, actorId: row.actorId };
}
export async function listAssessments() {
  return (await nestFetch<NestAssessment[]>(`${CRM}/assessments?take=1000`)).map(mapAssessment);
}
export async function createAssessment(claimId: string, input: { damageTypes: string; severity: string; confidence: string; suggestedParts: string; explanation: string }) {
  const row = await nestFetch<NestAssessment>(`${CRM}/claims/${claimId}/assessments`, { method: "POST", body: JSON.stringify({ damageTypes: splitList(input.damageTypes), severity: SEVERITY.code(input.severity as AssessmentSeverityLabel), confidencePercent: parseConfidence(input.confidence), suggestedParts: splitList(input.suggestedParts), explanation: input.explanation.trim() }) });
  return mapAssessment(row);
}
export async function decideAssessment(id: string, input: { decision: AiAssessorDecision; note: string; expectedUpdatedAt: string; damageTypes?: string; severity?: string; suggestedParts?: string; explanation?: string }) {
  const body: Record<string, unknown> = { decision: DECISION.code(input.decision), note: input.note.trim(), expectedUpdatedAt: input.expectedUpdatedAt };
  if (input.decision === "Edited") {
    if (input.damageTypes !== undefined) body.damageTypes = splitList(input.damageTypes);
    if (input.severity) body.severity = SEVERITY.code(input.severity as AssessmentSeverityLabel);
    if (input.suggestedParts !== undefined) body.suggestedParts = splitList(input.suggestedParts);
    if (input.explanation !== undefined) body.explanation = input.explanation.trim();
  }
  return mapAssessment(await nestFetch<NestAssessment>(`${CRM}/assessments/${id}/decision`, { method: "POST", body: JSON.stringify(body) }));
}
export async function listEvidenceReviews(accidentId: string) {
  return (await nestFetch<NestEvidenceReview[]>(`${CRM}/accidents/${accidentId}/evidence-reviews`)).map(mapEvidenceReview);
}
export async function reviewEvidence(attachmentId: string, input: { decision: EvidenceDecision; note: string }) {
  return mapEvidenceReview(await nestFetch<NestEvidenceReview>(`${CRM}/accident-attachments/${attachmentId}/review`, { method: "POST", body: JSON.stringify({ decision: EVIDENCE.code(input.decision), note: input.note.trim() }) }));
}
