import { describe, expect, it } from "vitest";

import type { ProcessWaitingResult } from "@/services/routing";
import {
  areaLabel,
  automaticOfferStatus,
  describeChange,
  describeProcessResult,
  exclusionReason,
  franchiseSettingsSchema,
  offerStatus,
  pickDirty,
  routeLabel,
  routingConfigSchema,
  routingState,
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
    expect(schema.safeParse({ routingCapacity, maxPackageWeightKg }).success).toBe(true);
  });

  it.each([
    [-1, 10, "routingCapacity"],
    [1.5, 10, "routingCapacity"],
    [Number.NaN, 10, "routingCapacity"],
    [5, 0, "maxPackageWeightKg"],
    [5, -2, "maxPackageWeightKg"],
    [5, 1.234, "maxPackageWeightKg"],
    [5, null, "maxPackageWeightKg"],
  ])("rejects capacity %s and weight %s", (routingCapacity, maxPackageWeightKg, field) => {
    expect(errorPaths(schema.safeParse({ routingCapacity, maxPackageWeightKg }))).toEqual([field]);
  });

  it("allows an empty weight limit when none has been set", () => {
    const result = franchiseSettingsSchema(false).safeParse({
      routingCapacity: 5,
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
