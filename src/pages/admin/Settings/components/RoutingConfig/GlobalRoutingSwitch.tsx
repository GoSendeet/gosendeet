import { useState } from "react";
import { toast } from "sonner";

import ConfirmDialog from "@/components/modals/ConfirmDialog";
import { Switch } from "@/components/ui/switch";
import { cn, getErrorMessage } from "@/lib/utils";
import { StatusBadge } from "@/pages/admin/components/routing/StatusBadge";
import { useUpdateRoutingConfig } from "@/queries/admin/useGetAdminSettings";

const GlobalRoutingSwitch = ({ enabled }: { enabled: boolean }) => {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { mutate, isPending, error, reset } = useUpdateRoutingConfig();

  const save = (globalEnabled: boolean) =>
    mutate(
      { globalEnabled },
      {
        onSuccess: () => {
          setConfirmOpen(false);
          toast.success(
            globalEnabled ? "Automatic routing is on" : "Automatic routing is paused",
          );
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );

  const handleChange = (next: boolean) => {
    if (isPending) return;
    reset();
    if (next) save(true);
    else setConfirmOpen(true);
  };

  return (
    <section
      aria-labelledby="global-routing-title"
      className={cn(
        "rounded-2xl border p-5",
        enabled ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50",
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h3 id="global-routing-title" className="font-inter font-semibold text-brand">
              Automatic routing
            </h3>
            <StatusBadge
              className={enabled ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}
            >
              {enabled ? "Active" : "Paused"}
            </StatusBadge>
          </div>
          <p className="mt-2 text-sm text-neutral600">
            {enabled
              ? "Paid bookings are offered to eligible franchises automatically."
              : "New bookings stay unassigned until an admin assigns them."}
          </p>
          {!enabled && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-neutral600">
              <li>Franchises can still accept offers they already have.</li>
              <li>If an offer is declined or expires, the booking needs manual assignment.</li>
            </ul>
          )}
        </div>
        <Switch
          checked={enabled}
          onCheckedChange={handleChange}
          disabled={isPending}
          aria-label="Automatic routing"
          aria-busy={isPending}
        />
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Pause automatic routing?"
        confirmLabel="Pause routing"
        destructive
        isPending={isPending}
        error={error ? getErrorMessage(error) : undefined}
        onConfirm={() => save(false)}
      >
        <p>This affects every franchise.</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>New bookings will wait for an admin to assign them.</li>
          <li>Franchises can still accept offers they already have.</li>
          <li>Offers that are declined or expire will need manual assignment.</li>
        </ul>
      </ConfirmDialog>
    </section>
  );
};

export default GlobalRoutingSwitch;
