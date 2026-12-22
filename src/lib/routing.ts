import { z } from "zod";

import type {
  AuditChange,
  BookingRouting,
  BranchLocation,
  ExclusionReason,
  FallbackReason,
  FranchiseRouting,
  OfferStatus,
  ProcessWaitingResult,
  RoutingAuditAction,
  RoutingState,
} from "@/services/routing";
import { formatStatus } from "./utils";

type Label = { label: string; className: string };

const GREY = "bg-gray-100 text-gray-700";
const GREEN = "bg-green-100 text-green-800";
const AMBER = "bg-yellow-100 text-yellow-800";
const RED = "bg-red-100 text-red-800";
const BLUE = "bg-blue-100 text-blue-800";

export const ROUTING_STATES: Record<RoutingState, Label & { description: string }> = {
  AWAITING_ROUTING: {
    label: "Awaiting routing",
    className: AMBER,
    description: "This booking is paid and has not been offered to a franchise yet.",
  },
  OFFER_PENDING: {
    label: "Offer sent",
    className: BLUE,
    description: "A franchise has been offered this booking and has not replied yet.",
  },
  IN_PROGRESS: {
    label: "Routing in progress",
    className: BLUE,
    description: "The system is looking for a franchise for this booking.",
  },
  NEEDS_MANUAL_ASSIGNMENT: {
    label: "Needs manual assignment",
    className: RED,
    description: "Automatic routing did not find a franchise. Assign one manually.",
  },
  ASSIGNED: {
    label: "Assigned",
    className: GREEN,
    description: "A franchise has this booking and its tasks have been dispatched.",
  },
  ASSIGNED_NOT_DISPATCHED: {
    label: "Assigned, not dispatched",
    className: RED,
    description: "A franchise is assigned but has not been sent its pickup and drop-off tasks.",
  },
  MANUAL_DISPATCH: {
    label: "Handled manually",
    className: GREY,
    description: "Tasks were created by hand, so automatic routing will not touch this booking.",
  },
  NOT_FRANCHISE: {
    label: "Not a franchise order",
    className: GREY,
    description: "This booking is handled by a delivery company that is not a franchise.",
  },
  NOT_READY: {
    label: "Not ready for routing",
    className: GREY,
    description: "Routing starts once the booking has been paid for.",
  },
  COMPLETED: {
    label: "Completed",
    className: GREY,
    description: "This booking has been delivered.",
  },
  CANCELLED: {
    label: "Cancelled",
    className: GREY,
    description: "This booking has been cancelled.",
  },
};

export const FALLBACK_REASONS: Record<FallbackReason, string> = {
  NO_ELIGIBLE_FRANCHISE: "No franchise was eligible for this booking.",
  MAX_ATTEMPTS_REACHED: "The maximum number of franchises were tried and none accepted.",
  GLOBALLY_DISABLED: "Automatic routing was paused before a franchise accepted.",
  PICKUP_NOT_LOCATED:
    "The pickup address could not be found on the map, so no franchise's service radius could be checked.",
  FRANCHISE_DECLINED:
    "The assigned franchise declined the dispatch. Use Change franchise to give the booking to another franchise. Any completed tasks are kept.",
  FRANCHISE_TERMINATED:
    "The assigned franchise stopped a task it had accepted. Use Change franchise to hand the remaining work to another franchise. Completed tasks are kept.",
};

const FRANCHISE_FAILURES: FallbackReason[] = ["FRANCHISE_DECLINED", "FRANCHISE_TERMINATED"];

/** Why a booking needs manual assignment, and what to do. Franchise failures already say what to do. */
export const manualAssignmentMessage = (reason: FallbackReason, fallback: string) => {
  const text = FALLBACK_REASONS[reason];
  if (!text) return `${fallback} Assign one manually.`;
  return FRANCHISE_FAILURES.includes(reason) ? text : `${text} Assign one manually.`;
};

