import { beforeEach, describe, expect, it, vi } from "vitest";

const nest = vi.hoisted(() => ({
  nestFetch: vi.fn(),
}));

vi.mock("@/app/lib/nest-fetch", () => nest);

import {
  damageSuggestionFromClaim,
  nvidiaFillBlockedReason,
  suggestDamage,
} from "./ai-api";

beforeEach(() => {
  nest.nestFetch.mockReset();
});

describe("ai-api", () => {
  it("sends the live claim id so NVIDIA reads accident text and photos", async () => {
    expect(damageSuggestionFromClaim("clm-1", " standing at rear bumper ")).toEqual({
      claimId: "clm-1",
      notes: "standing at rear bumper",
    });
    nest.nestFetch.mockResolvedValueOnce({
      damageTypes: ["Bumper"],
      severity: "Moderate",
      confidence: "81",
      suggestedParts: ["rear bumper"],
      explanation: "Photo of a dented rear bumper.",
    });
    await suggestDamage(damageSuggestionFromClaim("clm-1"));
    expect(nest.nestFetch).toHaveBeenCalledWith(
      "/api/v1/company/ai/damage-suggestion",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ claimId: "clm-1" }),
      })
    );
  });

  it("posts a damage photo with the NVIDIA suggestion request", async () => {
    nest.nestFetch.mockResolvedValueOnce({
      damageTypes: ["Bumper"],
      severity: "Moderate",
      confidence: "80",
      suggestedParts: ["rear bumper"],
      explanation: "Photo reviewed.",
    });
    await suggestDamage({
      description: "Rear bumper dent after a junction stop in Bole.",
      imageBase64: "abc123",
      imageMimeType: "image/jpeg",
    });
    expect(nest.nestFetch).toHaveBeenCalledWith(
      "/api/v1/company/ai/damage-suggestion",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          description: "Rear bumper dent after a junction stop in Bole.",
          imageBase64: "abc123",
          imageMimeType: "image/jpeg",
        }),
      })
    );
  });

  it("blocks NVIDIA fill until a claim exists", () => {
    expect(nvidiaFillBlockedReason("", 0)).toBe(
      "No claims yet. Register a claim with an accident description and photo first."
    );
  });

  it("blocks NVIDIA fill until a claim is selected", () => {
    expect(nvidiaFillBlockedReason("  ", 2)).toBe(
      "Select a claim first so NVIDIA can read the accident and photos."
    );
  });

  it("allows NVIDIA fill once a claim is selected", () => {
    expect(nvidiaFillBlockedReason("clm-1", 1)).toBeNull();
  });
});
