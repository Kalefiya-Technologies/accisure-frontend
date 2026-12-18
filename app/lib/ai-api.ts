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

export function suggestDamage(input: {
  description: string;
  notes?: string;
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
