import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";

import {
  autoRouteBooking,
  dispatchFranchiseTasks,
  forceAssignBooking,
  getAssignableFranchises,
  getBookingRouting,
  getCompanyRouting,
  getFranchises,
  getRoutingAuditLogs,
  getRoutingBookings,
  getRoutingSummary,
  locateFranchiseBranch,
  processWaitingBookings,
  updateCompanyRoutingSettings,
  updateExternalProvider,
  sendFranchiseInvitation,
  stopRouting,
  updateFranchiseStatus,
  type CompanyRoutingSettings,
  type ExternalProvider,
} from "@/services/routing";

import { LIVE_REFRESH_MS, liveRefresh } from "@/queries/liveRefresh";

export const routingKey = ["routing"];

/** Franchises change routing from their own app, so these views ignore the 12 hour default cache. */
const REFRESH_MS = LIVE_REFRESH_MS;
const live = liveRefresh;

export const useRoutingSummary = () =>
  useQuery({ queryKey: [...routingKey, "summary"], queryFn: getRoutingSummary, ...live });

export const useRoutingBookings = (params: Parameters<typeof getRoutingBookings>[0]) =>
  useQuery({
    queryKey: [...routingKey, "bookings", params],
    queryFn: () => getRoutingBookings(params),
    placeholderData: keepPreviousData,
    ...live,
  });

export const useBookingRouting = (bookingId: string) =>
  useQuery({
    queryKey: [...routingKey, "booking", bookingId],
    queryFn: () => getBookingRouting(bookingId),
    enabled: Boolean(bookingId),
    ...live,
    refetchInterval: (query) =>
      query.state.data?.routing.routingState === "OFFER_PENDING" ? 10_000 : REFRESH_MS,
  });

export const useAssignableFranchises = (bookingId: string, search: string, enabled: boolean) =>
  useQuery({
    queryKey: [...routingKey, "assignable", bookingId, search],
    queryFn: () => getAssignableFranchises(bookingId, search),
    enabled,
    staleTime: 0,
    placeholderData: keepPreviousData,
  });

export const useRoutingAuditLogs = (params: Parameters<typeof getRoutingAuditLogs>[0]) =>
  useQuery({
    queryKey: [...routingKey, "audit", params],
    queryFn: () => getRoutingAuditLogs(params),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });

export const useFranchises = (params: Parameters<typeof getFranchises>[0]) =>
  useQuery({
    queryKey: [...routingKey, "franchises", params],
    queryFn: () => getFranchises(params),
    placeholderData: keepPreviousData,
    ...live,
  });

export const useCompanyRouting = (companyId: string) =>
  useQuery({
    queryKey: [...routingKey, "company", companyId],
    queryFn: () => getCompanyRouting(companyId),
    enabled: Boolean(companyId),
    ...live,
  });

const refreshBooking = (queryClient: QueryClient, bookingId: string) =>
  Promise.all(
    [
      routingKey,
      ["bookings"],
      ["booking_stats"],
      ["tasks", "booking", bookingId],
      ["dispatch-preview", bookingId],
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );

/** Refreshes after failures too: a lost response can hide a change that did go through. */
export const useForceAssign = (bookingId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (companyId: string) => forceAssignBooking(bookingId, companyId),
    onSettled: () => refreshBooking(queryClient, bookingId),
  });
};

export const useAutoRoute = (bookingId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => autoRouteBooking(bookingId),
    onSettled: () => refreshBooking(queryClient, bookingId),
  });
};

export const useStopRouting = (bookingId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) => stopRouting(bookingId, reason),
    onSettled: () => refreshBooking(queryClient, bookingId),
  });
};

export const useDispatchFranchiseTasks = (bookingId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => dispatchFranchiseTasks(bookingId),
    onSettled: () => refreshBooking(queryClient, bookingId),
  });
};

export const useProcessWaitingBookings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: processWaitingBookings,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: routingKey });
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
    },
  });
};

export const useUpdateCompanyRouting = (companyId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<CompanyRoutingSettings>) =>
      updateCompanyRoutingSettings(companyId, data),
    onSettled: () => queryClient.invalidateQueries({ queryKey: routingKey }),
  });
};

export const useUpdateFranchiseStatus = (companyId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Parameters<typeof updateFranchiseStatus>[1]) =>
      updateFranchiseStatus(companyId, data),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: routingKey });
      queryClient.invalidateQueries({ queryKey: ["single_company", companyId] });
      queryClient.invalidateQueries({ queryKey: ["companies"] });
    },
  });
};

export const useLocateFranchiseBranch = (companyId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => locateFranchiseBranch(companyId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: routingKey }),
  });
};

export const useSendFranchiseInvitation = (companyId: string) =>
  useMutation({ mutationFn: () => sendFranchiseInvitation(companyId) });

export const useUpdateExternalProvider = (companyId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (provider: ExternalProvider | null) => updateExternalProvider(companyId, provider),
    onSettled: () => queryClient.invalidateQueries({ queryKey: routingKey }),
  });
};
