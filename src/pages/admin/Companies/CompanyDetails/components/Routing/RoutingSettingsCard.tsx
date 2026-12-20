import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import ConfirmDialog from "@/components/modals/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  franchiseSettingsSchema,
  MAX_SERVICE_RADIUS_KM,
  pickDirty,
  type FranchiseSettingsForm,
} from "@/lib/routing";
import { getErrorMessage } from "@/lib/utils";
import { useUpdateCompanyRouting } from "@/queries/admin/useRouting";
import type { FranchiseRouting } from "@/services/routing";

const fieldErrorFrom = (error: unknown, field: string): string | undefined => {
  if (typeof error !== "object" || error === null) return undefined;
  const value = (error as Record<string, unknown>)[field];
  return typeof value === "string" && value.trim() ? value : undefined;
};

const SETTINGS_FIELDS = ["routingCapacity", "serviceRadiusKm", "maxPackageWeightKg"] as const;

/** Every franchise has a radius; 30 km only fills the field if the backend ever sends none. */
const toForm = (company: FranchiseRouting): FranchiseSettingsForm => ({
  routingCapacity: company.routingCapacity,
  serviceRadiusKm: company.serviceRadiusKm ?? 30,
  maxPackageWeightKg: company.maxPackageWeightKg,
});

const RoutingSettingsCard = ({ company }: { company: FranchiseRouting }) => {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const toggle = useUpdateCompanyRouting(company.companyId);
  const limits = useUpdateCompanyRouting(company.companyId);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    watch,
    formState: { errors, dirtyFields, isDirty },
  } = useForm<FranchiseSettingsForm>({
    resolver: zodResolver(franchiseSettingsSchema(company.maxPackageWeightKg !== null)),
    defaultValues: toForm(company),
  });

  const { routingCapacity, serviceRadiusKm, maxPackageWeightKg } = toForm(company);
  useEffect(() => {
    reset({ routingCapacity, serviceRadiusKm, maxPackageWeightKg }, { keepDirtyValues: true });
  }, [routingCapacity, serviceRadiusKm, maxPackageWeightKg, reset]);

  const saveEnabled = (autoRoutingEnabled: boolean) =>
    toggle.mutate(
      { autoRoutingEnabled },
      {
        onSuccess: () => {
          setConfirmOpen(false);
          toast.success(
            autoRoutingEnabled
              ? `Auto-routing is on for ${company.companyName}`
              : `Auto-routing is off for ${company.companyName}`,
          );
        },
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );

  const saveLimits = (values: FranchiseSettingsForm) =>
    limits.mutate(pickDirty(values, dirtyFields), {
      onSuccess: (saved) => {
        reset({
          routingCapacity: saved.routingCapacity,
          serviceRadiusKm: saved.serviceRadiusKm ?? 30,
          maxPackageWeightKg: saved.maxPackageWeightKg,
        });
        toast.success("Routing limits saved");
      },
      onError: (error) => {
        // The backend names each field it rejected, e.g. { routingCapacity: "..." }.
        const fieldErrors = SETTINGS_FIELDS.flatMap((field) => {
          const message = fieldErrorFrom(error, field);
          if (message) setError(field, { message });
          return message ? [message] : [];
        });
        toast.error(fieldErrors[0] ?? getErrorMessage(error));
      },
    });

  return (
    <section aria-labelledby="routing-settings-title" className="rounded-2xl bg-white p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 id="routing-settings-title" className="font-inter font-semibold text-brand">
            Auto-routing for this franchise
          </h3>
          <p className="mt-1 text-sm text-neutral600">
            Turning this off stops automatic offers only. You can still assign bookings to this
            franchise manually.
          </p>
        </div>
        <Switch
          aria-label="Auto-routing for this franchise"
          checked={company.autoRoutingEnabled}
          disabled={toggle.isPending}
          aria-busy={toggle.isPending}
          onCheckedChange={(next) => {
            toggle.reset();
            if (next) saveEnabled(true);
            else setConfirmOpen(true);
          }}
        />
      </div>

      <form onSubmit={handleSubmit(saveLimits)} noValidate className="mt-6 space-y-5">
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="routingCapacity" className="text-sm font-medium text-neutral800">
              Capacity (active tasks)
            </label>
            <p id="routingCapacity-hint" className="text-xs text-neutral600">
              Counted in tasks, not bookings. Each booking uses two: pickup and drop-off, so a
              capacity of 10 is about 5 bookings at once. Automatic offers stop when it is reached.
              Set 0 for no automatic offers.
            </p>
            <Input
              id="routingCapacity"
              type="number"
              inputMode="numeric"
              min={0}
              className="mt-auto"
              aria-invalid={Boolean(errors.routingCapacity)}
              aria-describedby="routingCapacity-hint routingCapacity-error"
              {...register("routingCapacity", { valueAsNumber: true })}
            />
            <p id="routingCapacity-error" role="alert" className="text-xs text-red-600">
              {errors.routingCapacity?.message}
            </p>
            {watch("routingCapacity") === 0 && (
              <p className="text-xs text-amber-700">
                With a capacity of 0, this franchise gets no automatic offers.
              </p>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="serviceRadiusKm" className="text-sm font-medium text-neutral800">
              Service Radius (km)
            </label>
            <p id="serviceRadiusKm-hint" className="text-xs text-neutral600">
              Measured in a straight line (not by road) from this franchise's branch address to
              the customer's pickup. Bookings with a pickup further away are not offered to this franchise.
              Whole km, 1 to {MAX_SERVICE_RADIUS_KM}.
            </p>
            <Input
              id="serviceRadiusKm"
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_SERVICE_RADIUS_KM}
              step={1}
              className="mt-auto"
              aria-invalid={Boolean(errors.serviceRadiusKm)}
              aria-describedby="serviceRadiusKm-hint serviceRadiusKm-error"
              {...register("serviceRadiusKm", { valueAsNumber: true })}
            />
            <p id="serviceRadiusKm-error" role="alert" className="text-xs text-red-600">
              {errors.serviceRadiusKm?.message}
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="maxPackageWeightKg" className="text-sm font-medium text-neutral800">
              Maximum package weight (kg)
            </label>
            <p id="maxPackageWeightKg-hint" className="text-xs text-neutral600">
              Heavier packages are not offered to this franchise automatically.
              {company.maxPackageWeightKg === null && " No limit is set."}
            </p>
            <Input
              id="maxPackageWeightKg"
              type="number"
              inputMode="decimal"
              step="0.01"
              className="mt-auto"
              aria-invalid={Boolean(errors.maxPackageWeightKg)}
              aria-describedby="maxPackageWeightKg-hint maxPackageWeightKg-error"
              {...register("maxPackageWeightKg", {
                setValueAs: (value) => (value === "" || value === null ? null : Number(value)),
              })}
            />
            <p id="maxPackageWeightKg-error" role="alert" className="text-xs text-red-600">
              {errors.maxPackageWeightKg?.message}
            </p>
          </div>
        </div>
        <Button
          type="submit"
          size="sm"
          disabled={!isDirty || limits.isPending}
          loading={limits.isPending}
        >
          Save limits
        </Button>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Turn off auto-routing for ${company.companyName}?`}
        confirmLabel="Turn off"
        destructive
        isPending={toggle.isPending}
        error={toggle.error ? getErrorMessage(toggle.error) : undefined}
        onConfirm={() => saveEnabled(false)}
      >
        <p>This franchise will stop receiving new automatic offers.</p>
        <p>It can still accept an offer it already has, and you can still assign bookings manually.</p>
      </ConfirmDialog>
    </section>
  );
};

export default RoutingSettingsCard;
