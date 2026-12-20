import { describe, expect, it } from "vitest";

import queryClient from "@/lib/query";
import { LIVE_REFRESH_MS, liveRefresh, liveRefreshUnless } from "./liveRefresh";

describe("liveRefresh", () => {
  it("checks every 30 seconds and when the window regains focus, ignoring the default cache", () => {
    expect(LIVE_REFRESH_MS).toBe(30_000);
    expect(liveRefresh).toEqual({ staleTime: 0, refetchInterval: 30_000, refetchOnWindowFocus: true });
  });

  it("leaves the app-wide 12 hour default alone", () => {
    expect(queryClient.getDefaultOptions().queries?.staleTime).toBe(1000 * 60 * 60 * 12);
    expect(queryClient.getDefaultOptions().queries?.refetchInterval).toBeUndefined();
  });

  it("keeps checking while nothing is being edited", () => {
    expect(liveRefreshUnless(false)).toBe(liveRefresh);
  });

  it("stops checking while a form or dialog is open, so typed values are not reset", () => {
    expect(liveRefreshUnless(true)).toEqual({ staleTime: 0, refetchInterval: false, refetchOnWindowFocus: false });
  });
});
