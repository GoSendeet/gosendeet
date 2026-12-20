import {
  getAllBookings,
  getBookingsById,
  getBookingStats,
  getBookingProviderStatus,
  cancelBookingWithProvider,
  trackBookings,
} from "@/services/bookings";
import { fetchSharedQuotes } from "@/services/user";
import { useQuery, useMutation, useQueryClient, UseQueryOptions } from "@tanstack/react-query";

/** How often a caller wants the booking checked for changes; the key, fetcher and `enabled` stay with the hook. */
type BookingRefreshOptions = {
  staleTime?: number;
  refetchInterval?: number | false;
  refetchOnWindowFocus?: boolean;
};

export const useGetBookingsById = (id: string, options?: BookingRefreshOptions) => {
  const query = useQuery({
    queryKey: ["bookings", id],
    queryFn: () => getBookingsById(id),
    ...options,
    enabled: !!id,
  });
  return {
    isLoading: query.isPending,
    isSuccess: query.isSuccess,
    isError: query.isError,
    data: query.data,
    refetchUserData: query.refetch,
  };
};

export const useGetAllBookings = (
  params: {
    page: number;
    bookingStatus?: string;
    packageTypeId?: string;
    companyId?: string;
    senderId?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
  },
  options?: Omit<UseQueryOptions<any>, "queryKey" | "queryFn">
) => {
  const query = useQuery({
    queryKey: ["bookings", params],
    queryFn: () => getAllBookings(params),
    ...options, // spread options last to allow overriding defaults
  });
  return {
    isLoading: query.isPending,
    isSuccess: query.isSuccess,
    isError: query.isError,
    data: query.data,
    refetchUserData: query.refetch,
  };
};

export const useGetBookingsStats = (
  params: {
    companyId?: string;
    senderId?: string;
  } = {},
  options?: Omit<UseQueryOptions<any>, "queryKey" | "queryFn">
) => {
  const query = useQuery({
    queryKey: ["booking_stats", params],
    queryFn: () => getBookingStats(params),
    ...options, // spread options last to allow overriding defaults
  });
  return {
    isLoading: query.isPending,
    isSuccess: query.isSuccess,
    isError: query.isError,
    data: query.data,
  };
};

export const useGetTrackBookings = (id?: string) => {
  const query = useQuery({
    queryKey: ["bookings", id],
    queryFn: () => trackBookings(id!),
    enabled: Boolean(id),
  });
  return {
    isLoading: query.isPending,
    isSuccess: query.isSuccess,
    isError: query.isError,
    data: query.data,
    refetchUserData: query.refetch,
  };
};

export const useGetBookingProviderStatus = (id: string) => {
  const query = useQuery({
    queryKey: ["booking-provider-status", id],
    queryFn: () => getBookingProviderStatus(id),
    enabled: false,
    retry: false,
  });
  return {
    isFetching: query.isFetching,
    isSuccess: query.isSuccess,
    isError: query.isError,
    data: query.data,
    fetch: query.refetch,
  };
};

export const useCancelBookingWithProvider = (bookingId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (cancelReason?: string) => cancelBookingWithProvider(bookingId, cancelReason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bookings", bookingId] });
    },
  });
};

export const useGetSharedQuotes = (id: string) => {
  const query = useQuery({
    queryKey: ["quotes", id],
    queryFn: () => fetchSharedQuotes(id),
    enabled: !!id,
  });
  return {
    isLoading: query.isPending,
    isSuccess: query.isSuccess,
    isError: query.isError,
    data: query.data,
    refetchUserData: query.refetch,
  };
};
