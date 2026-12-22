import { throwApiError } from "@/lib/errorHandling";
import { api } from "./axios";

export type RoutingState =
  | "CANCELLED"
  | "COMPLETED"
  | "NOT_FRANCHISE"
  | "ASSIGNED"
  | "ASSIGNED_NOT_DISPATCHED"
  | "MANUAL_DISPATCH"
  | "OFFER_PENDING"
  | "IN_PROGRESS"
  | "NEEDS_MANUAL_ASSIGNMENT"
  | "AWAITING_ROUTING"
  | "NOT_READY";

export type FallbackReason =
  | "NO_ELIGIBLE_FRANCHISE"
  | "MAX_ATTEMPTS_REACHED"
  | "GLOBALLY_DISABLED"
  | "PICKUP_NOT_LOCATED"
  | "FRANCHISE_DECLINED"
  | "FRANCHISE_TERMINATED";

export type ExclusionReason =
  | "NOT_A_FRANCHISE"
  | "EXTERNAL_PROVIDER"
  | "NOT_PUBLISHED"
  | "ROUTING_DISABLED"
  | "UNAVAILABLE"
  | "NO_FRANCHISE_LOGIN"
  | "PARTNER_ACCOUNT_UNVERIFIED"
  | "PARTNER_ACCOUNT_INACTIVE"
  | "ALREADY_RESPONDED"
  | "STALE_HEARTBEAT"
  | "ZERO_CAPACITY"
  | "AT_CAPACITY"
  | "BRANCH_ADDRESS_MISSING"
  | "BRANCH_ADDRESS_UNGEOCODABLE"
  | "BRANCH_LOCATION_PENDING"
  | "SERVICE_RADIUS_NOT_SET"
  | "OVERWEIGHT"
  | "PICKUP_LOCATION_UNGEOCODABLE"
  | "OUTSIDE_SERVICE_RADIUS";

/** Whether the franchise's Branch Address has been found on the map. */
export type BranchLocation = "LOCATED" | "ADDRESS_MISSING" | "NOT_FOUND" | "PENDING";

export type OfferStatus =
  | "PENDING"
  | "ACCEPTED"
  | "REJECTED"
  | "TIMED_OUT"
  | "WITHDRAWN"
  | "CANCELLED";

export type ExternalProvider = "GIG" | "FEZ";

export type BookingFilter =
  | "AWAITING_ROUTING"
  | "IN_PROGRESS"
  | "NEEDS_MANUAL_ASSIGNMENT"
  | "ASSIGNED";

export type FranchiseFilter =
  | "ALL"
  | "ENABLED"
  | "DISABLED"
  | "UNAVAILABLE"
  | "AT_CAPACITY";

export type CompanyStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export type RoutingAuditAction =
  | "FORCE_ASSIGN"
  | "ROUTING_CONFIG_UPDATED"
  | "COMPANY_ROUTING_SETTINGS_UPDATED"
  | "FRANCHISE_STATUS_UPDATED"
  | "EXTERNAL_PROVIDER_UPDATED"
  | "WAITING_BOOKINGS_PROCESSED"
  | "TASKS_CREATED"
  | "TASKS_ASSIGNED"
  | "TASKS_UNASSIGNED"
  | "TASK_DELETED"
  | "FRANCHISE_FULFILMENT_FAILED"
  | "MANUAL_HANDOVER"
  | "ROUTING_STOPPED";

/** STOPPED: an admin stopped automatic routing on purpose. MANUAL_FALLBACK: routing gave up by itself. */
export type RoutingSessionStatus =
  | "IN_PROGRESS"
  | "COMPLETED"
  | "MANUAL_FALLBACK"
  | "CANCELLED"
  | "STOPPED";

/** Who made a change: a signed-in user, an API client, or someone using a company's dispatch link. */
export type RoutingAuditActorType = "USER" | "API_CLIENT" | "DISPATCH_LINK";

export type Page<T> = {
  content: T[];
  page: { size: number; number: number; totalElements: number; totalPages: number };
};

export type RoutingSummary = {
  globalEnabled: boolean;
  awaitingRouting: number;
  inProgress: number;
  needsManualAssignment: number;
  assigned: number;
  assignedNotDispatched: number;
};

export type BookingRouting = {
  bookingId: string;
  trackingNumber: string;
  bookingStatus: string;
  createdAt: string;
  routingState: RoutingState;
  needsAttention: boolean;
  companyId: string | null;
  companyName: string | null;
  pickupState: string | null;
  deliveryState: string | null;
  attemptCount: number;
  fallbackReason: FallbackReason | null;
  /** Null when the booking has never been routed. */
  sessionStatus: RoutingSessionStatus | null;
};

