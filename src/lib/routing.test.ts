import { describe, expect, it } from "vitest";

import type { ProcessWaitingResult } from "@/services/routing";
import {
  areaLabel,
  automaticOfferStatus,
  branchLocation,
  AUDIT_ACTIONS,
  describeChange,
  isRoutingStopped,
  manualAssignmentMessage,
  describeProcessResult,
  exclusionReason,
  formatDistance,
  pickupDistanceLabel,
  franchiseSettingsSchema,
  offerStatus,
  pickDirty,
  routeLabel,
  routingConfigSchema,
  routingState,
  stopReasonError,
} from "./routing";

const config = {
  offerTimeoutSeconds: 240,
  maxAttempts: 5,
  heartbeatTimeoutMinutes: 5,
  proximityReferenceKm: 50,
  weightOnTimeRate: 0.4,
  weightAcceptanceRate: 0.3,
  weightLoadPenalty: 0.3,
  weightProximity: 0,
};

const errorPaths = (result: { success: boolean; error?: { issues: { path: unknown[] }[] } }) =>
  result.error?.issues.map((issue) => issue.path[0]) ?? [];

describe("routingConfigSchema", () => {
  it("accepts the backend defaults, including a weight of 0", () => {
    expect(routingConfigSchema.safeParse(config).success).toBe(true);
  });

  it.each([
    ["offerTimeoutSeconds", 9],
    ["offerTimeoutSeconds", 3601],
    ["offerTimeoutSeconds", 60.5],
    ["offerTimeoutSeconds", Number.NaN],
    ["maxAttempts", 0],
    ["maxAttempts", 51],
    ["heartbeatTimeoutMinutes", 0],
    ["heartbeatTimeoutMinutes", 1441],
    ["proximityReferenceKm", 0],
    ["proximityReferenceKm", 2001],
    ["weightLoadPenalty", -0.1],
    ["weightProximity", 1.1],
  ])("rejects %s = %s", (field, value) => {
    const result = routingConfigSchema.safeParse({ ...config, [field]: value });
    expect(errorPaths(result)).toContain(field);
  });

  it("rejects weights that are all 0", () => {
    const result = routingConfigSchema.safeParse({
      ...config,
      weightOnTimeRate: 0,
      weightAcceptanceRate: 0,
      weightLoadPenalty: 0,
    });
    expect(result.success).toBe(false);
  });
});

describe("franchiseSettingsSchema", () => {
  const schema = franchiseSettingsSchema(true);

  it.each([
    [0, 0.5],
    [10, 12.34],
    [3, 1.1],
  ])("accepts capacity %s and weight %s", (routingCapacity, maxPackageWeightKg) => {
    expect(schema.safeParse({ routingCapacity, serviceRadiusKm: 30, maxPackageWeightKg }).success).toBe(true);
  });

  it.each([
    [-1, 10, "routingCapacity"],
    [1.5, 10, "routingCapacity"],
    [2.5, 10, "routingCapacity"],
    [0.25, 10, "routingCapacity"],
    [-0.5, 10, "routingCapacity"],
    [Number.NaN, 10, "routingCapacity"],
    [5, 0, "maxPackageWeightKg"],
    [5, -2, "maxPackageWeightKg"],
    [5, 1.234, "maxPackageWeightKg"],
    [5, null, "maxPackageWeightKg"],
  ])("rejects capacity %s and weight %s", (routingCapacity, maxPackageWeightKg, field) => {
    // -0.5 is both a decimal and negative, so the one field can fail more than one rule.
    expect(
      new Set(errorPaths(schema.safeParse({ routingCapacity, serviceRadiusKm: 30, maxPackageWeightKg }))),
    ).toEqual(new Set([field]));
  });

  it.each([1, 25, 300])("accepts a service radius of %s km", (serviceRadiusKm) => {
    expect(schema.safeParse({ routingCapacity: 5, serviceRadiusKm, maxPackageWeightKg: 10 }).success).toBe(true);
  });

  it.each([0, -5, 301, 2.5, 0.5, 29.9, 300.5, Number.NaN])("rejects a service radius of %s km", (serviceRadiusKm) => {
    // 0.5 is both a decimal and below 1, so the one field can fail more than one rule.
    expect(
      new Set(errorPaths(schema.safeParse({ routingCapacity: 5, serviceRadiusKm, maxPackageWeightKg: 10 }))),
    ).toEqual(new Set(["serviceRadiusKm"]));
  });

  it.each([2.5, 0.25])("says a capacity of %s must be a whole number", (routingCapacity) => {
    const result = schema.safeParse({ routingCapacity, serviceRadiusKm: 30, maxPackageWeightKg: 10 });
    expect(result.error?.issues.map((issue) => issue.message)).toContain("Capacity must be a whole number");
  });

  it.each([2.5, 29.9])("says a %s km radius must be a whole number", (serviceRadiusKm) => {
    const result = schema.safeParse({ routingCapacity: 5, serviceRadiusKm, maxPackageWeightKg: 10 });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual(["Service radius must be a whole number"]);
  });

  it("allows an empty weight limit when none has been set", () => {
    const result = franchiseSettingsSchema(false).safeParse({
      routingCapacity: 5,
      serviceRadiusKm: 30,
      maxPackageWeightKg: null,
    });
    expect(result.success).toBe(true);
  });
});

