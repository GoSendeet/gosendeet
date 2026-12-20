/**
 * Franchises change bookings, tasks and routing from their own app, so admin views of that data
 * ignore the 12 hour default cache and check for changes every 30 seconds and when the window
 * regains focus. React Query pauses the interval while the tab is in the background.
 */
export const LIVE_REFRESH_MS = 30_000;

export const liveRefresh = {
  staleTime: 0,
  refetchInterval: LIVE_REFRESH_MS,
  refetchOnWindowFocus: true,
} as const;

/**
 * The same, but holds still while the admin is filling in a form or dialog on the page, so new data
 * cannot reset what they have typed. The admin's own saves still refresh the data straight away.
 */
export const liveRefreshUnless = (busy: boolean) =>
  busy
    ? ({ staleTime: 0, refetchInterval: false, refetchOnWindowFocus: false } as const)
    : liveRefresh;
