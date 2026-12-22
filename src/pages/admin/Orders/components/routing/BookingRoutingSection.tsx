import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import {
  isRoutingStopped,
  manualAssignmentMessage,
  offerStatus,
  routingState,
} from "@/lib/routing";
import { formatDateTime, getErrorMessage } from "@/lib/utils";
import { LoadError } from "@/pages/admin/components/routing/LoadError";
import { StatusBadge } from "@/pages/admin/components/routing/StatusBadge";
import {
  useAutoRoute,
  useBookingRouting,
  useDispatchFranchiseTasks,
} from "@/queries/admin/useRouting";
import type { BookingRoutingDetail, RoutingOffer } from "@/services/routing";
import AssignFranchiseDialog from "./AssignFranchiseDialog";
import StopRoutingDialog from "./StopRoutingDialog";

const CLOSED = ["COMPLETED", "CANCELLED"];

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <dt className="mb-1 text-xs uppercase text-neutral600">{label}</dt>
    <dd className="break-words text-sm font-medium text-brand">{children}</dd>
  </div>
);

const OfferRow = ({ offer }: { offer: RoutingOffer }) => {
  const status = offerStatus(offer.status);
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 border-t border-neutral200 py-3 text-sm">
      <div className="min-w-0">
        <p className="break-words font-medium">{offer.companyName}</p>
        <p className="text-xs text-neutral600">
          Offered {formatDateTime(offer.offeredAt)}
          {offer.respondedAt && `, closed ${formatDateTime(offer.respondedAt)}`}
        </p>
        {offer.declineReason && (
          <p className="mt-1 break-words text-xs text-neutral600">
            Reason given: {offer.declineReason}
          </p>
        )}
      </div>
      <StatusBadge className={status.className}>{status.label}</StatusBadge>
    </li>
  );
};