describe("pickDirty", () => {
  it("returns only edited fields and keeps 0", () => {
    expect(pickDirty({ a: 0, b: 2, c: 3 }, { a: true, c: false })).toEqual({ a: 0 });
  });
});

describe("automaticOfferStatus", () => {
  it("separates the global switch from the franchise's own eligibility", () => {
    expect(automaticOfferStatus({ exclusionReason: null }, true).receiving).toBe(true);
    expect(automaticOfferStatus({ exclusionReason: null }, false)).toMatchObject({
      receiving: false,
      label: "Paused for all franchises",
    });
    expect(automaticOfferStatus({ exclusionReason: "AT_CAPACITY" }, false)).toMatchObject({
      receiving: false,
      label: "Capacity reached",
    });
  });
});

describe("unknown backend values", () => {
  it("are shown readably instead of crashing", () => {
    expect(routingState("SOMETHING_NEW").label).toBe("Something New");
    expect(offerStatus("ON_HOLD").label).toBe("On Hold");
    expect(exclusionReason("TOO_FAR")).toBe("Too Far");
  });
});

describe("route labels", () => {
  it("shows the level, because Lagos and Ibadan can each be a city or a state", () => {
    expect(areaLabel({ name: "Lagos", level: "STATE" })).toBe("Lagos (whole state)");
    expect(areaLabel({ name: "Ibadan", level: "CITY", parentState: { name: "Oyo" } })).toBe(
      "Ibadan (city, Oyo)",
    );
    expect(areaLabel({ name: "Ibadan", level: "CITY", parentState: null })).toBe(
      "Ibadan (city, no state set)",
    );
    expect(areaLabel(undefined)).toBe("-");
  });

  it("falls back to plain names from an older backend", () => {
    expect(routeLabel({ areaA: "Oyo", areaB: "Ibadan", areaALabel: "Oyo (whole state)" })).toBe(
      "Oyo (whole state) - Ibadan",
    );
    expect(routeLabel(null)).toBe("-");
  });
});

describe("describeChange", () => {
  it("explains known changes", () => {
    expect(describeChange({ field: "globalEnabled", from: "true", to: "false" })).toBe(
      "Automatic routing: On → Off",
    );
    expect(describeChange({ field: "routingCapacity", from: null, to: "4" })).toBe("Capacity: 4");
    expect(describeChange({ field: "franchise", from: "false", to: "true" })).toBe(
      "Franchise: No → Yes",
    );
    expect(describeChange({ field: "externalProvider", from: "none", to: "GIG" })).toBe(
      "External provider: None → GIG",
    );
    expect(describeChange({ field: "companyStatus", from: "DRAFT", to: "PUBLISHED" })).toBe(
      "Company status: Draft → Published",
    );
  });

  it("does not show account ids or unknown internal fields", () => {
    expect(describeChange({ field: "accountUserId", from: "none", to: "3f1c-secret" })).toBe(
      "Franchise login linked",
    );
    expect(describeChange({ field: "internalThing", from: null, to: "x" })).toBeNull();
    expect(describeChange({ field: "withdrawnTasks", from: null, to: "0" })).toBeNull();
  });

  it("describes task changes and franchise fulfilment failures", () => {
    expect(describeChange({ field: "tasks", from: null, to: "2" })).toBe("Tasks: 2");
    expect(describeChange({ field: "replacedTasks", from: null, to: "1" })).toBe("Tasks replaced: 1");
    expect(describeChange({ field: "taskType", from: null, to: "PICKUP" })).toBe("Task: Pickup");
    expect(describeChange({ field: "reason", from: null, to: "FRANCHISE_DECLINED" })).toBe(
      "Franchise declined the dispatch",
    );
    expect(describeChange({ field: "reason", from: null, to: "FRANCHISE_TERMINATED" })).toBe(
      "Franchise stopped an accepted task",
    );
  });

  it("describes a manual handover", () => {
    expect(describeChange({ field: "preservedTasks", from: null, to: "1" })).toBe("Completed tasks kept: 1");
    expect(describeChange({ field: "preservedTaskTypes", from: null, to: "PICKUP" })).toBe("Kept: Pickup");
    expect(describeChange({ field: "replacedTaskTypes", from: null, to: "DROPOFF+PICKUP" })).toBe(
      "Replaced: Dropoff, Pickup",
    );
    expect(describeChange({ field: "replacedTaskTypes", from: null, to: "none" })).toBeNull();
  });
});

