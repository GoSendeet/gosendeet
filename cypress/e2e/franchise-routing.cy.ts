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
};
const detail = {
  routing: booking,
  globalEnabled: true,
  maxAttempts: 5,
  canAutoRoute: true,
  assignmentBlocker: null,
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
      franchise,
      { ...franchise, companyId: "c3", companyName: "Busy Riders", exclusionReason: "AT_CAPACITY" },
    ]));
    cy.intercept("GET", `${API}/admin/companies/${SWIFT}/routing-overview`, ok(franchise)).as("company");
    cy.intercept("GET", `${API}/companies/${SWIFT}`, ok({ id: SWIFT, name: "Swift Riders", status: "published" }));
    cy.intercept("GET", `${API}/company-route-configs*`, ok(page([])));
    cy.intercept("GET", `${API}/bookings/${BOOKING}`, ok({
      id: BOOKING, trackingNumber: "GSD-1", status: "CONFIRMED", maxWeight: 4, weightUnit: "KG",
      length: 1, width: 2, height: 3, dimensionsUnit: "CM", packageType: { name: "Small parcel" },
      sender: { username: "Sender" }, receiver: { name: "Receiver" }, company: null, cost: {}, trackingHistories: [],
    }));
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
  });

  describe("bookings", () => {
    const openList = () => visit("/admin-dashboard", { adminTab: "orders", ordersView: "routing" });
    const openOrder = () => visit(`/admin-dashboard/order/${BOOKING}`);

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
      cy.get("#routingCapacity").type("{selectall}0");
      cy.contains("this franchise gets no automatic offers").should("be.visible");
      cy.contains("button", "Save limits").click();
      cy.wait("@save");
      cy.contains("Routing limits saved").should("be.visible");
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
