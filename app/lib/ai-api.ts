import { nestFetch } from "@/app/lib/nest-fetch";

export type DamageSuggestion = {
  damageTypes: string[];
  severity: string;
  confidence: string;
  suggestedParts: string[];
  explanation: string;
};

export type FraudIndicators = {
  riskIndicators: string;
};

export function nvidiaFillBlockedReason(
  claimId: string,
  availableClaims: number
): string | null {
  if (claimId.trim()) return null;
  if (availableClaims === 0) {
    return "No claims yet. Register a claim with an accident description and photo first.";
  }
  return "Select a claim first so NVIDIA can read the accident and photos.";
}

export function damageSuggestionFromClaim(
  claimId: string,
  notes?: string
): { claimId: string; notes?: string } {
  const blocked = nvidiaFillBlockedReason(claimId, 1);
  if (blocked) throw new Error(blocked);
  return { claimId: claimId.trim(), notes: notes?.trim() || undefined };
}

export function suggestDamage(input: {
  description?: string;
  notes?: string;
  claimId?: string;
  attachmentId?: string;
  imageBase64?: string;
  imageMimeType?: "image/jpeg" | "image/png";
}): Promise<DamageSuggestion> {
  return nestFetch<DamageSuggestion>("/api/v1/company/ai/damage-suggestion", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function suggestFraud(input: {
  reasons: string;
  notes?: string;
}): Promise<FraudIndicators> {
  return nestFetch<FraudIndicators>("/api/v1/company/ai/fraud-indicators", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export type AiProviderStatus = {
  configured: boolean;
  provider: "nvidia" | "unconfigured";
};

export function fetchAiProviderStatus(): Promise<AiProviderStatus> {
  return nestFetch<AiProviderStatus>("/api/v1/company/ai/status");
}
