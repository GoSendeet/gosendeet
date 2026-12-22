const API = "**/api/v1";
const BOOKING = "11111111-1111-1111-1111-111111111111";
const SWIFT = "22222222-2222-2222-2222-222222222222";

const ok = (data: unknown, message = "ok") => ({ body: { success: true, message, data } });
const page = (content: unknown[], totalPages = 1) => ({
  content,
  page: { size: 10, number: 1, totalElements: content.length, totalPages },
});

const config = {
  globalEnabled: true,
  offerTimeoutSeconds: 240,
  maxAttempts: 5,
  heartbeatTimeoutMinutes: 5,
  weightOnTimeRate: 0.4,
  weightAcceptanceRate: 0.3,
  weightLoadPenalty: 0,
  weightProximity: 0,
  proximityReferenceKm: 50,
};
const summary = {
  globalEnabled: true,
  awaitingRouting: 3,
  inProgress: 1,
  needsManualAssignment: 1,
  assigned: 2,
  assignedNotDispatched: 0,
};
const booking = {
  bookingId: BOOKING,
  trackingNumber: "GSD-1",
  bookingStatus: "CONFIRMED",
  createdAt: "2026-01-02T10:00:00",
  routingState: "NEEDS_MANUAL_ASSIGNMENT",
  needsAttention: true,
  companyId: null,
  companyName: null,
  pickupState: "Lagos",
  deliveryState: "Oyo",
  attemptCount: 1,
  fallbackReason: "NO_ELIGIBLE_FRANCHISE",
  sessionStatus: "MANUAL_FALLBACK",
};
const detail = {
  routing: booking,
  globalEnabled: true,
  maxAttempts: 5,
  canAutoRoute: true,
  assignmentBlocker: null,
  canStopRouting: true,
  stop: null,
  offers: [
    {
      companyId: "c9",
      companyName: "Slow Riders",
      rank: 1,
      status: "REJECTED",
      offeredAt: "2026-01-02T10:00:00",
      expiresAt: "2026-01-02T10:04:00",
      respondedAt: "2026-01-02T10:01:00",
      declineReason: "No rider free",
    },
  ],
};
const franchise = {
  companyId: SWIFT,
  companyName: "Swift Riders",
  companyStatus: "PUBLISHED",
  franchise: true,
  canBeFranchise: true,
  externalProvider: null,
  selfRegistered: false,
  loginEmail: "swift@example.com",
  available: true,
  lastActiveAt: "2026-01-02T10:00:00",
  autoRoutingEnabled: true,
  routingCapacity: 10,
  maxPackageWeightKg: 20,
  activeTasks: 2,
  capacityUsed: 4,
  exclusionReason: null,
  serviceRadiusKm: 30,
  branchAddress: "Ring Road, Ibadan",
  branchLocation: "LOCATED",
  distanceKm: null,
  ignoredRouteConfigs: 0,
};

const order = {
  id: BOOKING, trackingNumber: "GSD-1", status: "CONFIRMED", maxWeight: 4, weightUnit: "KG",
  length: 1, width: 2, height: 3, dimensionsUnit: "CM", packageType: { name: "Small parcel" },
  sender: { username: "Sender" }, receiver: { name: "Receiver" }, company: null, cost: {}, trackingHistories: [],
};

function visit(path: string, session: Record<string, string> = {}, role = "admin") {
  cy.visit(path, {
    onBeforeLoad(win) {
      const items = { authSession: "true", userId: "admin-1", role, ...session };
      Object.entries(items).forEach(([key, value]) => win.sessionStorage.setItem(key, value));
      win.localStorage.setItem("authSession", "true");
    },
  });
}