const Details = ({ detail }: { detail: BookingRoutingDetail }) => {
  const [assignOpen, setAssignOpen] = useState(false);
  const [stopOpen, setStopOpen] = useState(false);
  const { routing, offers, globalEnabled, maxAttempts, canAutoRoute, assignmentBlocker, canStopRouting, stop } =
    detail;
  const autoRoute = useAutoRoute(routing.bookingId);
  const dispatch = useDispatchFranchiseTasks(routing.bookingId);

  const state = routingState(routing.routingState);
  const pendingOffer = offers.find((offer) => offer.status === "PENDING");
  const needsDispatch = routing.routingState === "ASSIGNED_NOT_DISPATCHED";
  const closed = CLOSED.includes(routing.routingState);
  const stopped = isRoutingStopped(routing);
  const busy = autoRoute.isPending || dispatch.isPending;

  return (
    <div className="space-y-5">
      <div>
        <StatusBadge className={state.className}>{state.label}</StatusBadge>
        {stopped && !closed ? (
          <div role="status" className="mt-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm">
            <p className="font-medium text-red-800">Automatic routing stopped</p>
            <p className="mt-1 text-neutral600">
              {stop
                ? `Stopped by ${stop.stoppedBy ?? "an admin"} on ${formatDateTime(stop.stoppedAt)}.`
                : "Stopped by an admin."}{" "}
              {routing.routingState === "NEEDS_MANUAL_ASSIGNMENT"
                ? "Assign a franchise manually."
                : state.description}
            </p>
            {stop?.reason && (
              <p className="mt-1 whitespace-pre-line break-words text-neutral600">
                Reason: {stop.reason}
              </p>
            )}
          </div>
        ) : (
          <p className="mt-2 text-sm text-neutral600">
            {routing.routingState === "NEEDS_MANUAL_ASSIGNMENT" && routing.fallbackReason
              ? manualAssignmentMessage(routing.fallbackReason, state.description)
              : state.description}
          </p>
        )}
        {!globalEnabled && routing.routingState === "AWAITING_ROUTING" && (
          <p className="mt-1 text-sm text-neutral600">
            Automatic routing is paused, so this booking needs to be assigned manually.
          </p>
        )}
      </div>

      <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Fact label="Assigned franchise">
          {routing.companyId ? (
            <Link to={`/admin-dashboard/company/${routing.companyId}`} className="underline">
              {routing.companyName}
            </Link>
          ) : (
            "None"
          )}
        </Fact>
        <Fact label="Attempts">
          {routing.attemptCount} of {maxAttempts}
        </Fact>
        <Fact label="Current offer">{pendingOffer ? pendingOffer.companyName : "None"}</Fact>
        <Fact label="Offer expires">
          {pendingOffer ? formatDateTime(pendingOffer.expiresAt) : "-"}
        </Fact>
      </dl>

      {!closed && (
        <div>
          <div className="flex flex-wrap gap-3">
            {needsDispatch && (
              <Button
                type="button"
                size="sm"
                disabled={busy || Boolean(assignmentBlocker)}
                loading={dispatch.isPending}
                onClick={() =>
                  dispatch.mutate(undefined, {
                    onSuccess: () => toast.success(`Tasks sent to ${routing.companyName}`),
                    onError: (error) => toast.error(getErrorMessage(error)),
                  })
                }
              >
                Dispatch tasks
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant={needsDispatch ? "outline" : "default"}
              disabled={busy || Boolean(assignmentBlocker)}
              onClick={() => setAssignOpen(true)}
            >
              {routing.companyId ? "Change franchise" : "Assign franchise"}
            </Button>
            {canAutoRoute && !stopped && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                loading={autoRoute.isPending}
                onClick={() =>
                  autoRoute.mutate(undefined, {
                    onSuccess: ({ message }) => toast(message),
                    onError: (error) => toast.error(getErrorMessage(error)),
                  })
                }
              >
                {routing.routingState === "NEEDS_MANUAL_ASSIGNMENT"
                  ? "Try automatic routing again"
                  : "Start automatic routing"}
              </Button>
            )}
            {canStopRouting && !stopped && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => setStopOpen(true)}
              >
                Stop automatic routing
              </Button>
            )}
          </div>
          {assignmentBlocker && (
            <p className="mt-2 text-sm text-neutral600">
              A franchise can't be assigned: {assignmentBlocker}.
            </p>
          )}
        </div>
      )}

      <div>
        <h4 className="mb-2 text-sm font-semibold text-brand">Offers</h4>
        {offers.length ? (
          <ul>
            {offers.map((offer) => (
              <OfferRow key={`${offer.companyId}-${offer.offeredAt}`} offer={offer} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral600">This booking has not been offered to any franchise.</p>
        )}
      </div>

      {stopOpen && (
        <StopRoutingDialog
          bookingId={routing.bookingId}
          trackingNumber={routing.trackingNumber}
          pendingOfferCompany={pendingOffer?.companyName ?? null}
          onClose={() => setStopOpen(false)}
        />
      )}

      {assignOpen && (
        <AssignFranchiseDialog
          booking={routing}
          hasPendingOffer={Boolean(pendingOffer)}
          onClose={() => setAssignOpen(false)}
        />
      )}
    </div>
  );
};

const BookingRoutingSection = ({ bookingId }: { bookingId: string }) => {
  const { data, isPending, error, refetch } = useBookingRouting(bookingId);

  return (
    <section aria-labelledby="booking-routing-title" className="mt-12">
      <h3
        id="booking-routing-title"
        className="w-full bg-brand-light px-3 py-4 font-inter font-semibold text-brand xl:px-4"
      >
        Franchise routing
      </h3>
      <div className="bg-white px-3 py-4 xl:px-4">
        {isPending ? (
          <div className="flex justify-center p-6">
            <Spinner />
          </div>
        ) : data ? (
          <Details detail={data} />
        ) : (
          <LoadError error={error} onRetry={refetch} />
        )}
      </div>
    </section>
  );
};

export default BookingRoutingSection;