export const EXCLUSION_REASONS: Record<ExclusionReason, string> = {
  NOT_A_FRANCHISE: "Not a franchise",
  EXTERNAL_PROVIDER: "Connected to an external courier",
  NOT_PUBLISHED: "Company is not published",
  ROUTING_DISABLED: "Auto-routing is off for this franchise",
  UNAVAILABLE: "Franchise has set itself as unavailable",
  NO_FRANCHISE_LOGIN: "No franchise login is linked",
  PARTNER_ACCOUNT_UNVERIFIED: "Franchise login is not verified",
  PARTNER_ACCOUNT_INACTIVE: "Franchise login is not active",
  ALREADY_RESPONDED: "Already declined or missed this booking",
  STALE_HEARTBEAT: "Franchise has not been online recently",
  ZERO_CAPACITY: "Capacity is set to 0",
  AT_CAPACITY: "Capacity reached",
  BRANCH_ADDRESS_MISSING: "No branch address",
  BRANCH_ADDRESS_UNGEOCODABLE: "Branch address could not be located",
  BRANCH_LOCATION_PENDING: "Branch address not checked yet",
  SERVICE_RADIUS_NOT_SET: "No service radius set",
  OVERWEIGHT: "Package is over this franchise's weight limit",
  PICKUP_LOCATION_UNGEOCODABLE: "Pickup address could not be located",
  OUTSIDE_SERVICE_RADIUS: "Pickup is outside its service radius",
};

/** What an admin sees, and needs to do, for each state of a franchise's branch location. */
export const BRANCH_LOCATIONS: Record<BranchLocation, Label & { message: string }> = {
  LOCATED: {
    label: "Located",
    className: GREEN,
    message:
      "The branch address was found on the map. Approximate straight-line distances to pickups are measured from it.",
  },
  ADDRESS_MISSING: {
    label: "No address",
    className: RED,
    message:
      "Add a Branch Address in the Cover Sheet tab before this franchise can receive automatic bookings.",
  },
  NOT_FOUND: {
    label: "Could not be located",
    className: RED,
    message:
      "Branch address could not be located. Update the address in the Cover Sheet tab before this franchise can receive automatic bookings.",
  },
  PENDING: {
    label: "Not checked yet",
    className: AMBER,
    message:
      "The branch address has not been found on the map yet. It is checked when the next booking is routed, or you can check it now.",
  },
};

const UNKNOWN_LOCATION: Label & { message: string } = {
  label: "Unknown",
  className: GREY,
  message: "",
};

export const branchLocation = (location: string) =>
  BRANCH_LOCATIONS[location as BranchLocation] ?? {
    ...UNKNOWN_LOCATION,
    label: formatStatus(location) ?? "Unknown",
  };