describe("manualAssignmentMessage", () => {
  it("tells admins to hand the rest over when a franchise gave the booking up", () => {
    const message = manualAssignmentMessage("FRANCHISE_TERMINATED", "Needs a franchise.");
    expect(message).toContain("Use Change franchise to hand the remaining work to another franchise");
    expect(message).not.toContain("Assign one manually");
  });

  it("asks for a manual assignment when routing found nobody", () => {
    expect(manualAssignmentMessage("NO_ELIGIBLE_FRANCHISE", "Needs a franchise.")).toBe(
      "No franchise was eligible for this booking. Assign one manually.",
    );
  });
});

describe("describeProcessResult", () => {
  const result: ProcessWaitingResult = {
    offersCreated: 1,
    needManualAssignment: 0,
    skipped: 0,
    failed: 0,
    remaining: 0,
    stoppedReason: null,
  };

  it("keeps a simple result short", () => {
    expect(describeProcessResult(result)).toEqual([
      "1 booking was offered to a franchise.",
      "No bookings are left waiting in this period.",
    ]);
  });

  it("reports failures, early stops and what is left", () => {
    const lines = describeProcessResult({
      ...result,
      offersCreated: 3,
      needManualAssignment: 2,
      failed: 1,
      remaining: 4,
      stoppedReason: "TIME_LIMIT",
    });
    expect(lines).toEqual([
      "3 bookings were offered to a franchise.",
      "2 bookings need manual assignment.",
      "1 booking could not be processed.",
      "Stopped early because it was taking too long.",
      "4 bookings are still waiting. You can run this again.",
    ]);
  });
});

describe("service area labels", () => {
  it("tells admins how to fix a branch that cannot be located", () => {
    expect(branchLocation("NOT_FOUND").message).toBe(
      "Branch address could not be located. Update the address in the Cover Sheet tab before this franchise can receive automatic bookings.",
    );
    expect(branchLocation("SOMETHING_NEW").label).toBe("Something New");
  });

  it("names every geographic exclusion", () => {
    expect(exclusionReason("OUTSIDE_SERVICE_RADIUS")).toBe("Pickup is outside its service radius");
    expect(exclusionReason("BRANCH_ADDRESS_UNGEOCODABLE")).toBe("Branch address could not be located");
    expect(exclusionReason("PARTNER_ACCOUNT_INACTIVE")).toBe("Franchise login is not active");
  });

  it("shows short distances to one decimal place", () => {
    expect(formatDistance(1.04)).toBe("1.0 km");
    expect(formatDistance(108.6)).toBe("109 km");
    expect(pickupDistanceLabel(1.04)).toBe("Approx. straight-line distance from pickup: 1.0 km");
    expect(pickupDistanceLabel(108.6)).not.toMatch(/road|driv/i);
  });

  it("describes a radius change in the history", () => {
    expect(describeChange({ field: "serviceRadiusKm", from: "30", to: "45" })).toBe(
      "Service radius (km): 30 → 45",
    );
  });
});

describe("stopping automatic routing", () => {
  it.each([
    ["", "Enter a reason."],
    ["    ", "Enter a reason."],
    [" abcd ", "Enter at least 5 characters."],
    ["x".repeat(501), "Use at most 500 characters."],
  ])("refuses the reason %j", (reason, message) => {
    expect(stopReasonError(reason)).toBe(message);
  });

  it.each(["abcde", `  ${"x".repeat(500)}  `, "Customer, wants=courier X -> ops"])(
    "accepts the reason %j, counting it trimmed",
    (reason) => {
      expect(stopReasonError(reason)).toBeNull();
    },
  );

  it("tells a stopped session apart from routing that gave up", () => {
    expect(isRoutingStopped({ sessionStatus: "STOPPED" })).toBe(true);
    expect(isRoutingStopped({ sessionStatus: "MANUAL_FALLBACK" })).toBe(false);
    expect(isRoutingStopped({ sessionStatus: null })).toBe(false);
  });

  it("labels the stop in the routing history, keeping the admin's reason whole", () => {
    expect(AUDIT_ACTIONS.ROUTING_STOPPED).toBe("Automatic routing stopped");
    expect(describeChange({ field: "previousState", from: null, to: "OFFER_PENDING" })).toBe("Before: Offer sent");
    expect(describeChange({ field: "withdrawnOffers", from: null, to: "1" })).toBe("Offers withdrawn: 1");
    expect(describeChange({ field: "withdrawnOffers", from: null, to: "0" })).toBeNull();
    expect(describeChange({ field: "previousFallbackReason", from: null, to: "NO_ELIGIBLE_FRANCHISE" })).toBeNull();
    expect(describeChange({ field: "stopReason", from: null, to: "Customer, wants=courier X" })).toBe(
      "Reason: Customer, wants=courier X",
    );
  });
});
