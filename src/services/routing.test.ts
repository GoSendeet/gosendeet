import { beforeEach, describe, expect, it, vi } from "vitest";

const { api } = vi.hoisted(() => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() },
}));
vi.mock("./axios", () => ({ api }));

import {
  autoRouteBooking,
  forceAssignBooking,
  getFranchises,
  getRoutingAuditLogs,
  getRoutingBookings,
  stopRouting,
  updateCompanyRoutingSettings,
  updateFranchiseStatus,
} from "./routing";

const ok = (data: unknown) => Promise.resolve({ data: { success: true, message: "done", data } });

describe("routing service", () => {
  beforeEach(() => Object.values(api).forEach((mock) => mock.mockReset()));

  it("leaves empty filters out of the query", async () => {
    api.get.mockImplementation(() => ok({ content: [] }));

    await getRoutingBookings({ filter: "ASSIGNED", search: "", page: 1 });
    await getFranchises({ filter: "ALL", companyStatus: undefined, search: "a&b", page: 2 });
    await getRoutingAuditLogs({ page: 1, companyId: "c1", from: "2026-01-01", to: "2026-01-02" });

    expect(api.get.mock.calls.map(([url]) => url)).toEqual([
      "/admin/routing/bookings?filter=ASSIGNED&page=1",
      "/admin/routing/franchises?filter=ALL&search=a%26b&page=2",
      "/admin/routing/audit-logs?page=1&companyId=c1&from=2026-01-01&to=2026-01-02",
    ]);
  });

  it("assigns through the single assign-and-dispatch call and unwraps the result", async () => {
    api.post.mockImplementation(() => ok({ companyName: "Swift" }));

    await expect(forceAssignBooking("b1", "c1")).resolves.toEqual({ companyName: "Swift" });
    expect(api.post).toHaveBeenCalledExactlyOnceWith("/bookings/b1/force-assign", {
      companyId: "c1",
    });
  });

  it("keeps the backend's message for automatic routing", async () => {
    api.post.mockImplementation(() => ok("MANUAL_FALLBACK"));
    await expect(autoRouteBooking("b1")).resolves.toMatchObject({
      message: "done",
      data: "MANUAL_FALLBACK",
    });
  });

  it("sends only the settings it is given", async () => {
    api.patch.mockImplementation(() => ok({}));
    api.put.mockImplementation(() => ok({}));

    await updateCompanyRoutingSettings("c1", { routingCapacity: 0 });
    await updateFranchiseStatus("c1", { franchise: true, accountEmail: "a@b.c" });

    expect(api.patch).toHaveBeenCalledWith("/admin/companies/c1/routing-settings", {
      routingCapacity: 0,
    });
    expect(api.put).toHaveBeenCalledWith("/admin/companies/c1/franchise-status", {
      franchise: true,
      accountEmail: "a@b.c",
    });
  });

  it("shows why the backend refused a request", async () => {
    api.post.mockRejectedValue({
      response: { status: 422, data: { message: "Booking must be paid before it can be assigned" } },
    });
    await expect(forceAssignBooking("b1", "c1")).rejects.toMatchObject({
      message: "Booking must be paid before it can be assigned",
    });
  });

  it.each([
    ["a server error", { response: { status: 500, data: { message: "NullPointerException" } } }],
    ["a network failure", { message: "Network Error" }],
  ])("hides internals after %s and says a retry is safe", async (_, error) => {
    api.post.mockRejectedValue(error);
    await expect(forceAssignBooking("b1", "c1")).rejects.toEqual({
      message: "We couldn't confirm the assignment. It is safe to try again.",
    });
  });

  it("stops routing with the trimmed reason and keeps the backend's message", async () => {
    api.post.mockImplementation(() =>
      ok({ bookingId: "b1", previousState: "OFFER_PENDING", withdrawnOffers: 1, alreadyStopped: false }),
    );
    await expect(stopRouting("b1", "  Customer, wants=courier X  ")).resolves.toMatchObject({
      message: "done",
      data: { withdrawnOffers: 1, alreadyStopped: false },
    });
    expect(api.post).toHaveBeenCalledExactlyOnceWith("/bookings/b1/stop-routing", {
      reason: "Customer, wants=courier X",
    });
  });

  it("shows why a stop was refused, and hides internals when it may not have gone through", async () => {
    api.post.mockRejectedValueOnce({
      response: { status: 422, data: { message: "Automatic routing cannot be stopped for an unpaid booking" } },
    });
    await expect(stopRouting("b1", "Valid reason")).rejects.toMatchObject({
      message: "Automatic routing cannot be stopped for an unpaid booking",
    });
    api.post.mockRejectedValueOnce({ response: { status: 500, data: { message: "SQL boom" } } });
    await expect(stopRouting("b1", "Valid reason")).rejects.toEqual({
      message: "We couldn't confirm that routing stopped. It is safe to try again.",
    });
  });
});