export type RoutingOffer = {
  companyId: string;
  companyName: string;
  rank: number;
  status: OfferStatus;
  offeredAt: string;
  expiresAt: string;
  respondedAt: string | null;
  declineReason: string | null;
};

export type BookingRoutingDetail = {
  routing: BookingRouting;
  globalEnabled: boolean;
  maxAttempts: number;
  canAutoRoute: boolean;
  assignmentBlocker: string | null;
  offers: RoutingOffer[];
  canStopRouting: boolean;
  /** Set when an admin stopped automatic routing. */
  stop: RoutingStop | null;
};

export type RoutingStop = {
  stoppedAt: string;
  /** Null if that admin's account no longer exists. */
  stoppedBy: string | null;
  reason: string | null;
  withdrawnOffers: number | null;
  previousState: string | null;
};

export type StopRoutingResult = {
  bookingId: string;
  previousState: string | null;
  withdrawnOffers: number;
  alreadyStopped: boolean;
};

export type FranchiseRouting = {
  companyId: string;
  companyName: string;
  companyStatus: CompanyStatus;
  franchise: boolean;
  canBeFranchise: boolean;
  externalProvider: ExternalProvider | null;
  selfRegistered: boolean;
  loginEmail: string | null;
  loginPending: boolean;
  available: boolean;
  lastActiveAt: string | null;
  autoRoutingEnabled: boolean;
  routingCapacity: number;
  maxPackageWeightKg: number | null;
  activeTasks: number;
  /** In tasks, like routingCapacity. Pending offers count too, so it can exceed activeTasks. */
  capacityUsed: number;
  exclusionReason: ExclusionReason | null;
  /** Franchises only: furthest a pickup can be from the branch, in km. */
  serviceRadiusKm: number | null;
  branchAddress: string | null;
  branchLocation: BranchLocation;
  /** From the branch to a booking's pickup. Only set when listing franchises for a booking. */
  distanceKm: number | null;
  /** Route configs left from before franchises had a service radius. Routing and quotes ignore them. */
  ignoredRouteConfigs: number;
};

export type CompanyRoutingSettings = {
  autoRoutingEnabled: boolean;
  routingCapacity: number;
  maxPackageWeightKg: number | null;
  serviceRadiusKm: number | null;
};

export type ForceAssignResult = {
  bookingId: string;
  trackingNumber: string;
  companyId: string;
  companyName: string;
  tasksDispatched: number;
  alreadyAssigned: boolean;
};

export type ProcessWaitingResult = {
  offersCreated: number;
  needManualAssignment: number;
  skipped: number;
  failed: number;
  remaining: number;
  stoppedReason: "GLOBALLY_DISABLED" | "TIME_LIMIT" | null;
};

export type AuditChange = { field: string; from: string | null; to: string };

export type RoutingAuditLog = {
  id: string;
  action: RoutingAuditAction;
  createdAt: string;
  actorName: string | null;
  actorType: RoutingAuditActorType | null;
  bookingId: string | null;
  trackingNumber: string | null;
  companyId: string | null;
  companyName: string | null;
  previousCompanyName: string | null;
  changes: AuditChange[];
};

type Query = Record<string, string | number | undefined>;

const query = (params: Query) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") search.set(key, String(value));
  });
  const text = search.toString();
  return text ? `?${text}` : "";
};

const request = async <T>(
  call: () => Promise<{ data: { data: T } }>,
  fallbackMessage: string,
): Promise<T> => {
  try {
    return (await call()).data.data;
  } catch (error: unknown) {
    return throwApiError(error, fallbackMessage);
  }
};

export const getRoutingSummary = () =>
  request<RoutingSummary>(
    () => api.get("/admin/routing/summary"),
    "Unable to load the routing summary",
  );

export const getRoutingBookings = (params: {
  filter: BookingFilter;
  search?: string;
  page: number;
  size?: number;
}) =>
  request<Page<BookingRouting>>(
    () => api.get(`/admin/routing/bookings${query(params)}`),
    "Unable to load bookings",
  );

export const getBookingRouting = (bookingId: string) =>
  request<BookingRoutingDetail>(
    () => api.get(`/admin/routing/bookings/${bookingId}`),
    "Unable to load the routing status",
  );

export const getAssignableFranchises = (bookingId: string, search?: string) =>
  request<FranchiseRouting[]>(
    () =>
      api.get(
        `/admin/routing/bookings/${bookingId}/assignable-franchises${query({ search })}`,
      ),
    "Unable to load franchises",
  );

