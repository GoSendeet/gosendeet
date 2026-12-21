import { useState } from "react";
import { format } from "date-fns";
import type { DateRange } from "react-day-picker";
import { X } from "lucide-react";
import { Link } from "react-router-dom";

import { DateRangePicker } from "@/components/DateRangePicker.tsx";
import { PaginationComponent } from "@/components/Pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AUDIT_ACTIONS, describeChange } from "@/lib/routing";
import { formatDateTime } from "@/lib/utils";
import {
  AdminDataTable,
  type AdminDataTableColumn,
} from "@/pages/admin/components/AdminDataTable";
import { useRoutingAuditLogs } from "@/queries/admin/useRouting";
import type { RoutingAuditAction, RoutingAuditLog } from "@/services/routing";
import { LoadError } from "./LoadError";

const ALL = "ALL";

const Summary = ({ log }: { log: RoutingAuditLog }) => {
  const lines = log.changes.map(describeChange).filter((line) => line !== null);
  if (log.action === "FORCE_ASSIGN") {
    lines.unshift(
      log.previousCompanyName && log.previousCompanyName !== log.companyName
        ? `Moved from ${log.previousCompanyName}`
        : "Assigned and dispatched",
    );
  }
  if (log.action === "MANUAL_HANDOVER") {
    lines.unshift(
      log.previousCompanyName
        ? `Remaining work handed over from ${log.previousCompanyName}`
        : "Remaining work handed over",
    );
  }
  if (log.action === "TASKS_ASSIGNED" && log.previousCompanyName) {
    lines.unshift(`Moved from ${log.previousCompanyName}`);
  }
  if (log.action === "TASKS_UNASSIGNED" && log.previousCompanyName) {
    lines.unshift(`Removed from ${log.previousCompanyName}`);
  }
  return lines.length ? (
    <ul className="space-y-1 text-sm">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  ) : (
    <span className="text-sm">-</span>
  );
};

const columns: AdminDataTableColumn<RoutingAuditLog>[] = [
  {
    key: "when",
    header: "When",
    render: (log) => <p className="text-sm">{formatDateTime(log.createdAt)}</p>,
  },
  {
    key: "event",
    header: "Event",
    render: (log) => (
      <p className="text-sm font-medium">{AUDIT_ACTIONS[log.action] ?? "Routing change"}</p>
    ),
  },
  {
    key: "actor",
    header: "By",
    render: (log) => (
      <p className="break-words text-sm">{log.actorName ?? "Deleted user"}</p>
    ),
  },
  {
    key: "reference",
    header: "Reference",
    render: (log) => (
      <div className="space-y-1 text-sm">
        {log.companyId && (
          <Link
            to={`/admin-dashboard/company/${log.companyId}`}
            className="block break-words text-brand underline"
          >
            {log.companyName ?? "Deleted company"}
          </Link>
        )}
        {log.bookingId && (
          <Link
            to={`/admin-dashboard/order/${log.bookingId}`}
            className="block break-all text-brand underline"
          >
            {log.trackingNumber ?? "Deleted booking"}
          </Link>
        )}
        {!log.companyId && !log.bookingId && "All franchises"}
      </div>
    ),
  },
  {
    key: "summary",
    header: "What changed",
    className: "1.8fr",
    render: (log) => <Summary log={log} />,
  },
];

/** Pass companyId or bookingId to show the history of just that record. */
export const RoutingHistory = ({
  companyId,
  bookingId,
}: {
  companyId?: string;
  bookingId?: string;
}) => {
  const [action, setAction] = useState<RoutingAuditAction | typeof ALL>(ALL);
  const [range, setRange] = useState<DateRange | undefined>();
  const [page, setPage] = useState(1);

  const { data, isPending, isError, error, refetch } = useRoutingAuditLogs({
    action: action === ALL ? undefined : action,
    companyId,
    bookingId,
    from: range?.from && format(range.from, "yyyy-MM-dd"),
    to: range?.from && format(range.to ?? range.from, "yyyy-MM-dd"),
    page,
    size: 10,
  });
  const hasFilters = action !== ALL || Boolean(range?.from);

  return (
    <section aria-label="Routing history">
      <div className="mb-4 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h3 className="font-inter font-semibold text-brand">Routing history</h3>
          <p className="text-xs text-neutral600">
            Changes made by admins. Date filters use UTC days.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Select
            value={action}
            onValueChange={(value) => {
              setAction(value as RoutingAuditAction | typeof ALL);
              setPage(1);
            }}
          >
            <SelectTrigger
              aria-label="Filter by event"
              className="h-[40px] w-[230px] rounded-lg border-2 bg-white"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All events</SelectItem>
              {Object.entries(AUDIT_ACTIONS).map(([key, label]) => (
                <SelectItem key={key} value={key}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DateRangePicker
            value={range}
            onChange={(next) => {
              setRange(next);
              setPage(1);
            }}
          />
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setAction(ALL);
                setRange(undefined);
                setPage(1);
              }}
              className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-brand/20 bg-brand-light px-3 text-sm font-semibold text-brand"
            >
              <X size={16} />
              Clear filters
            </button>
          )}
        </div>
      </div>

      {isError && !data ? (
        <LoadError error={error} onRetry={refetch} />
      ) : (
        <AdminDataTable
          rows={data?.content ?? []}
          columns={columns}
          getRowKey={(log) => log.id}
          isLoading={isPending}
          scroll={{ maxHeightClassName: "max-h-[480px]", label: "Routing history entries" }}
          emptyMessage={
            hasFilters ? "No changes match these filters." : "No routing changes have been made yet."
          }
        />
      )}
      {data && data.page.totalPages > 1 && (
        <PaginationComponent
          lastPage={data.page.totalPages}
          currentPage={page}
          handlePageChange={setPage}
        />
      )}
    </section>
  );
};