describe("franchise routing administration", { defaultCommandTimeout: 15000 }, () => {
  beforeEach(() => {
    // Pages served from the service worker's cache never run onBeforeLoad, which signs the admin in.
    cy.intercept("GET", "/registerSW.js", { headers: { "content-type": "application/javascript" }, body: "" });
    cy.intercept({ hostname: "www.googletagmanager.com" }, { statusCode: 204 });
    cy.intercept({ hostname: "maps.googleapis.com", pathname: "/maps/api/js" }, {
      headers: { "content-type": "application/javascript" },
      body: "window.google = { maps: { places: {} } }; window.initMap();",
    });
    cy.intercept(`${API}/**`, ok(null));
    cy.intercept("GET", `${API}/admin/routing-config`, ok(config)).as("config");
    cy.intercept("GET", `${API}/admin/routing/summary`, ok(summary)).as("summary");
    cy.intercept("GET", `${API}/admin/routing/audit-logs*`, ok(page([]))).as("audit");
    cy.intercept("GET", `${API}/admin/routing/bookings?*`, ok(page([booking]))).as("bookings");
    cy.intercept("GET", `${API}/admin/routing/bookings/${BOOKING}`, ok(detail)).as("detail");
    cy.intercept("GET", `${API}/admin/routing/bookings/${BOOKING}/assignable-franchises*`, ok([
      { ...franchise, distanceKm: 1.24 },
      { ...franchise, companyId: "c3", companyName: "Busy Riders", exclusionReason: "AT_CAPACITY", distanceKm: 3 },
      {
        ...franchise, companyId: "c4", companyName: "Lagos Riders", exclusionReason: "OUTSIDE_SERVICE_RADIUS",
        distanceKm: 108.6, branchAddress: "Ikeja, Lagos",
      },
    ]));
    cy.intercept("GET", `${API}/admin/companies/${SWIFT}/routing-overview`, ok(franchise)).as("company");
    cy.intercept("GET", `${API}/companies/${SWIFT}`, ok({ id: SWIFT, name: "Swift Riders", status: "published" }));
    cy.intercept("GET", `${API}/company-route-configs*`, ok(page([])));
    cy.intercept("GET", `${API}/bookings/${BOOKING}`, ok(order));
    cy.on("uncaught:exception", (error) =>
      error.message.includes("ResizeObserver loop") ? false : undefined);
  });

  describe("global settings", () => {
    const open = () => visit("/admin-dashboard", { adminTab: "settings", settingsTab: "routing" });
    const globalSwitch = () => cy.get('[role="switch"][aria-label="Automatic routing"]');

    it("asks before pausing, and does not show success until the server confirms", () => {
      cy.intercept("PUT", `${API}/admin/routing-config`, (req) => {
        expect(req.body).to.deep.equal({ globalEnabled: false });
        req.reply({ delay: 400, ...ok({ ...config, globalEnabled: false }) });
      }).as("save");
      open();
      globalSwitch().should("have.attr", "aria-checked", "true").click();
      cy.contains('[role="dialog"]', "Pause automatic routing?").within(() => {
        cy.contains("button", "Cancel").click();
      });
      cy.get("@save.all").should("have.length", 0);

      globalSwitch().click();
      cy.intercept("GET", `${API}/admin/routing-config`, ok({ ...config, globalEnabled: false }));
      cy.contains('[role="dialog"] button', "Pause routing").click().should("be.disabled");
      cy.contains("Automatic routing is paused").should("not.exist");
      cy.wait("@save");
      cy.contains("Automatic routing is paused").should("be.visible");
      globalSwitch().should("have.attr", "aria-checked", "false");
      cy.contains("Franchises can still accept offers they already have.").should("be.visible");
    });

    it("leaves the switch on when saving fails", () => {
      cy.intercept("PUT", `${API}/admin/routing-config`, { statusCode: 500, body: { message: "SQL boom" } });
      open();
      globalSwitch().click();
      cy.contains('[role="dialog"] button', "Pause routing").click();
      cy.get('[role="dialog"] [role="alert"]').should("contain", "Unable to save the routing settings");
      cy.contains("SQL boom").should("not.exist");
      cy.contains('[role="dialog"] button', "Cancel").click();
      globalSwitch().should("have.attr", "aria-checked", "true");
    });

    it("validates numbers, keeps a saved 0 weight and sends only what changed", () => {
      cy.intercept("PUT", `${API}/admin/routing-config`, (req) => {
        expect(req.body).to.deep.equal({ maxAttempts: 3 });
        req.reply(ok({ ...config, maxAttempts: 3 }));
      }).as("save");
      open();
      cy.get("#weightLoadPenalty").should("have.value", "0");
      cy.get("#maxAttempts").type("{selectall}0");
      cy.contains("button", "Save settings").click();
      cy.contains("Maximum attempts must be at least 1").should("be.visible");
      cy.get("@save.all").should("have.length", 0);
      cy.get("#maxAttempts").type("{selectall}3");
      cy.contains("button", "Save settings").click();
      cy.wait("@save");
      cy.contains("Routing settings saved").should("be.visible");
    });

    it("offers a retry when settings cannot be loaded, then shows the history", () => {
      cy.intercept("GET", `${API}/admin/routing-config`, { forceNetworkError: true });
      cy.intercept("GET", `${API}/admin/routing/audit-logs*`, ok(page([{
        id: "a1", action: "ROUTING_CONFIG_UPDATED", createdAt: "2026-01-02T10:00:00", actorName: "Ada",
        bookingId: null, trackingNumber: null, companyId: null, companyName: null, previousCompanyName: null,
        changes: [{ field: "maxAttempts", from: "5", to: "3" }],
      }], 2)));
      cy.intercept("GET", `${API}/admin/routing/audit-logs*action=FORCE_ASSIGN*`, ok(page([]))).as("filtered");
      open();
      cy.contains("Maximum attempts: 5 → 3").should("be.visible");
      cy.contains("Ada").should("be.visible");
      cy.get('[aria-label="Filter by event"]').click();
      cy.contains('[role="option"]', "Manual assignment").click();
      cy.wait("@filtered");
      cy.intercept("GET", `${API}/admin/routing-config`, ok(config));
      cy.contains("button", "Try again").click();
      globalSwitch().should("be.visible");
    });

    it("keeps a long history in a scrolling box under a fixed header", () => {
      const entries = Array.from({ length: 10 }, (_, i) => ({
        id: `a${i}`, action: "ROUTING_CONFIG_UPDATED", createdAt: "2026-01-02T10:00:00", actorName: `Admin ${i}`,
        bookingId: null, trackingNumber: null, companyId: null, companyName: null, previousCompanyName: null,
        changes: [{ field: "maxAttempts", from: "5", to: "3" }, { field: "offerTimeoutSeconds", from: "90", to: "120" }],
      }));
      cy.intercept("GET", `${API}/admin/routing/audit-logs*`, ok(page(entries, 3)));
      cy.viewport(1280, 900); // the column header shows on desktop widths
      open();
      cy.get('[aria-label="Routing history entries"]').as("entries")
        .should("have.css", "max-height", "480px")
        .and("have.css", "overflow-y", "auto")
        .and(($el) => expect($el[0].scrollHeight).to.be.greaterThan($el[0].clientHeight));
      cy.get("@entries").scrollTo("bottom");
      cy.contains("Admin 9").should("be.visible");
      cy.get('section[aria-label="Routing history"]').contains("What changed").should("be.visible");
      cy.get('section[aria-label="Routing history"] [aria-label="Go to next page"]').should("be.visible");
    });
  });

  describe("bookings", () => {
    const openList = () => visit("/admin-dashboard", { adminTab: "orders", ordersView: "routing" });
    const openOrder = () => visit(`/admin-dashboard/order/${BOOKING}`);

    /** Answers with whatever status the franchise has set by then. */
    const orderWithStatus = () => {
      const current = { status: "CONFIRMED" };
      cy.intercept("GET", `${API}/bookings/${BOOKING}`, (req) => req.reply(ok({ ...order, status: current.status })))
        .as("order");
      return current;
    };
    // React Query refetches stale queries when the page becomes visible again.
    const windowRegainsFocus = () => cy.window().trigger("visibilitychange");

    it("shows a franchise's status change on the order without a reload", () => {
      const current = orderWithStatus();
      openOrder();
      cy.contains("p", "Confirmed").should("be.visible");

      cy.then(() => { current.status = "PICKED_UP"; });
      windowRegainsFocus();
      cy.contains("p", "Picked Up").should("be.visible");

      // And on its own, within the 30 second refresh.
      cy.then(() => { current.status = "DELIVERED"; });
      cy.contains("p", "Delivered", { timeout: 40000 }).should("be.visible");
      cy.location("pathname").should("eq", `/admin-dashboard/order/${BOOKING}`);
    });

    it("does not refresh the order while the admin is updating its progress", () => {
      const current = orderWithStatus();
      openOrder();
      cy.contains("p", "Confirmed").should("be.visible");
      cy.contains("button", "Update Progress").click();
      cy.get('input[placeholder="Enter location"]').type("Ring Road depot");

      cy.get("@order.all").then((before) => {
        current.status = "PICKED_UP";
        windowRegainsFocus();
        cy.wait(32000); // longer than the 30 second refresh
        cy.get("@order.all").should("have.length", before.length);
      });
      cy.get('input[placeholder="Enter location"]').should("have.value", "Ring Road depot");

      cy.get("body").type("{esc}");
      cy.get('input[placeholder="Enter location"]').should("not.exist");
      windowRegainsFocus();
      cy.contains("p", "Picked Up").should("be.visible");
    });

    it("filters the list and opens a booking from it", () => {
      cy.intercept("GET", `${API}/admin/routing/bookings?filter=AWAITING_ROUTING*`, ok(page([booking]))).as("awaiting");
      openList();
      cy.contains("No franchise was eligible for this booking.").should("be.visible");
      cy.contains("button", "Awaiting routing").click();
      cy.wait("@awaiting");
      cy.contains("a", "GSD-1").click();
      cy.contains("Small parcel").should("exist");
      cy.contains("No rider free").should("be.visible");
      cy.contains("1 of 5").should("be.visible");
    });

    it("pages through bookings, and steps back when the page being viewed empties", () => {
      const lastPage = { total: 2 };
      cy.intercept("GET", `${API}/admin/routing/bookings?*`, (req) => {
        const onPage = Number(new URL(req.url).searchParams.get("page"));
        const rows = onPage <= lastPage.total ? [{ ...booking, trackingNumber: `GSD-P${onPage}` }] : [];
        req.reply(ok(page(rows, lastPage.total)));
      });
      openList();
      cy.contains("a", "GSD-P1").should("be.visible");
      cy.get('[aria-label="Go to next page"]').click();
      cy.contains("a", "GSD-P2").should("be.visible");

      // The bookings on page 2 get assigned, and the next refresh finds one page left.
      cy.then(() => { lastPage.total = 1; });
      cy.window().trigger("visibilitychange");
      cy.contains("a", "GSD-P1").should("be.visible");
      cy.contains("No bookings need manual assignment.").should("not.exist");
    });

    it("shows a helpful empty state", () => {
      cy.intercept("GET", `${API}/admin/routing/bookings?*`, ok(page([], 0)));
      openList();
      cy.contains("No bookings need manual assignment.").should("be.visible");
    });

    it("processes waiting bookings and reports what happened", () => {
      cy.intercept("POST", `${API}/admin/routing/waiting-bookings/process`, (req) => {
        expect(req.body).to.deep.equal({ batchSize: 5, maxAgeDays: 14 });
        req.reply(ok({ offersCreated: 2, needManualAssignment: 1, skipped: 0, failed: 0, remaining: 0, stoppedReason: null, results: [] }));
      }).as("process");
      openList();
      cy.contains("button", "Process waiting bookings").click();
      cy.get("#batchSize").type("{selectall}21");
      cy.contains("button", "Start processing").should("be.disabled");
      cy.get("#batchSize").type("{selectall}5");
      cy.contains("button", "Start processing").click();
      cy.wait("@process");
      cy.contains("2 bookings were offered to a franchise.").should("be.visible");
      cy.contains("1 booking needs manual assignment.").should("be.visible");
    });

    it("does not offer processing while routing is paused", () => {
      cy.intercept("GET", `${API}/admin/routing/summary`, ok({ ...summary, globalEnabled: false }));
      openList();
      cy.contains("Automatic routing is paused").should("be.visible");
      cy.contains("button", "Process waiting bookings").should("be.disabled");
    });

    it("assigns and dispatches after review, and recovers from a failed attempt", () => {
      let attempts = 0;
      cy.intercept("POST", `${API}/bookings/${BOOKING}/force-assign`, (req) => {
        expect(req.body).to.deep.equal({ companyId: SWIFT });
        attempts += 1;
        if (attempts === 1) req.reply({ statusCode: 503, body: { message: "db down" } });
        else req.reply({ delay: 300, ...ok({ bookingId: BOOKING, companyId: SWIFT, companyName: "Swift Riders", tasksDispatched: 2, alreadyAssigned: false }) });
      }).as("assign");
      openOrder();
      cy.contains("button", "Assign franchise").click();
      cy.contains("button", "Review").should("be.disabled");
      cy.contains("label", "Busy Riders").should("contain", "Capacity reached");
      cy.contains("label", "Swift Riders").should("contain", "Approx. straight-line distance from pickup: 1.2 km (radius 30 km)");
      cy.contains("label", "Lagos Riders")
        .should("contain", "Pickup is outside its service radius")
        .and("contain", "Approx. straight-line distance from pickup: 109 km");
      cy.contains("label", "Swift Riders").click();
      cy.contains("button", "Review").click();
      cy.contains("Confirm assignment").should("be.visible");
      cy.contains("button", "Assign and dispatch").click();
      cy.contains("It is safe to try again.").should("be.visible");
      cy.contains("db down").should("not.exist");
      cy.contains("Assigned to Swift Riders and dispatched").should("not.exist");

      cy.intercept("GET", `${API}/admin/routing/bookings/${BOOKING}`, ok({
        ...detail, canAutoRoute: false,
        routing: { ...booking, routingState: "ASSIGNED", companyId: SWIFT, companyName: "Swift Riders", fallbackReason: null },
      }));
      cy.contains('[role="dialog"] button', "Try again").click();
      cy.contains("Assigned to Swift Riders and dispatched").should("be.visible");
      cy.contains("button", "Change franchise").should("be.visible");
      cy.get("@assign.all").should("have.length", 2);
    });

    describe("stopping automatic routing", () => {
      const REASON = "Customer wants Swift Riders, see ticket #42";
      const pendingOffer = {
        companyId: SWIFT, companyName: "Swift Riders", rank: 2, status: "PENDING",
        offeredAt: "2026-01-02T10:05:00", expiresAt: "2099-01-02T10:09:00", respondedAt: null, declineReason: null,
      };
      const offerPending = {
        ...detail, canAutoRoute: false,
        routing: { ...booking, routingState: "OFFER_PENDING", fallbackReason: null, sessionStatus: "IN_PROGRESS", attemptCount: 2 },
        offers: [pendingOffer, ...detail.offers],
      };
      const stopped = {
        ...offerPending, canStopRouting: false,
        routing: { ...offerPending.routing, routingState: "NEEDS_MANUAL_ASSIGNMENT", sessionStatus: "STOPPED" },
        offers: [{ ...pendingOffer, status: "WITHDRAWN", respondedAt: "2026-01-02T10:06:00" }, ...detail.offers],
        stop: { stoppedAt: "2026-01-02T10:06:00", stoppedBy: "ops-ada", reason: REASON, withdrawnOffers: 1, previousState: "OFFER_PENDING" },
      };

      it("asks for a reason, warns about the open offer, then shows the stop and keeps manual assignment", () => {
        cy.intercept("GET", `${API}/admin/routing/bookings/${BOOKING}`, ok(offerPending));
        cy.intercept("POST", `${API}/bookings/${BOOKING}/stop-routing`, (req) => {
          expect(req.body).to.deep.equal({ reason: REASON });
          req.reply({ delay: 300, ...ok({ bookingId: BOOKING, previousState: "OFFER_PENDING", withdrawnOffers: 1, alreadyStopped: false },
            "Automatic routing stopped. The booking is waiting for a manual assignment.") });
        }).as("stop");
        openOrder();
        cy.contains("button", "Stop automatic routing").click();
        cy.contains('[role="dialog"]', "The open offer to Swift Riders will be withdrawn").should("be.visible");
        cy.contains('[role="dialog"] button', "Stop routing").click();
        cy.contains('[role="dialog"]', "Enter a reason.").should("be.visible");
        cy.get("#stopReason").type("  abc ");
        cy.contains('[role="dialog"]', "Enter at least 5 characters.").should("be.visible");
        cy.contains('[role="dialog"]', "3/500").should("be.visible");
        cy.contains('[role="dialog"] button', "Stop routing").should("be.disabled");
        cy.get("@stop.all").should("have.length", 0);

        cy.get("#stopReason").clear().type(`  ${REASON}  `);
        cy.contains('[role="dialog"]', `${REASON.length}/500`).should("be.visible");
        cy.intercept("GET", `${API}/admin/routing/bookings/${BOOKING}`, ok(stopped));
        cy.contains('[role="dialog"] button', "Stop routing").click();
        cy.wait("@stop");
        cy.contains("Automatic routing stopped. The booking is waiting for a manual assignment.").should("be.visible");
        cy.get('[role="dialog"]').should("not.exist");

        cy.contains('[role="status"]', "Automatic routing stopped")
          .should("contain", "Stopped by ops-ada on")
          .and("contain", `Reason: ${REASON}`)
          .and("contain", "Assign a franchise manually.");
        cy.contains("li", "Swift Riders").should("contain", "Withdrawn by admin");
        cy.contains("button", "Assign franchise").should("be.enabled");
        cy.contains("button", "Stop automatic routing").should("not.exist");
        cy.contains("button", "Try automatic routing again").should("not.exist");
        cy.contains("button", "Start automatic routing").should("not.exist");
        cy.get("@stop.all").should("have.length", 1);
      });

      it("keeps the dialog open and explains a refused stop", () => {
        cy.intercept("GET", `${API}/admin/routing/bookings/${BOOKING}`, ok(offerPending));
        cy.intercept("POST", `${API}/bookings/${BOOKING}/stop-routing`, {
          statusCode: 422, body: { success: false, message: "Booking is already assigned to a franchise", data: null },
        }).as("stop");
        openOrder();
        cy.contains("button", "Stop automatic routing").click();
        cy.get("#stopReason").type(REASON);
        cy.contains('[role="dialog"] button', "Stop routing").click();
        cy.wait("@stop");
        cy.contains('[role="dialog"] [role="alert"]', "Booking is already assigned to a franchise").should("be.visible");
        cy.contains('[role="dialog"] button', "Cancel").click();
        cy.get('[role="dialog"]').should("not.exist");
      });

      it("does not offer stopping when the booking cannot be stopped", () => {
        cy.intercept("GET", `${API}/admin/routing/bookings/${BOOKING}`, ok({ ...detail, canStopRouting: false }));
        openOrder();
        cy.contains("button", "Try automatic routing again").should("be.visible");
        cy.contains("button", "Stop automatic routing").should("not.exist");
      });

      it("keeps the stop history but does not ask for an assignment once the booking has franchise work", () => {
        cy.intercept("GET", `${API}/admin/routing/bookings/${BOOKING}`, ok({
          ...stopped,
          routing: { ...stopped.routing, routingState: "MANUAL_DISPATCH" },
          assignmentBlocker: "Booking already has tasks. Manage them from the task board.",
        }));
        openOrder();
        cy.contains('[role="status"]', "Automatic routing stopped")
          .should("contain", "Stopped by ops-ada on")
          .and("contain", `Reason: ${REASON}`)
          .and("contain", "Tasks were created by hand, so automatic routing will not touch this booking.")
          .and("not.contain", "Assign a franchise manually.");
        cy.contains("Booking already has tasks. Manage them from the task board.").should("be.visible");
        cy.contains("button", "Try automatic routing again").should("not.exist");
      });

      it("marks stopped bookings in the list and explains the stop in the routing history", () => {
        cy.intercept("GET", `${API}/admin/routing/bookings?*`, ok(page([stopped.routing])));
        openList();
        cy.contains("Automatic routing stopped by an admin.").should("be.visible");
        cy.contains("No franchise was eligible for this booking.").should("not.exist");

        cy.intercept("GET", `${API}/admin/routing/audit-logs*`, ok(page([{
          id: "s1", action: "ROUTING_STOPPED", createdAt: "2026-01-02T10:06:00", actorName: "ops-ada", actorType: "USER",
          bookingId: BOOKING, trackingNumber: "GSD-1", companyId: null, companyName: null, previousCompanyName: null,
          changes: [
            { field: "previousState", from: null, to: "OFFER_PENDING" },
            { field: "withdrawnOffers", from: null, to: "1" },
            { field: "stopReason", from: null, to: "Wrong area, re-quote: price=old" },
          ],
        }])));
        visit("/admin-dashboard", { adminTab: "settings", settingsTab: "routing" });
        cy.contains("Automatic routing stopped").should("be.visible");
        cy.contains("Before: Offer sent").should("be.visible");
        cy.contains("Offers withdrawn: 1").should("be.visible");
        cy.contains("Reason: Wrong area, re-quote: price=old").should("be.visible");
      });
    });

    it("explains why a booking cannot be assigned", () => {
      cy.intercept("GET", `${API}/admin/routing/bookings/${BOOKING}`, ok({
        ...detail, canAutoRoute: false, assignmentBlocker: "Booking must be paid before it can be assigned",
      }));
      openOrder();
      cy.contains("A franchise can't be assigned: Booking must be paid before it can be assigned.").should("be.visible");
      cy.contains("button", "Assign franchise").should("be.disabled");
    });
  });

  describe("companies", () => {
    const openCompany = () => visit(`/admin-dashboard/company/${SWIFT}`, { companyTab: "routing" });

    it("lists franchises and filters by routing status", () => {
      cy.intercept("GET", `${API}/admin/routing/franchises*`, (req) => {
        const full = req.url.includes("filter=AT_CAPACITY");
        req.reply(ok(page([{ ...franchise, exclusionReason: full ? "AT_CAPACITY" : null }])));
      });
      visit("/admin-dashboard", { adminTab: "companies", companiesView: "routing" });
      cy.contains("Receiving offers").should("be.visible");
      cy.contains("4 of 10 tasks").should("be.visible");
      cy.get('[aria-label="Filter by routing status"]').click();
      cy.contains('[role="option"]', "Capacity reached").click();
      cy.contains("span", "Capacity reached").should("be.visible");
      cy.contains("a", "Swift Riders").click();
      cy.contains("Receiving automatic offers").should("be.visible");
    });

    it("confirms before disabling and sends only that setting", () => {
      cy.intercept("PATCH", `${API}/admin/companies/${SWIFT}/routing-settings`, (req) => {
        expect(req.body).to.deep.equal({ autoRoutingEnabled: false });
        req.reply(ok({ ...franchise, autoRoutingEnabled: false }));
      }).as("save");
      openCompany();
      cy.get('[role="switch"]').click();
      cy.get("@save.all").should("have.length", 0);
      cy.intercept("GET", `${API}/admin/companies/${SWIFT}/routing-overview`, ok({
        ...franchise, autoRoutingEnabled: false, exclusionReason: "ROUTING_DISABLED",
      }));
      cy.contains('[role="dialog"] button', "Turn off").click();
      cy.wait("@save");
      cy.get('[role="switch"]').should("have.attr", "aria-checked", "false");
      cy.contains("Not receiving automatic offers").should("be.visible");
    });

    it("validates limits and explains a capacity of 0", () => {
      cy.intercept("PATCH", `${API}/admin/companies/${SWIFT}/routing-settings`, (req) => {
        expect(req.body).to.deep.equal({ routingCapacity: 0 });
        req.reply(ok({ ...franchise, routingCapacity: 0 }));
      }).as("save");
      openCompany();
      cy.get("#routingCapacity").type("{selectall}-1");
      cy.contains("button", "Save limits").click();
      cy.contains("Capacity must be at least 0").should("be.visible");
      cy.get("#routingCapacity").type("{selectall}2.5");
      cy.contains("button", "Save limits").click();
      cy.contains("Capacity must be a whole number").should("be.visible");
      cy.get("@save.all").should("have.length", 0);
      cy.get("#routingCapacity").type("{selectall}0");
      cy.contains("this franchise gets no automatic offers").should("be.visible");
      cy.contains("button", "Save limits").click();
      cy.wait("@save");
      cy.contains("Routing limits saved").should("be.visible");
    });

    it("sets the service radius and rejects values the server would refuse", () => {
      cy.intercept("PATCH", `${API}/admin/companies/${SWIFT}/routing-settings`, (req) => {
        expect(req.body).to.deep.equal({ serviceRadiusKm: 45 });
        req.reply(ok({ ...franchise, serviceRadiusKm: 45 }));
      }).as("save");
      openCompany();
      cy.contains("label", "Service Radius (km)").should("be.visible");
      cy.contains("from this franchise's branch address to the customer's pickup").should("be.visible");
      cy.contains("Bookings with a pickup further away are not offered to this franchise").should("be.visible");
      cy.get("#serviceRadiusKm").should("have.value", "30").type("{selectall}0");
      cy.contains("button", "Save limits").click();
      cy.contains("Service radius must be at least 1").should("be.visible");
      cy.get("#serviceRadiusKm").type("{selectall}301");
      cy.contains("button", "Save limits").click();
      cy.contains("Service radius must be at most 300").should("be.visible");
      cy.get("#serviceRadiusKm").type("{selectall}2.5");
      cy.contains("button", "Save limits").click();
      cy.contains("Service radius must be a whole number").should("be.visible");
      cy.get("@save.all").should("have.length", 0);
      cy.get("#serviceRadiusKm").type("{selectall}45");
      cy.contains("button", "Save limits").click();
      cy.wait("@save");
      cy.contains("Routing limits saved").should("be.visible");
    });

    it("shows the server's radius error on the field", () => {
      const message = "Service radius must be a whole number of km from 1 to 300";
      cy.intercept("PATCH", `${API}/admin/companies/${SWIFT}/routing-settings`, {
        statusCode: 400,
        body: { serviceRadiusKm: message },
      }).as("save");
      openCompany();
      cy.get("#serviceRadiusKm").type("{selectall}45");
      cy.contains("button", "Save limits").click();
      cy.wait("@save");
      cy.get("#serviceRadiusKm-error").should("have.text", message);
      cy.get("#serviceRadiusKm").should("have.attr", "aria-invalid", "true");
    });

    it("shows the server's capacity error on the field", () => {
      const message = "Routing capacity must be a whole number of tasks, 0 or more";
      cy.intercept("PATCH", `${API}/admin/companies/${SWIFT}/routing-settings`, {
        statusCode: 400,
        body: { routingCapacity: message },
      }).as("save");
      openCompany();
      cy.get("#routingCapacity").type("{selectall}6");
      cy.contains("button", "Save limits").click();
      cy.wait("@save");
      cy.get("#routingCapacity-error").should("have.text", message);
      cy.get("#routingCapacity").should("have.attr", "aria-invalid", "true");
    });

    it("shows the branch location and how to fix one that cannot be found", () => {
      cy.intercept("GET", `${API}/admin/companies/${SWIFT}/routing-overview`, ok({
        ...franchise, branchAddress: "Nowhere Street", branchLocation: "NOT_FOUND",
        exclusionReason: "BRANCH_ADDRESS_UNGEOCODABLE", ignoredRouteConfigs: 2,
      }));
      cy.intercept("POST", `${API}/admin/companies/${SWIFT}/branch-location`, (req) => {
        req.reply({ body: { success: true, message: "Branch address located", data: franchise } });
      }).as("locate");
      openCompany();
      cy.contains("Branch: Could not be located").should("be.visible");
      cy.contains("Branch address could not be located").should("be.visible");
      cy.get('[role="alert"]').should("contain",
        "Branch address could not be located. Update the address in the Cover Sheet tab before this franchise can receive automatic bookings.");
      cy.contains("Nowhere Street").should("be.visible");
      cy.contains("2 routes from before franchises had a service radius").should("be.visible");
      cy.contains("maps.googleapis").should("not.exist");

      cy.intercept("GET", `${API}/admin/companies/${SWIFT}/routing-overview`, ok(franchise));
      cy.contains("button", "Check address now").click();
      cy.wait("@locate");
      cy.contains("Branch address located").should("be.visible");
      cy.contains("Branch: Located").should("be.visible");
      cy.contains("Its location allows automatic bookings.").should("be.visible");
      cy.contains("button", "Check address now").should("not.exist");
    });

    it("hides the Routes tab for franchises but not for other companies", () => {
      visit(`/admin-dashboard/company/${SWIFT}`, { companyTab: "routes" });
      cy.wait("@company");
      cy.contains("button", "Cover Sheet").should("be.visible");
      cy.contains("button", /^Routes$/).should("not.exist");
      cy.contains("Branch Address").should("be.visible");

      cy.intercept("GET", `${API}/admin/companies/${SWIFT}/routing-overview`, ok({
        ...franchise, franchise: false, serviceRadiusKm: null,
      }));
      visit(`/admin-dashboard/company/${SWIFT}`, { companyTab: "routes" });
      cy.contains("button", /^Routes$/).should("be.visible");
    });

    it("marks a company as a franchise and shows why a login was refused", () => {
      cy.intercept("GET", `${API}/admin/companies/${SWIFT}/routing-overview`, ok({
        ...franchise, franchise: false, loginEmail: null,
      }));
      cy.intercept("PUT", `${API}/admin/companies/${SWIFT}/franchise-status`, (req) => {
        expect(req.body).to.deep.equal({ franchise: true, accountEmail: "x@example.com" });
        req.reply({ statusCode: 422, body: { success: false, message: "That email belongs to an account that is not a franchise account", data: null } });
      }).as("status");
      openCompany();
      cy.get("#routingCapacity").should("not.exist");
      cy.get("#franchise-login").type("x@example.com");
      cy.contains("button", "Mark as franchise").click();
      cy.contains("That email belongs to an account that is not a franchise account").should("be.visible");
      cy.get('[role="dialog"]').should("not.exist");
    });

    it("creates a login, reports a failed invitation and sends it again", () => {
      let created = false;
      let mailWorks = false;
      cy.intercept("GET", `${API}/admin/companies/${SWIFT}/routing-overview`, (req) =>
        req.reply(ok({ ...franchise, loginEmail: created ? "new@example.com" : null, loginPending: created })),
      );
      cy.intercept("POST", `${API}/admin/companies/${SWIFT}/franchise-invitation`, (req) =>
        req.reply(mailWorks ? ok(null) : { statusCode: 502, body: { success: false, message: "x", data: null } }),
      );
      cy.intercept("PUT", `${API}/admin/companies/${SWIFT}/franchise-status`, (req) => {
        if (req.body.createAccount) {
          expect(req.body).to.deep.equal({ franchise: true, accountEmail: "new@example.com", createAccount: true });
          created = true;
          req.reply(ok({ ...franchise, loginEmail: "new@example.com", loginPending: true }));
        } else {
          req.reply({ statusCode: 422, body: { success: false, message: "No account uses that email address yet", data: "LOGIN_ACCOUNT_NOT_FOUND" } });
        }
      }).as("status");
      openCompany();
      cy.get("#franchise-login").type("new@example.com");
      cy.contains("button", "Link login").click();
      cy.get('[role="dialog"]').should("contain.text", "new@example.com").and("contain.text", "set a password");
      cy.get("@status.all").should("have.length", 1);
      cy.get('[role="dialog"]').contains("button", "Create login").click();
      cy.contains("The login was created, but the invitation email could not be sent").should("be.visible");
      cy.get('[role="dialog"]').should("not.exist");
      cy.contains("Hasn't signed in yet").should("be.visible").then(() => {
        mailWorks = true;
      });
      cy.contains("button", "Resend invitation").click();
      cy.contains("Invitation sent to new@example.com").should("be.visible");
    });

    it("explains capacity in tasks and shows the backend's usage", () => {
      openCompany();
      cy.contains("4 of 10 tasks").should("be.visible");
      cy.contains("Active tasks: 2. Pending offers also hold capacity.").should("be.visible");
      cy.get("#routingCapacity-hint").should("contain.text", "Counted in tasks, not bookings");
    });

    it("replaces a linked login only after confirmation", () => {
      cy.intercept("PUT", `${API}/admin/companies/${SWIFT}/franchise-status`, (req) => {
        expect(req.body).to.deep.equal({ franchise: true, accountEmail: "new@example.com", replaceAccount: true });
        req.reply(ok({ ...franchise, loginEmail: "new@example.com" }));
      }).as("replace");
      openCompany();
      cy.contains("button", "Change login").click();
      cy.get("#franchise-login").type("new@example.com");
      cy.contains("button", "Link login").click();
      cy.get('[role="dialog"]').should("contain.text", "swift@example.com").and("contain.text", "will lose access");
      cy.get("@replace.all").should("have.length", 0);
      cy.get('[role="dialog"]').contains("button", "Replace login").click();
      cy.wait("@replace");
      cy.contains("Franchise login linked").should("be.visible");
    });

    it("connects a company to a courier explicitly, whatever its name", () => {
      const company = { ...franchise, companyName: "Gigantic Riders", franchise: false, loginEmail: null };
      cy.intercept("GET", `${API}/admin/companies/${SWIFT}/routing-overview`, ok(company));
      cy.intercept("PUT", `${API}/admin/companies/${SWIFT}/external-provider`, (req) => {
        expect(req.body).to.deep.equal({ provider: "FEZ" });
        req.reply(ok({ ...company, canBeFranchise: false, externalProvider: "FEZ" }));
      }).as("provider");
      openCompany();
      cy.contains("button", "Mark as franchise").should("exist");
      cy.get('button[aria-label="External delivery provider"]').should("contain.text", "None").click();
      cy.contains('[role="option"]', "FEZ Delivery").click();
      cy.contains("button", "Save provider").click();
      cy.get('[role="dialog"]').contains("button", "Connect").click();
      cy.wait("@provider");
      cy.contains("External provider updated").should("be.visible");
    });
  });

  it("works on a phone without sideways scrolling", () => {
    cy.viewport(390, 844);
    for (const session of [
      { adminTab: "settings", settingsTab: "routing" },
      { adminTab: "orders", ordersView: "routing" },
    ]) {
      visit("/admin-dashboard", session);
      cy.get('section[aria-label]').should("be.visible");
      cy.document().its("documentElement").should((el) => expect(el.scrollWidth).to.be.at.most(391));
    }
    visit(`/admin-dashboard/order/${BOOKING}`);
    cy.contains("button", "Assign franchise").click();
    cy.contains("label", "Swift Riders").should("be.visible");
  });

  it("keeps non-admins out and requests nothing", () => {
    for (const role of ["user", "partner"]) {
      visit("/admin-dashboard", { adminTab: "orders", ordersView: "routing" }, role);
      cy.location("pathname").should("not.contain", "admin-dashboard");
    }
    cy.get("@summary.all").should("have.length", 0);
  });
});

