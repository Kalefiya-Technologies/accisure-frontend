import { beforeEach, describe, expect, it, vi } from "vitest";

const nest = vi.hoisted(() => ({
  nestFetch: vi.fn(),
}));

vi.mock("@/app/lib/nest-fetch", () => nest);

import { listBuyerTenders, submitBuyerBid } from "./salvage-buyer-api";

beforeEach(() => {
  nest.nestFetch.mockReset();
});

describe("salvage-buyer-api", () => {
  it("loads open salvage lots and submits a bid", async () => {
    nest.nestFetch.mockResolvedValueOnce([{ id: "t1", title: "Corolla" }]);
    await expect(listBuyerTenders()).resolves.toEqual([{ id: "t1", title: "Corolla" }]);
    expect(nest.nestFetch.mock.calls[0]?.[0]).toBe("/api/v1/buyer/tenders");

    nest.nestFetch.mockResolvedValueOnce({ id: "t1", ownBidAmount: "125000.00" });
    await submitBuyerBid("t1", { amount: 125000, note: "Cash on award" });
    expect(nest.nestFetch.mock.calls[1]?.[0]).toBe("/api/v1/buyer/tenders/t1/bids");
  });
});
