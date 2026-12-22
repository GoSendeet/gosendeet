# Web-chat interactive messages, payment confirmation, and transaction tracking

## Status — read this first

This plan picks up mid-session after a round of live testing against local dev
surfaced a cluster of related bugs. One sub-area (web-channel booking
authentication) was fully fixed and verified this session. The rest
(interactive messages, payment webhook, tracking retrieval) was diagnosed in
detail — root causes found and confirmed by reading the actual code — but
**no code has been written for it yet**. This file is the handoff for a future
session to implement from.

## ⚠️ First thing to fix next session (found 2026-12-22, staging retest)

**Check phone-on-file *before* showing the receiver-details (contact-capture)
form, not after a failed booking attempt — avoid the "sender-phone rabbit
hole."**

The `sender-phone-prompt` card (gosendeet-backend #227, whatsapp-agent PR #1,
gosendeet #172/#173) only appears *after* `initiateBooking` already failed
once with `missingFields: ['senderPhoneNumber']`. In staging testing this
produces a confusing sequence: contact-capture's own "More information is
required before this booking can be created." error flashes first, then the
sender-phone-prompt card appears below it looking like an unrelated
follow-up. If the user then replies in the main chat box instead of the
card's own input (an easy mistake in a chat UI), the conversation can spiral
into the free-text AI re-asking for every booking field from scratch (see
the two related AI gaps below — same retest, same session).

**The fix:** at the point contact-capture is (re-)shown to an already-linked
user — `selectQuote`'s handler, and specifically the retry render right
after a sign-in round trip inside `bookQuote` in `webchat.controller.ts` —
check whether the phone is already known (it will be, once
gosendeet-backend #227 is live and merged: `profile.phoneNumber` from
`verifyLinkToken`, or already sitting in
`BookingDraft.contacts.senderPhoneNumber` from a prior
`patchSenderContacts` run in `webchat-session.service.ts`). If it's still
missing, add a `senderPhone` input directly to the *same* contact-capture
form (not a separate card/round-trip) and submit it together with
receiverName/receiverPhone in one `bookQuote` call. This removes the
failed-attempt-then-prompt sequence entirely for the common case (someone
already signed in by the time contact-capture renders).

For a guest who isn't signed in yet when contact-capture first renders, the
phone status genuinely isn't knowable until after they sign in — so the
existing fallback (sender-phone-prompt, shown only if still missing after
the authenticated retry) stays as the backstop for that one case; it just
stops being the *common* path. Keep the `sender-phone-prompt` card and
`POST /conversations/:id/sender-phone` endpoint either way — nothing about
them was wrong, just the sequencing of when the check happens relative to
showing the form.

**Two more gaps found in the same retest — lower priority, larger scope, not
yet scheduled:**
- `agentService.ts`'s free-text AI path (`handleIncomingMessage`) never sets
  `OperationContext.sessionLinked` — only the structured REST endpoints in
  `webchat.controller.ts` do. So any booking attempt made via plain chat
  text on web always looks "not authenticated" to `initiateBooking`'s
  web-app gate (`executor.ts` ~line 284), even for an account that is
  genuinely signed in right now. Needs `sessionLinked` threaded from the
  webchat session into the async AI job payload (`inbox.worker.ts`'s
  `processAi` → `ai.service.ts` → `agentService.ts`).
- The free-text AI path has no visibility into the already-accumulated
  `BookingDraft` (built up by the structured cards) — combined with
  `SlidingWindowConversationManager`'s 15-message window, a user typing
  free text mid-flow can get asked to re-supply fields the cards already
  captured. Needs either the AI context to read `BookingDraft` as ground
  truth before replying, or the structured-card messages to carry the
  actual field values in readable text so they survive the window.

### Already done this session (do not redo — verify still live, then move on)

**1. Web-channel booking auth no longer uses phone login.**
- `gosendeet-backend`: new `POST /api/v1/auth/sendeet-id-user/login`
  (`AuthController.java`, `UserServiceImpl.renewSessionBySendeetId`), scoped
  via the same `SCOPE_whatsapp:read` application credential as
  `phoneid-user/login`. Registered in `SecurityConfiguration.java`'s
  `requestMatchers` list (was missing at first — caused a 403, since fixed).
  Mints a token via `UserIdentity.ofEmail(user.getEmail())` instead of
  `ofPhone(...)` — reuses the existing JWT/security pipeline unchanged
  (`UserInSession.resolveUserIdentity` already handles the email branch).
- `whatsapp-agent`: `ISendeetApiClient.loginGosendeetUserBySendeetId` +
  adapter implementation (mirrors `loginGosendeetUser`). `executor.ts`'s
  `initiateBooking` gate now branches by `context.channel`: WhatsApp keeps
  phone login unchanged; web calls the new sendeetId path. `OperationContext`
  gained `sessionLinked?: boolean`.
- **"Is logged in" is now session-validity-based for web, not
  permanent-row-based.** The gate requires `user.sendeetId` **and**, for web,
  `context.sessionLinked` (the *current* session token's own `linked` claim,
  threaded from `webchat.controller.ts`'s `bookQuote` via
  `this.sessions.authorize(...)`). A `User` row's `sendeetId` persists forever
  once linked; a session's `linked` claim does not survive logout. For
  WhatsApp, `sendeetId` presence alone remains correct (no separate login
  concept there).
- `gosendeet`: `sessionToken.ts` gained `clearToken()`; `services/auth.ts`'s
  `logout()` calls it in a `finally`. Confirmed `useWebChat.ts`'s bootstrap
  effect already re-reads `localStorage` fresh every time the widget opens
  (`[open]` dependency) — so clearing the token on logout is sufficient on its
  own to make the next chat-open start a genuine fresh guest session, with no
  further frontend plumbing needed.
- All three repos typecheck/compile clean as of this fix. **Not yet verified
  live end-to-end** (restart both servers, link an account, book while
  logged in, log out, confirm chat resets) — do that first if picking this
  specific piece back up, before assuming it's solid in production-like use.

Everything below this line is **not started** (diagnosis only).

---

## Context: what live testing surfaced

Testing the full web-chat quote → book → pay flow end-to-end (same browser,
account `ekefan4@gmail.com` / `sendeetId 3720b722-a375-4a16-9f3f-d9892c697d2f`)
surfaced three distinct, related problems:

1. Reopening the chat mid-flow, or scrolling back through history, loses
   almost everything except the very first quote-request form. Quote
   results, the contact-capture step, and the payment-link card don't survive
   a reload/replay.
2. After actually completing payment (Paystack, confirmed real payment, user
   confirmed they liked the flow in the moment), asking the agent "what's my
   tracking number" returned an answer built from the stale pre-payment
   `BookingDraft` state (`Payment Status: Pending`), not from the real
   completed booking/payment record.
3. Closely related to both: an account-prompt (sign-up/sign-in buttons) that
   appears before authentication should remain visible in history once the
   user actually links, but its buttons should go inert — neither vanish nor
   stay clickable forever.

Root-cause investigation (details below) found the underlying bug for #2
precisely: **the payment-confirmation webhook mechanism already exists, but
it was built phone-first and silently no-ops for web-only accounts.** #1 and
#3 are a structural gap: unlike WhatsApp, which has native interactive
messages and Flows that persist as real message content, the web channel's
"interactive" UI (quote form, quote results, contact capture, payment link,
account prompt) is reconstructed from live component state / the current
`BookingDraft`, not stored as first-class message content — so only the one
piece that happens to be backed by a real persisted flag (`showQuoteForm`)
survives being replayed.

---

## Part A — Payment confirmation webhook: two stacked channel-hardcoding bugs

The mechanism is not missing, it's broken for the web-chat case specifically
— confirmed by reading both ends of the call.

### A1. gosendeet-backend never sends the webhook for web/email-only accounts

`src/main/java/com/gosendeet/service/notification/whatsapp/WhatsappNotificationServiceImpl.java`,
method `sendBookingStatusThroughAgent(PaymentTransaction, Booking, boolean)`,
first lines:

```java
User user = transaction.getUser();
if (user == null || user.getPhoneNumberId() == null) {
    log.warn("Cannot send WhatsApp notification: no phone number for transaction {}", ...);
    return;
}
```

A web/email-signup account has no `phoneNumberId` — only WhatsApp-auth
accounts do. So for every web-chat-originated booking, this silently returns
(a server-side log line only) and **the outbound call to whatsapp-agent never
happens at all.** This is the actual, whole reason the draft stayed
"Pending" forever in testing — not a misconfigured env, exactly as
hypothesized before checking.

**Fix direction:** the guard should be "do we know who this user is"
(`user != null`), not "do they have a phone number." The payload currently
sends `phoneNumber: user.getPhoneNumberId()` as a required field — that'll
need to tolerate null/absent for web accounts (see A3).

### A2. whatsapp-agent hardcodes delivery through the WhatsApp channel

`src/whatsapp/whatsapp.service.ts`, method
`handleBookingPaymentStatusNotification`, last lines:

```ts
await this.sendeet.handleIncomingSystemMessage(
  notification.sendeetId,
  messageContent,
  this.whatsappChannel.type,
);
```

Hardcoded to `this.whatsappChannel.type` regardless of which channel the
user's booking actually came from. Even after fixing A1, a web user's
confirmation message would try to post into a WhatsApp conversation they
don't have, instead of their real web-chat conversation. **This needs to
become channel-aware**: look up which channel(s) this `sendeetId`/user
actually has a conversation on and deliver through those, not a hardcoded
one. (Note: `this.persistence.bookingDraft.complete(user.id, notification)`,
called just above this in the same method, is already channel-agnostic since
it's keyed by `user.id` — only the final notification-delivery step is
broken.)

### A3. whatsapp-agent's webhook schema requires a real phone number

`src/whatsapp/api-channel/bookingPaymentsWebhook.dto.ts`:

```ts
export const bookingPaymentStatusNotificationSchema = z.object({
  phoneNumber: z.string().min(1, 'phoneNumber is required'),
  sendeetId: z.uuid(),
  ...
```

`phoneNumber` is required and non-empty, but it is **never actually used**
inside `handleBookingPaymentStatusNotification` beyond parsing — only
`sendeetId` drives the user lookup (`findUserBySendeetId`). Loosen this to
`.optional()` (or accept the synthetic `web:<uuid>` placeholder) once A1 is
fixed on the Java side to send something for web accounts.

### Why this matters beyond just fixing one bug

The user's own framing: this webhook is also how whatsapp-agent is meant to
maintain **its own transaction ledger for chat-originated bookings** (web
chat + WhatsApp), kept separate from the core backend's own view of all
bookings (which includes bookings made directly on the website, outside any
chat). Fixing A1/A2/A3 isn't just "make tracking answer correctly" — it's
also what makes that separate ledger trustworthy at all for web-originated
bookings, which today it silently never reflects.

### Suggested sequencing note

This part (A) is independently valuable and fixable without touching
anything in Part B/C/D below — it's a pure, well-scoped bug in two existing
files plus one schema. Consider shipping this first/separately, since it's
what's producing visibly wrong answers to customers right now, while
Part B (interactive messages) is the larger structural project.

---

## Part B — Interactive messages must be real, persisted message content

### The gap

WhatsApp has native interactive messages and Flows: once sent, the
structured content (buttons, list, flow state) is part of the message itself
— Meta stores and re-renders it faithfully forever, including on history
replay. Web chat has no equivalent. Today, only one step of any flow is
actually durable: `showQuoteForm`, which is backed by a real persisted flag
on its message. Every subsequent step — quote results, contact capture
("who's receiving this delivery"), the "Pay now" card, the account
sign-up/sign-in prompt — is reconstructed live from in-memory component
state (`QuoteFlow.tsx` in `gosendeet`) plus the current `BookingDraft`, not
from anything serialized per-message. Reload, scrollback, or a reopened
widget only faithfully reconstructs that one first form; everything after it
degrades to plain text or disappears.

### What must become durable, confirmed in this session's discussion

- Quote-form (already durable — reference pattern to match)
- Quote-results (the comparison card with prices)
- **Selected address (pickup + drop-off) and selected package type** — explicitly
  flagged: these must survive a reload too, not just the final quote
  results. Right now a reload mid-flow (after addresses/package chosen, before
  quotes fetched) loses that selection.
- Contact-capture ("who's receiving this delivery" with name/phone fields)
- Payment-link ("Pay now" card)
- Account-prompt (sign-up/sign-in buttons)

### The harder requirement: some interactive messages must change state *after* being sent

This goes beyond WhatsApp parity (WhatsApp messages are immutable once
delivered — this is not). Two concrete cases, both explicit from this
session:

- **Account-prompt → resolved.** Once the guest's chat is actually linked
  to a real account (`linkToAccount` succeeding), the *same* historical
  account-prompt message should remain visible but its buttons should go
  inert — not vanish, not stay clickable forever. Resolution text/payload:
  **neutral** (confirmed) — does not need to show who signed in, just that
  it's resolved.
- **Payment-link → resolved.** Once the payment-confirmation webhook (Part
  A) actually fires and succeeds, the same "Pay now" card should flip to
  reflect the real outcome ("Paid ✓", or similarly) rather than staying as
  an invitation to pay again, or vanishing.

### Proposed shape (discussed, not committed — revisit before building)

Mirror the existing `TextData`/`ImageData` sibling-table pattern already used
for `Message` content in whatsapp-agent's schema: a new `InteractiveData`
table, 1:1 with `Message`, holding:
- `kind` (`quote-form` | `quote-results` | `address-selection` |
  `package-selection` | `contact-capture` | `payment-link` |
  `account-prompt` — exact final list still open, see below)
- `payload` (jsonb — whatever the card needs to redraw itself exactly as
  originally sent)
- `status` (`active` | `resolved`)
- `resolvedPayload` (jsonb, optional — the replacement card content once
  resolved; not just a disabled version of the original)
- A plain-text summary field, always populated, as a durable fallback for
  any renderer that doesn't special-case `kind` — doubles as the staff-side
  view (see Part E) and as the WhatsApp-equivalent text form.

Status transitions are driven by exactly two known events so far:
`linkToAccount` succeeding (resolves the matching account-prompt message for
that conversation) and the payment webhook from Part A succeeding (resolves
the matching payment-link message). Both should reuse the realtime
infrastructure that already exists (`useWebChat.ts`'s
`socket.on("event", () => void resync())` triggers a full history refetch on
any conversation event already) — no new socket plumbing needed, just
something that fires that same event when a status flips.

Frontend consequence: `QuoteFlow.tsx` (and whatever renders message history)
should read kind + payload + status **from persisted message history**,
not reconstruct UI from live component state or the current `BookingDraft`
— this is what actually fixes the reload/scrollback problem, not just an
add-on.

### Open questions, unresolved — settle before implementing

1. New message per step, or one evolving message updated in place? Leaning
   toward new-message-per-step for everything except the two resolution
   cases above (which are genuinely "the same card changes"), to match the
   existing append-only message-history model as closely as possible. Confirm
   before building.
2. Final, exhaustive list of `kind`s — is address-selection one combined
   card (pickup + drop-off together) or two separate interactive messages?
   Does package-selection need its own card, or is it part of the quote-form
   payload?
3. Any other events that should resolve an interactive message beyond the
   two identified (e.g., a quote expiring, a booking being cancelled)?

---

## Part C — "My active booking" retrieval operation (the tracking gap)

Separate from the webhook bug: there is **no operation at all** for "what's
the status of my most recent/active booking." The only existing tool,
`trackBookingByTrackingNumber`, requires a tracking number the customer
doesn't have yet at this stage. Lacking any real tool for "check my own
current booking," the agent falls back to reciting whatever's in the
(possibly stale) `BookingDraft`, which is why it answered from pre-payment
state rather than failing honestly or looking up the truth.

**Needed:** a new operation (or an extension to `trackDelivery`'s handling
when no tracking number is supplied) that looks up the customer's own most
recent/active booking by `userId`/`sendeetId` directly against the real
booking/payment record — not the draft — once Part A's webhook correctly
keeps that record in sync. This is blocked on Part A being fixed first
(otherwise there's still no authoritative "is this actually paid" source to
query), but is itself a separate, net-new operation, not a fix to an
existing one.

---

## Part E — Staff-side (agent-ui) impact

Checked this session: **agent-ui has no message-rendering implementation
yet** — it's still a scaffold (`src/App.tsx` + `src/components/ui.tsx`,
~130 lines total) plus design mockups under `/designs`. There is nothing
existing to break here. This means the plain-text-summary-fallback idea from
Part B (every interactive message always carries a durable, readable one-line
description) should be designed in from the start as agent-ui's primary way
of rendering these messages — build the staff view to read that field
first, rather than retrofitting something later once agent-ui's real chat
UI exists.