/** Straight-line distance, rounded for display. */
export const formatDistance = (km: number) => `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;

/**
 * Distances are measured as the crow flies, not along roads, so the wording must never suggest a
 * driving distance.
 */
export const pickupDistanceLabel = (km: number) =>
  `Approx. straight-line distance from pickup: ${formatDistance(km)}`;

export const OFFER_STATUSES: Record<OfferStatus, Label> = {
  PENDING: { label: "Waiting for reply", className: BLUE },
  ACCEPTED: { label: "Accepted", className: GREEN },
  REJECTED: { label: "Declined", className: RED },
  TIMED_OUT: { label: "Expired", className: AMBER },
  WITHDRAWN: { label: "Withdrawn by admin", className: GREY },
  CANCELLED: { label: "Cancelled", className: GREY },
};

export const AUDIT_ACTIONS: Record<RoutingAuditAction, string> = {
  FORCE_ASSIGN: "Manual assignment",
  ROUTING_CONFIG_UPDATED: "Global settings changed",
  COMPANY_ROUTING_SETTINGS_UPDATED: "Franchise settings changed",
  FRANCHISE_STATUS_UPDATED: "Franchise status changed",
  EXTERNAL_PROVIDER_UPDATED: "External provider changed",
  WAITING_BOOKINGS_PROCESSED: "Waiting bookings processed",
  TASKS_CREATED: "Tasks created",
  TASKS_ASSIGNED: "Tasks assigned",
  TASKS_UNASSIGNED: "Tasks unassigned",
  TASK_DELETED: "Task deleted",
  FRANCHISE_FULFILMENT_FAILED: "Franchise could not fulfil",
  MANUAL_HANDOVER: "Manual handover",
  ROUTING_STOPPED: "Automatic routing stopped",
};

/** Limits match StopRoutingRequest on the backend, which counts the trimmed reason. */
export const STOP_REASON = { min: 5, max: 500 };

export const stopReasonError = (reason: string): string | null => {
  const length = reason.trim().length;
  if (length === 0) return "Enter a reason.";
  if (length < STOP_REASON.min) return `Enter at least ${STOP_REASON.min} characters.`;
  if (length > STOP_REASON.max) return `Use at most ${STOP_REASON.max} characters.`;
  return null;
};

export const isRoutingStopped = (routing: Pick<BookingRouting, "sessionStatus">) =>
  routing.sessionStatus === "STOPPED";

const UNKNOWN: Label & { description: string } = {
  label: "Unknown",
  className: GREY,
  description: "",
};

/** A newer backend may send a value this build does not know yet. */
export const routingState = (state: string) =>
  ROUTING_STATES[state as RoutingState] ?? { ...UNKNOWN, label: formatStatus(state) ?? "Unknown" };

export const offerStatus = (status: string) =>
  OFFER_STATUSES[status as OfferStatus] ?? { ...UNKNOWN, label: formatStatus(status) ?? "Unknown" };

export const exclusionReason = (reason: string) =>
  EXCLUSION_REASONS[reason as ExclusionReason] ?? formatStatus(reason);

/** Whether a franchise gets automatic offers now. The global switch outranks its own settings. */
export const automaticOfferStatus = (
  franchise: Pick<FranchiseRouting, "exclusionReason">,
  globalEnabled: boolean,
): Label & { receiving: boolean } => {
  if (franchise.exclusionReason) {
    return {
      receiving: false,
      label: exclusionReason(franchise.exclusionReason),
      className: franchise.exclusionReason === "AT_CAPACITY" ? AMBER : GREY,
    };
  }
  if (!globalEnabled) {
    return { receiving: false, label: "Paused for all franchises", className: AMBER };
  }
  return { receiving: true, label: "Receiving offers", className: GREEN };
};

const AUDIT_FIELDS: Record<string, string> = {
  globalEnabled: "Automatic routing",
  offerTimeoutSeconds: "Offer window (seconds)",
  maxAttempts: "Maximum attempts",
  onTime: "On-time weight",
  acceptance: "Acceptance weight",
  load: "Load weight",
  proximity: "Proximity weight",
  heartbeatMinutes: "Online window (minutes)",
  proximityReferenceKm: "Reference distance (km)",
  autoRoutingEnabled: "Auto-routing",
  routingCapacity: "Capacity",
  maxPackageWeightKg: "Maximum weight (kg)",
  serviceRadiusKm: "Service radius (km)",
  franchise: "Franchise",
  companyStatus: "Company status",
  externalProvider: "External provider",
  offersCreated: "Offers sent",
  needManualAssignment: "Need manual assignment",
  skipped: "Skipped",
  failed: "Failed",
  tasks: "Tasks",
  replacedTasks: "Tasks replaced",
  preservedTasks: "Completed tasks kept",
};

const FULFILMENT_FAILURES: Record<string, string> = {
  FRANCHISE_DECLINED: "Franchise declined the dispatch",
  FRANCHISE_TERMINATED: "Franchise stopped an accepted task",
};

const auditValue = (field: string, value: string | null) => {
  if (value === null) return "not set";
  if (value === "true") return field === "franchise" ? "Yes" : "On";
  if (value === "false") return field === "franchise" ? "No" : "Off";
  if (field === "companyStatus") return formatStatus(value);
  if (field === "externalProvider" && value === "none") return "None";
  return value;
};

/** Fields without a friendly name are internal, so they are left out. */
export const describeChange = ({ field, from, to }: AuditChange): string | null => {
  if (field === "accountUserId") {
    return to === "none" ? "Franchise login removed" : "Franchise login linked";
  }
  if (field === "withdrawnTasks") {
    return Number(to) > 0 ? `Earlier tasks withdrawn: ${to}` : null;
  }
  if (field === "reason") return FULFILMENT_FAILURES[to] ?? formatStatus(to) ?? null;
  if (field === "taskType") return `Task: ${formatStatus(to)}`;
  if (field === "stopReason") return `Reason: ${to}`;
  if (field === "previousState") return `Before: ${routingState(to).label}`;
  if (field === "withdrawnOffers") return Number(to) > 0 ? `Offers withdrawn: ${to}` : null;
  if (field === "preservedTaskTypes" || field === "replacedTaskTypes") {
    if (to === "none") return null;
    const types = to.split("+").map((type) => formatStatus(type)).join(", ");
    return `${field === "preservedTaskTypes" ? "Kept" : "Replaced"}: ${types}`;
  }
  const label = AUDIT_FIELDS[field];
  if (!label) return null;
  return from === null
    ? `${label}: ${auditValue(field, to)}`
    : `${label}: ${auditValue(field, from)} → ${auditValue(field, to)}`;
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const describeProcessResult = (result: ProcessWaitingResult): string[] => {
  const lines = [
    `${count(result.offersCreated, "booking was", "bookings were")} offered to a franchise.`,
  ];
  if (result.needManualAssignment) {
    lines.push(
      `${count(result.needManualAssignment, "booking needs", "bookings need")} manual assignment.`,
    );
  }
  if (result.skipped) {
    lines.push(`${count(result.skipped, "booking was", "bookings were")} skipped because something changed.`);
  }
  if (result.failed) {
    lines.push(`${count(result.failed, "booking", "bookings")} could not be processed.`);
  }
  if (result.stoppedReason === "TIME_LIMIT") lines.push("Stopped early because it was taking too long.");
  if (result.stoppedReason === "GLOBALLY_DISABLED") {
    lines.push("Stopped early because automatic routing was paused.");
  }
  lines.push(
    result.remaining
      ? `${count(result.remaining, "booking is", "bookings are")} still waiting. You can run this again.`
      : "No bookings are left waiting in this period.",
  );
  return lines;
};

type Area = { name?: string; level?: string; parentState?: { name?: string } | null };

/** The same name can be a city and a state (Lagos, Ibadan), so the level is always shown. */
export const areaLabel = (area?: Area | null) => {
  if (!area?.name) return "-";
  if (area.level !== "CITY") return `${area.name} (whole state)`;
  return area.parentState?.name
    ? `${area.name} (city, ${area.parentState.name})`
    : `${area.name} (city, no state set)`;
};

type RouteAreas = { areaA?: string; areaB?: string; areaALabel?: string; areaBLabel?: string };

export const routeLabel = (route?: RouteAreas | null) =>
  route ? `${route.areaALabel ?? route.areaA} - ${route.areaBLabel ?? route.areaB}` : "-";

const wholeNumber = (label: string, min: number, max: number) =>
  z
    .number({ invalid_type_error: `${label} must be a number` })
    .int(`${label} must be a whole number`)
    .min(min, `${label} must be at least ${min}`)
    .max(max, `${label} must be at most ${max}`);

const weight = z
  .number({ invalid_type_error: "Enter a number" })
  .min(0, "Must be at least 0")
  .max(1, "Must be at most 1");

/** Limits match RoutingConfigUpdateRequest on the backend. */
export const routingConfigSchema = z
  .object({
    offerTimeoutSeconds: wholeNumber("Offer window", 10, 3600),
    maxAttempts: wholeNumber("Maximum attempts", 1, 50),
    heartbeatTimeoutMinutes: wholeNumber("Online window", 1, 1440),
    proximityReferenceKm: wholeNumber("Reference distance", 1, 2000),
    weightOnTimeRate: weight,
    weightAcceptanceRate: weight,
    weightLoadPenalty: weight,
    weightProximity: weight,
  })
  .refine(
    (c) =>
      c.weightOnTimeRate + c.weightAcceptanceRate + c.weightLoadPenalty + c.weightProximity > 0,
    { message: "At least one weight must be greater than 0", path: ["weightOnTimeRate"] },
  );

export type RoutingConfigForm = z.infer<typeof routingConfigSchema>;

const hasAtMostTwoDecimals = (value: number) => Number(value.toFixed(2)) === value;

/**
 * Limits match CompanyRoutingSettingsRequest on the backend. A weight limit can be left unset, but
 * the backend cannot remove one that already exists.
 */
export const MAX_SERVICE_RADIUS_KM = 300;

export const franchiseSettingsSchema = (hasWeightLimit: boolean) =>
  z.object({
    routingCapacity: wholeNumber("Capacity", 0, 2147483647),
    serviceRadiusKm: wholeNumber("Service radius", 1, MAX_SERVICE_RADIUS_KM),
    maxPackageWeightKg: z
      .number({ invalid_type_error: "Maximum weight must be a number" })
      .positive("Maximum weight must be greater than 0")
      .max(99999999.99, "Maximum weight is too large")
      .refine(hasAtMostTwoDecimals, "Use at most 2 decimal places")
      .nullable()
      .refine((value) => value !== null || !hasWeightLimit, "Enter a maximum weight"),
  });

export type FranchiseSettingsForm = z.infer<ReturnType<typeof franchiseSettingsSchema>>;

/** Only what the admin edited is sent, so a change someone else made is not overwritten. */
export const pickDirty = <T extends object>(
  values: T,
  dirty: Partial<Record<keyof T, unknown>>,
): Partial<T> =>
  Object.fromEntries(
    Object.entries(values).filter(([key]) => dirty[key as keyof T]),
  ) as Partial<T>;
