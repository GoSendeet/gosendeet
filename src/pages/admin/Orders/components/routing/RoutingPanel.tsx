import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Send } from "lucide-react";
import { Link } from "react-router-dom";

import { PaginationComponent } from "@/components/Pagination";
import { Button } from "@/components/ui/button";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { FALLBACK_REASONS, isRoutingStopped, routingState } from "@/lib/routing";
import { formatDateTime, formatStatus } from "@/lib/utils";
import {
  AdminDataTable,
  type AdminDataTableColumn,
} from "@/pages/admin/components/AdminDataTable";
import { LoadError } from "@/pages/admin/components/routing/LoadError";
import { SearchBox } from "@/pages/admin/components/routing/SearchBox";
import { StatusBadge } from "@/pages/admin/components/routing/StatusBadge";
import {
  StatusSummaryCards,
  type StatusSummaryCardItem,
} from "@/pages/admin/components/StatusSummaryCards";
import { useRoutingBookings, useRoutingSummary } from "@/queries/admin/useRouting";
import type { BookingFilter, BookingRouting } from "@/services/routing";
import ProcessWaitingDialog from "./ProcessWaitingDialog";

const EMPTY: Record<BookingFilter, string> = {
  NEEDS_MANUAL_ASSIGNMENT: "No bookings need manual assignment.",
  AWAITING_ROUTING: "No paid bookings are waiting to be routed.",
  IN_PROGRESS: "No bookings are being offered to franchises right now.",
  ASSIGNED: "No bookings are assigned to franchises.",
};

const FILTER_KEY = "routingFilter";

const columns: AdminDataTableColumn<BookingRouting>[] = [
  {
    key: "tracking",
    header: "Booking",
    render: (b) => (
      <>
        <Link
          to={`/admin-dashboard/order/${b.bookingId}`}
          className="break-all font-medium text-brand underline"
        >
          {b.trackingNumber}
        </Link>
        <p className="text-xs text-neutral600">{formatDateTime(b.createdAt)}</p>
      </>
    ),
  },
  {
    key: "route",
    header: "Route",
    render: (b) => (
      <p className="text-sm">
        {b.pickupState || b.deliveryState
          ? `${b.pickupState ?? "Unknown"} to ${b.deliveryState ?? "Unknown"}`
          : "Not checked yet"}
      </p>
    ),
  },
  {
    key: "status",
    header: "Routing status",
    className: "1.6fr",
    render: (b) => {
      const state = routingState(b.routingState);
      return (
        <>
          <StatusBadge className={state.className}>{state.label}</StatusBadge>
          {b.routingState === "NEEDS_MANUAL_ASSIGNMENT" && isRoutingStopped(b) ? (
            <p className="mt-1 text-xs text-neutral600">Automatic routing stopped by an admin.</p>
          ) : (
            b.routingState === "NEEDS_MANUAL_ASSIGNMENT" &&
            b.fallbackReason && (
              <p className="mt-1 text-xs text-neutral600">{FALLBACK_REASONS[b.fallbackReason]}</p>
            )
          )}
        </>
      );
    },
  },
  {
    key: "franchise",
    header: "Franchise",
    render: (b) => <p className="break-words text-sm">{b.companyName ?? "Not assigned"}</p>,
  },
  {
    key: "booking",
    header: "Booking status",
    render: (b) => <p className="text-sm">{formatStatus(b.bookingStatus)}</p>,
  },
  {
    key: "attempts",
    header: "Attempts",
    className: "90px",
    render: (b) => <p className="text-sm">{b.attemptCount}</p>,
  },
];

const RoutingPanel = () => {
  const [filter, setFilter] = useState<BookingFilter>(() => {
    const saved = sessionStorage.getItem(FILTER_KEY);
    return saved && saved in EMPTY ? (saved as BookingFilter) : "NEEDS_MANUAL_ASSIGNMENT";
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [processOpen, setProcessOpen] = useState(false);
  const search = useDebouncedValue(searchTerm.trim());

  const summary = useRoutingSummary();
  const { data, isPending, isError, error, refetch } = useRoutingBookings({
    filter,
    search,
    page,
    size: 10,
  });

  // Bookings leave a list as they are assigned, so the page being viewed can stop existing.
  const totalPages = data?.page.totalPages;
  useEffect(() => {
    if (totalPages !== undefined && page > Math.max(totalPages, 1)) setPage(Math.max(totalPages, 1));
  }, [page, totalPages]);

  if (summary.isError && !summary.data) {
    return <LoadError error={summary.error} onRetry={summary.refetch} />;
  }

  const counts = summary.data;
  const cards: StatusSummaryCardItem<BookingFilter>[] = [
    {
      key: "NEEDS_MANUAL_ASSIGNMENT",
      title: "Need manual assignment",
      count: counts?.needsManualAssignment ?? 0,
      icon: <AlertTriangle size={20} className="text-red-700" />,
    },
    {
      key: "AWAITING_ROUTING",
      title: "Awaiting routing",
      count: counts?.awaitingRouting ?? 0,
      icon: <Clock size={20} className="text-amber-700" />,
    },
    {
      key: "IN_PROGRESS",
      title: "In automatic routing",
      count: counts?.inProgress ?? 0,
      icon: <Send size={20} className="text-blue-700" />,
    },
    {
      key: "ASSIGNED",
      title: "Assigned to franchises",
      count: counts?.assigned ?? 0,
      icon: <CheckCircle2 size={20} className="text-green-700" />,
    },
  ];
  const paused = counts?.globalEnabled === false;

  return (
    <section aria-label="Franchise routing">
      <StatusSummaryCards
        items={cards}
        activeKey={filter}
        onChange={(next) => {
          sessionStorage.setItem(FILTER_KEY, next);
          setFilter(next);
          setPage(1);
        }}
        className="mb-6"
      />

      {paused && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
          Automatic routing is paused, so waiting bookings must be assigned manually. You can turn
          it on in Settings, under Routing Settings.
        </p>
      )}
      {Boolean(counts?.assignedNotDispatched) && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm">
          {counts?.assignedNotDispatched} assigned{" "}
          {counts?.assignedNotDispatched === 1 ? "booking has" : "bookings have"} not been
          dispatched. Open the booking from "Assigned to franchises" to dispatch it.
        </p>
      )}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <SearchBox
          label="Search tracking no."
          value={searchTerm}
          onChange={(value) => {
            setSearchTerm(value);
            setPage(1);
          }}
        />
        <Button
          type="button"
          size="sm"
          disabled={!counts || paused || counts.awaitingRouting === 0}
          onClick={() => setProcessOpen(true)}
        >
          Process waiting bookings
        </Button>
      </div>

      {isError && !data ? (
        <LoadError error={error} onRetry={refetch} />
      ) : (
        <AdminDataTable
          rows={data?.content ?? []}
          columns={columns}
          getRowKey={(b) => b.bookingId}
          isLoading={isPending}
          emptyMessage={search ? "No bookings match this tracking number." : EMPTY[filter]}
        />
      )}
      {data && data.page.totalPages > 1 && (
        <PaginationComponent
          lastPage={data.page.totalPages}
          currentPage={page}
          handlePageChange={setPage}
        />
      )}

      <ProcessWaitingDialog open={processOpen} onOpenChange={setProcessOpen} />
    </section>
  );
};

export default RoutingPanel;
