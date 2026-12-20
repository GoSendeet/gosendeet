import { useState } from "react";
import { toast } from "sonner";

import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { exclusionReason, pickupDistanceLabel } from "@/lib/routing";
import { cn, getErrorMessage } from "@/lib/utils";
import { LoadError } from "@/pages/admin/components/routing/LoadError";
import { SearchBox } from "@/pages/admin/components/routing/SearchBox";
import { StatusBadge } from "@/pages/admin/components/routing/StatusBadge";
import { useAssignableFranchises, useForceAssign } from "@/queries/admin/useRouting";
import type { BookingRouting, FranchiseRouting } from "@/services/routing";

type Props = {
  booking: BookingRouting;
  hasPendingOffer: boolean;
  onClose: () => void;
};

const FranchiseOption = ({
  franchise,
  selected,
  onSelect,
}: {
  franchise: FranchiseRouting;
  selected: boolean;
  onSelect: () => void;
}) => (
  <label
    className={cn(
      "flex cursor-pointer items-start gap-3 rounded-lg border p-3 focus-within:ring-2 focus-within:ring-brand",
      selected ? "border-brand bg-brand-light" : "border-neutral300",
    )}
  >
    <input
      type="radio"
      name="franchise"
      checked={selected}
      onChange={onSelect}
      className="mt-1 accent-emerald-700"
    />
    <span className="min-w-0 flex-1">
      <span className="block break-words text-sm font-medium">{franchise.companyName}</span>
      <span className="block text-xs text-neutral600">
        {franchise.available ? "Available" : "Unavailable"} · {franchise.capacityUsed} of{" "}
        {franchise.routingCapacity} tasks used
        {franchise.distanceKm !== null &&
          ` · ${pickupDistanceLabel(franchise.distanceKm)} (radius ${franchise.serviceRadiusKm ?? "-"} km)`}
      </span>
    </span>
    <StatusBadge
      className={
        franchise.exclusionReason ? "bg-yellow-100 text-yellow-800" : "bg-green-100 text-green-800"
      }
    >
      {franchise.exclusionReason ? exclusionReason(franchise.exclusionReason) : "Eligible"}
    </StatusBadge>
  </label>
);

/** Mount only while open, so every assignment starts from a clean selection. */
const AssignFranchiseDialog = ({ booking, hasPendingOffer, onClose }: Props) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [selected, setSelected] = useState<FranchiseRouting | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const search = useDebouncedValue(searchTerm.trim());

  const franchises = useAssignableFranchises(booking.bookingId, search, true);
  const { mutate, isPending, error, reset } = useForceAssign(booking.bookingId);

  const assign = () =>
    selected &&
    mutate(selected.companyId, {
      onSuccess: (result) => {
        toast.success(
          result.alreadyAssigned
            ? `${result.companyName} already has this booking`
            : `Assigned to ${result.companyName} and dispatched`,
        );
        onClose();
      },
    });

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-inter text-brand">
            {reviewing ? "Confirm assignment" : "Assign a franchise"}
          </DialogTitle>
          <DialogDescription>Booking {booking.trackingNumber}</DialogDescription>
        </DialogHeader>

        {reviewing && selected ? (
          <div className="space-y-3 text-sm">
            <p>
              Assign this booking to <strong>{selected.companyName}</strong> and send its pickup
              and drop-off tasks now?
            </p>
            {selected.exclusionReason && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                This franchise would not get this booking automatically:{" "}
                {exclusionReason(selected.exclusionReason)}. You can still assign it.
              </p>
            )}
            {booking.companyName && booking.companyId !== selected.companyId && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                This replaces {booking.companyName}. Any of its tasks that have not started will be
                withdrawn.
              </p>
            )}
            {hasPendingOffer && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                The offer that is waiting for a reply will be withdrawn.
              </p>
            )}
            {isPending && <p role="status">Assigning and dispatching…</p>}
            {error && (
              <p role="alert" className="text-red-600">
                {getErrorMessage(error)}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <SearchBox label="Search franchises" value={searchTerm} onChange={setSearchTerm} />
            {franchises.isPending ? (
              <div className="flex justify-center p-6">
                <Spinner />
              </div>
            ) : franchises.isError && !franchises.data ? (
              <LoadError error={franchises.error} onRetry={franchises.refetch} />
            ) : franchises.data?.length ? (
              <fieldset className="max-h-72 space-y-2 overflow-y-auto p-1">
                <legend className="sr-only">Franchises</legend>
                {franchises.data.map((franchise) => (
                  <FranchiseOption
                    key={franchise.companyId}
                    franchise={franchise}
                    selected={selected?.companyId === franchise.companyId}
                    onSelect={() => setSelected(franchise)}
                  />
                ))}
              </fieldset>
            ) : (
              <p className="p-6 text-center text-sm text-neutral600">
                {search ? "No franchises match your search." : "There are no published franchises."}
              </p>
            )}
            {selected && (
              <p className="text-sm">
                Selected: <strong>{selected.companyName}</strong>
              </p>
            )}
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => {
              if (!reviewing) return onClose();
              reset();
              setReviewing(false);
            }}
          >
            {reviewing ? "Back" : "Cancel"}
          </Button>
          {reviewing ? (
            <Button type="button" disabled={isPending} loading={isPending} onClick={assign}>
              {error ? "Try again" : "Assign and dispatch"}
            </Button>
          ) : (
            <Button type="button" disabled={!selected} onClick={() => setReviewing(true)}>
              Review
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AssignFranchiseDialog;