---

## Suggested order of attack for whoever picks this up

1. **Part A (A1 + A2 + A3)** — small, well-scoped, three files across two
   repos, fixes a visibly-wrong customer-facing answer today. Do this first
   and independently.
2. **Part B's schema/model** (the `InteractiveData` shape, or whatever
   design survives the open questions above) — the structural piece
   everything else leans on. Settle the open questions in Part B with
   whoever's driving before writing migrations.
3. **Part B's frontend consequence** — move `QuoteFlow.tsx` (and message
   history rendering generally) to read purely from persisted interactive
   messages instead of live component/draft state.
4. **Part C** (the new "my active booking" operation) — natural follow-on
   once Part A guarantees the underlying record is trustworthy.
5. **Part E** — fold the plain-text-summary field into agent-ui's first
   real chat-rendering implementation, whenever that gets built.

## Where to resume reading, if context is gone

The conversation this plan came from is session
`10c426b4-ee81-4e66-b9a4-e6a29bc91c82` (referenced for the human's own
records — not independently retrievable by a fresh session). This file is
intended to be fully self-contained; everything needed to resume is above.
Local dev DB connection strings, for reference:
- whatsapp-agent: `postgresql://sendeet_wa:sendeet_wa@localhost:5435/gosendeetwhagt`
- gosendeet-backend: `postgresql://eben:ebenPassword@localhost:54328/Gosendeet`
