import { useState } from "react";
import { Link } from "react-router-dom";

import { PaginationComponent } from "@/components/Pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { automaticOfferStatus, branchLocation } from "@/lib/routing";
import { formatStatus } from "@/lib/utils";
import {
  AdminDataTable,
  type AdminDataTableColumn,
} from "@/pages/admin/components/AdminDataTable";
import { LoadError } from "@/pages/admin/components/routing/LoadError";
import { SearchBox } from "@/pages/admin/components/routing/SearchBox";
import { StatusBadge } from "@/pages/admin/components/routing/StatusBadge";
import { useFranchises, useRoutingSummary } from "@/queries/admin/useRouting";
import type { CompanyStatus, FranchiseFilter, FranchiseRouting } from "@/services/routing";

const ANY = "ANY";

const FILTERS: Record<FranchiseFilter, string> = {
  ALL: "All routing statuses",
  ENABLED: "Auto-routing enabled",
  DISABLED: "Auto-routing disabled",
  UNAVAILABLE: "Unavailable",
  AT_CAPACITY: "Capacity reached",
};

const STATUSES: Record<CompanyStatus | typeof ANY, string> = {
  ANY: "All company statuses",
  PUBLISHED: "Published",
  DRAFT: "Draft",
  ARCHIVED: "Archived",
};

const FranchiseRoutingList = () => {
  const [filter, setFilter] = useState<FranchiseFilter>("ALL");
  const [companyStatus, setCompanyStatus] = useState<CompanyStatus | typeof ANY>(ANY);
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const search = useDebouncedValue(searchTerm.trim());

  const { data: summary } = useRoutingSummary();
  const { data, isPending, isError, error, refetch } = useFranchises({
    filter,
    companyStatus: companyStatus === ANY ? undefined : companyStatus,
    search,
    page,
    size: 10,
  });
  const hasFilters = filter !== "ALL" || companyStatus !== ANY || Boolean(search);

  const columns: AdminDataTableColumn<FranchiseRouting>[] = [
    {
      key: "name",
      header: "Franchise",
      className: "1.4fr",
      render: (f) => (
        <>
          <Link
            to={`/admin-dashboard/company/${f.companyId}`}
            onClick={() => sessionStorage.setItem("companyTab", "routing")}
            className="break-words font-medium text-brand underline"
          >
            {f.companyName}
          </Link>
          <p className="text-xs text-neutral600">{formatStatus(f.companyStatus)}</p>
        </>
      ),
    },
    {
      key: "available",
      header: "Availability",
      render: (f) => (
        <p className="text-sm">{f.available ? "Available" : "Unavailable"}</p>
      ),
    },
    {
      key: "auto",
      header: "Auto-routing",
      render: (f) => (
        <p className="text-sm">{f.autoRoutingEnabled ? "Enabled" : "Disabled"}</p>
      ),
    },
    {
      key: "tasks",
      header: "Capacity used",
      render: (f) => (
        <p className="text-sm">
          {f.capacityUsed} of {f.routingCapacity} tasks
        </p>
      ),
    },
    {
      key: "weight",
      header: "Max weight",
      render: (f) => (
        <p className="text-sm">
          {f.maxPackageWeightKg === null ? "Not set" : `${f.maxPackageWeightKg} kg`}
        </p>
      ),
    },
    {
      key: "area",
      header: "Service area",
      render: (f) => {
        const location = branchLocation(f.branchLocation);
        return (
          <>
            <p className="text-sm">{f.serviceRadiusKm === null ? "No radius" : `${f.serviceRadiusKm} km`}</p>
            <p className="text-xs text-neutral600">Branch: {location.label.toLowerCase()}</p>
          </>
        );
      },
    },
    {
      key: "eligibility",
      header: "Automatic offers",
      className: "1.4fr",
      render: (f) => {
        const status = automaticOfferStatus(f, summary?.globalEnabled ?? true);
        return <StatusBadge className={status.className}>{status.label}</StatusBadge>;
      },
    },
  ];

  return (
    <section aria-label="Franchise routing">
      {summary && !summary.globalEnabled && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
          Automatic routing is paused for all franchises. You can turn it on in Settings, under
          Routing Settings.
        </p>
      )}

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <SearchBox
          label="Search franchises"
          value={searchTerm}
          onChange={(value) => {
            setSearchTerm(value);
            setPage(1);
          }}
        />
        <Select
          value={filter}
          onValueChange={(value) => {
            setFilter(value as FranchiseFilter);
            setPage(1);
          }}
        >
          <SelectTrigger
            aria-label="Filter by routing status"
            className="h-[40px] w-[220px] rounded-lg border-2 bg-white"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(FILTERS).map(([key, label]) => (
              <SelectItem key={key} value={key}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={companyStatus}
          onValueChange={(value) => {
            setCompanyStatus(value as CompanyStatus | typeof ANY);
            setPage(1);
          }}
        >
          <SelectTrigger
            aria-label="Filter by company status"
            className="h-[40px] w-[220px] rounded-lg border-2 bg-white"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(STATUSES).map(([key, label]) => (
              <SelectItem key={key} value={key}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isError && !data ? (
        <LoadError error={error} onRetry={refetch} />
      ) : (
        <AdminDataTable
          rows={data?.content ?? []}
          columns={columns}
          getRowKey={(f) => f.companyId}
          isLoading={isPending}
          emptyMessage={
            hasFilters
              ? "No franchises match these filters."
              : "No companies are marked as franchises yet. Open a company's Routing tab to mark one."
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

export default FranchiseRoutingList;