export const forceAssignBooking = (bookingId: string, companyId: string) =>
  request<ForceAssignResult>(
    () => api.post(`/bookings/${bookingId}/force-assign`, { companyId }),
    "We couldn't confirm the assignment. It is safe to try again.",
  );

/** The message says what happened, because routing can finish without finding a franchise. */
export const autoRouteBooking = async (
  bookingId: string,
): Promise<{ message: string; data: string }> => {
  try {
    return (await api.post(`/bookings/${bookingId}/auto-route`)).data;
  } catch (error: unknown) {
    return throwApiError(error, "Unable to start automatic routing");
  }
};

/** The message says whether this request stopped routing or it had already been stopped. */
export const stopRouting = async (
  bookingId: string,
  reason: string,
): Promise<{ message: string; data: StopRoutingResult }> => {
  try {
    return (await api.post(`/bookings/${bookingId}/stop-routing`, { reason: reason.trim() })).data;
  } catch (error: unknown) {
    return throwApiError(error, "We couldn't confirm that routing stopped. It is safe to try again.");
  }
};

export const dispatchFranchiseTasks = (bookingId: string) =>
  request<null>(
    () => api.post(`/bookings/${bookingId}/dispatch-franchise-tasks`),
    "We couldn't confirm the dispatch. It is safe to try again.",
  );

export const processWaitingBookings = (data: {
  batchSize: number;
  maxAgeDays: number;
}) =>
  request<ProcessWaitingResult>(
    () => api.post("/admin/routing/waiting-bookings/process", data),
    "We couldn't confirm the result. Check the booking counts before trying again.",
  );

export const getRoutingAuditLogs = (params: {
  action?: RoutingAuditAction;
  bookingId?: string;
  companyId?: string;
  from?: string;
  to?: string;
  page: number;
  size?: number;
}) =>
  request<Page<RoutingAuditLog>>(
    () => api.get(`/admin/routing/audit-logs${query(params)}`),
    "Unable to load the routing history",
  );

export const getFranchises = (params: {
  companyStatus?: CompanyStatus;
  filter: FranchiseFilter;
  search?: string;
  page: number;
  size?: number;
}) =>
  request<Page<FranchiseRouting>>(
    () => api.get(`/admin/routing/franchises${query(params)}`),
    "Unable to load franchises",
  );

export const getCompanyRouting = (companyId: string) =>
  request<FranchiseRouting>(
    () => api.get(`/admin/companies/${companyId}/routing-overview`),
    "Unable to load the routing settings",
  );

/** Omitted settings are left unchanged by the backend. */
export const updateCompanyRoutingSettings = (
  companyId: string,
  data: Partial<CompanyRoutingSettings>,
) =>
  request<CompanyRoutingSettings>(
    () => api.patch(`/admin/companies/${companyId}/routing-settings`, data),
    "Unable to save the routing settings",
  );

/**
 * Looks the Branch Address up on the map now. Resolves with the outcome; the request only fails if it
 * could not be made at all.
 */
export const locateFranchiseBranch = async (
  companyId: string,
): Promise<{ success: boolean; message: string; data: FranchiseRouting }> => {
  try {
    return (await api.post(`/admin/companies/${companyId}/branch-location`)).data;
  } catch (error: unknown) {
    return throwApiError(error, "The branch address could not be checked. Try again in a moment.");
  }
};

/** The backend's code for an email that no account uses yet. */
export const isLoginAccountNotFound = (error: unknown) =>
  (error as { data?: unknown } | null)?.data === "LOGIN_ACCOUNT_NOT_FOUND";

export const updateFranchiseStatus = (
  companyId: string,
  data: {
    franchise: boolean;
    accountEmail?: string;
    replaceAccount?: boolean;
    createAccount?: boolean;
  },
) =>
  request<FranchiseRouting>(
    () => api.put(`/admin/companies/${companyId}/franchise-status`, data),
    "Unable to update the franchise status",
  );

/** Emails a new franchise login a link to set its password. */
export const sendFranchiseInvitation = (companyId: string) =>
  request<null>(
    () => api.post(`/admin/companies/${companyId}/franchise-invitation`),
    "The invitation email could not be sent. Try again in a moment.",
  );

/** A null provider disconnects the company. */
export const updateExternalProvider = (companyId: string, provider: ExternalProvider | null) =>
  request<FranchiseRouting>(
    () => api.put(`/admin/companies/${companyId}/external-provider`, { provider }),
    "Unable to update the external provider",
  );
