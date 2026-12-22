import { beforeEach, describe, expect, it, vi } from "vitest";

const { api } = vi.hoisted(() => ({ api: { get: vi.fn(), post: vi.fn() } }));
vi.mock("./axios", () => ({ api }));

import { acceptRoutingOffer, declineRoutingOffer, OFFER_NO_LONGER_AVAILABLE } from "./franchise";

describe("franchise routing offers", () => {
  beforeEach(() => Object.values(api).forEach((mock) => mock.mockReset()));

  it("explains a refused offer without claiming one cause", async () => {
    const conflict = { response: { status: 409, data: "" }, message: "Request failed with status code 409" };
    api.post.mockRejectedValue(conflict);

    await expect(acceptRoutingOffer("o1")).rejects.toEqual({ message: OFFER_NO_LONGER_AVAILABLE });
    await expect(declineRoutingOffer({ offerId: "o1" })).rejects.toEqual({ message: OFFER_NO_LONGER_AVAILABLE });
    expect(OFFER_NO_LONGER_AVAILABLE).toContain("can no longer be accepted or declined");
    expect(OFFER_NO_LONGER_AVAILABLE).not.toContain("by GoSendeet");
  });

  it("keeps other errors as they were", async () => {
    api.post.mockRejectedValue({ response: { status: 404, data: { message: "Not found" } } });
    await expect(acceptRoutingOffer("o1")).rejects.toMatchObject({ message: "Not found" });
  });
});
