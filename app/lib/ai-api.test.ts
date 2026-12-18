import { beforeEach, describe, expect, it, vi } from "vitest";

const nest = vi.hoisted(() => ({
  nestFetch: vi.fn(),
}));

vi.mock("@/app/lib/nest-fetch", () => nest);

import { suggestDamage } from "./ai-api";

beforeEach(() => {
  nest.nestFetch.mockReset();
});

describe("ai-api", () => {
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
});