describe("franchise partner settings", { defaultCommandTimeout: 15000 }, () => {
  const profile = {
    companyId: SWIFT, companyName: "Swift Riders", companyEmail: "swift@example.test", companyPhone: "08000000000",
    firstName: "Test", lastName: "Partner", phone: "08000000000",
    address: "Ring Road", city: "Ibadan", state: "Oyo", country: "Nigeria", status: "PUBLISHED",
  };

  beforeEach(() => {
    cy.intercept("GET", "/registerSW.js", { headers: { "content-type": "application/javascript" }, body: "" });
    cy.intercept({ hostname: "www.googletagmanager.com" }, { statusCode: 204 });
    cy.intercept({ hostname: "maps.googleapis.com", pathname: "/maps/api/js" }, {
      headers: { "content-type": "application/javascript" },
      body: "window.google = { maps: { places: {} } }; window.initMap();",
    });
    cy.intercept(`${API}/**`, ok(null));
    cy.intercept("GET", `${API}/franchise/profile`, { body: profile });
    cy.intercept("GET", `${API}/users/partner-1`, ok({ id: "partner-1", firstName: "Test", lastName: "Partner", role: "PARTNER" }));
    cy.on("uncaught:exception", () => false);
  });

  const openSettings = () =>
    visit("/franchise", { userId: "partner-1", franchiseDashboardTab: "settings" }, "partner");

  it("shows a loading state, never made-up details, while the profile loads", () => {
    // The first visit is slow, so start on another tab and hold the profile only once the page is up.
    cy.viewport(1280, 800);
    cy.intercept("GET", `${API}/franchise/notifications*`, { body: page([]) });
    visit("/franchise", { userId: "partner-1", franchiseDashboardTab: "notifications" }, "partner");
    cy.contains("h1", "Notifications", { timeout: 90000 }).should("be.visible");
    let release: () => void = () => {};
    const answered = new Promise<void>((resolve) => (release = resolve));
    cy.intercept("GET", `${API}/franchise/profile`, (req) =>
      answered.then(() => req.reply({ body: profile })),
    ).as("profile");
    cy.contains("button", "Profile & Settings").click();
    cy.contains('[role="status"]', "Loading your profile").should("be.visible");
    cy.contains("Adewale").should("not.exist");
    cy.get("#branch-address").should("not.exist");
    cy.then(() => release());
    cy.wait("@profile");
    cy.get("#branch-address").should("have.value", "Ring Road");
    cy.contains("Test Partner").should("be.visible");
  });

  it("explains a failed load and loads the profile on retry", () => {
    let calls = 0;
    cy.intercept("GET", `${API}/franchise/profile`, (req) => {
      calls += 1;
      if (calls === 1) req.reply({ statusCode: 503, body: { message: "down" } });
      else req.reply({ body: profile });
    }).as("profile");
    openSettings();
    cy.contains('[role="alert"]', "We couldn't load your profile", { timeout: 90000 }).should("be.visible");
    cy.get("#branch-address").should("not.exist");
    cy.contains("button", "Try again").click();
    cy.get("#branch-address").should("have.value", "Ring Road");
  });

  it("says when there is no profile instead of inventing one", () => {
    cy.intercept("GET", `${API}/franchise/profile`, { body: {} });
    openSettings();
    cy.contains("Your profile has not been set up yet", { timeout: 90000 }).should("be.visible");
    cy.get("#branch-address").should("not.exist");
    cy.contains("button", "Save Changes").should("not.exist");
  });

  it("says an offer can no longer be answered when it was withdrawn, and drops it from the list", () => {
    const offer = {
      id: "o1", routingSessionId: "s1", companyId: SWIFT, offerRank: 1, offeredAt: "2026-01-02T10:00:00",
      expiresAt: "2099-01-02T10:04:00", status: "PENDING", trackingNumber: "GSD-1",
      pickupLocation: "Ring Road, Ibadan", destination: "Dugbe, Ibadan",
    };
    let withdrawn = false;
    cy.intercept("GET", `${API}/franchise/routing-offers`, (req) => req.reply({ body: withdrawn ? [] : [offer] }));
    cy.intercept("POST", `${API}/franchise/routing-offers/o1/accept`, (req) => {
      withdrawn = true;
      req.reply({ statusCode: 409, body: "" });
    }).as("accept");
    // The dashboard around the offers reads these as plain JSON, not the { data } wrapper of the catch-all stub.
    cy.intercept("GET", `${API}/franchise/dashboard/activity*`, { body: [] });
    cy.intercept("GET", `${API}/franchise/dashboard/summary*`, { body: {} });
    visit("/franchise", { userId: "partner-1" }, "partner");
    cy.contains("#GSD-1", { timeout: 90000 }).should("be.visible");
    cy.contains("button", "Accept").click();
    cy.wait("@accept");
    cy.contains("This offer can no longer be accepted or declined. It may have expired, been withdrawn or already been answered, or the booking may have changed. Contact GoSendeet if you think this is wrong.")
      .should("be.visible");
    cy.contains("status code 409").should("not.exist");
    cy.contains("#GSD-1").should("not.exist");
  });

  it("shows the branch address read-only and never sends it", () => {
    cy.intercept("PUT", `${API}/franchise/profile`, (req) => {
      expect(req.body).not.to.have.any.keys("address", "city", "state", "country");
      expect(req.body.companyPhone).to.equal("08011112222");
      req.reply({ body: { ...profile, companyPhone: "08011112222" } });
    }).as("saveProfile");
    // Opens straight on the Settings tab; the partner pages load slowly the first time.
    visit("/franchise", { userId: "partner-1", franchiseDashboardTab: "settings" }, "partner");
    cy.get("#branch-address", { timeout: 90000 }).should("have.value", "Ring Road").and("have.attr", "readonly");
    cy.get("#branch-city").should("have.value", "Ibadan").and("have.attr", "readonly");
    cy.contains("only GoSendeet can change it").should("be.visible");
    cy.get('input[placeholder="Enter phone number"]').clear().type("08011112222");
    cy.contains("button", "Save Changes").click();
    cy.wait("@saveProfile");
  });
});
