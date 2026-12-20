import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { branchLocation } from "@/lib/routing";
import { getErrorMessage } from "@/lib/utils";
import { StatusBadge } from "@/pages/admin/components/routing/StatusBadge";
import { useLocateFranchiseBranch } from "@/queries/admin/useRouting";
import type { FranchiseRouting } from "@/services/routing";

/** Where the franchise works from, and whether that lets it receive automatic bookings. */
const ServiceAreaCard = ({ company }: { company: FranchiseRouting }) => {
  const locate = useLocateFranchiseBranch(company.companyId);
  const location = branchLocation(company.branchLocation);
  const located = company.branchLocation === "LOCATED";
  const canCheck = company.branchLocation === "PENDING" || company.branchLocation === "NOT_FOUND";

  const checkNow = () =>
    locate.mutate(undefined, {
      onSuccess: (result) => (result.success ? toast.success(result.message) : toast.error(result.message)),
      onError: (error) => toast.error(getErrorMessage(error)),
    });

  return (
    <section aria-labelledby="service-area-title" className="rounded-2xl bg-white p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h3 id="service-area-title" className="font-inter font-semibold text-brand">
          Service area
        </h3>
        <StatusBadge className={location.className}>Branch: {location.label}</StatusBadge>
      </div>
      <p className="mt-1 text-sm text-neutral600">
        This franchise is only offered bookings whose pickup is within its service radius of its
        branch address. The address is set in the Cover Sheet tab.
      </p>

      <dl className="mt-5 grid gap-5 sm:grid-cols-3">
        <div>
          <dt className="text-xs uppercase text-neutral600">Branch address</dt>
          <dd className="mt-1 break-words font-medium text-brand">
            {company.branchAddress?.trim() ? company.branchAddress : "Not set"}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase text-neutral600">Location on the map</dt>
          <dd className="mt-1 font-medium text-brand">{located ? "Found" : "Not available"}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase text-neutral600">Service radius</dt>
          <dd className="mt-1 font-medium text-brand">
            {company.serviceRadiusKm === null ? "Not set" : `${company.serviceRadiusKm} km`}
          </dd>
        </div>
      </dl>

      <div
        role={located ? undefined : "alert"}
        className={
          located
            ? "mt-5 text-sm text-neutral600"
            : "mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm"
        }
      >
        <p>
          {located
            ? "Its location allows automatic bookings."
            : "This franchise cannot receive automatic bookings until its branch is located."}{" "}
          {location.message}
        </p>
        {canCheck && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="mt-3"
            onClick={checkNow}
            disabled={locate.isPending}
            loading={locate.isPending}
          >
            Check address now
          </Button>
        )}
      </div>

      {company.ignoredRouteConfigs > 0 && (
        <p className="mt-4 rounded-lg border border-neutral300 p-3 text-sm text-neutral700">
          This franchise still has {company.ignoredRouteConfigs} route
          {company.ignoredRouteConfigs === 1 ? "" : "s"} from before franchises had a service radius.
          They are not deleted, but routing and customer quotes ignore them.
        </p>
      )}
    </section>
  );
};

export default ServiceAreaCard;
