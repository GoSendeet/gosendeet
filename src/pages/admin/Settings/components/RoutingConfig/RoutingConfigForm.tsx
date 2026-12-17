import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { MapPin } from "lucide-react";
import { Controller, useForm, type Control } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  pickDirty,
  routingConfigSchema,
  type RoutingConfigForm as FormValues,
} from "@/lib/routing";
import { getErrorMessage } from "@/lib/utils";
import { useUpdateRoutingConfig } from "@/queries/admin/useGetAdminSettings";
import type { RoutingConfigData } from "@/services/adminSettings";

const DEFAULT_PROXIMITY_WEIGHT = 0.2;

const toForm = (config: RoutingConfigData): FormValues => ({
  offerTimeoutSeconds: config.offerTimeoutSeconds,
  maxAttempts: config.maxAttempts,
  heartbeatTimeoutMinutes: config.heartbeatTimeoutMinutes,
  proximityReferenceKm: config.proximityReferenceKm,
  weightOnTimeRate: Number(config.weightOnTimeRate),
  weightAcceptanceRate: Number(config.weightAcceptanceRate),
  weightLoadPenalty: Number(config.weightLoadPenalty),
  weightProximity: Number(config.weightProximity),
});

type FieldProps = {
  control: Control<FormValues>;
  name: keyof FormValues;
  label: string;
  hint: string;
  min?: number;
};

const NumberField = ({ control, name, label, hint }: FieldProps) => (
  <Controller
    control={control}
    name={name}
    render={({ field, fieldState }) => (
      <div className="flex flex-col gap-1.5">
        <label htmlFor={name} className="text-sm font-medium text-neutral800">
          {label}
        </label>
        <p id={`${name}-hint`} className="text-xs text-neutral600">
          {hint}
        </p>
        <Input
          id={name}
          ref={field.ref}
          type="number"
          inputMode="numeric"
          value={Number.isNaN(field.value) ? "" : field.value}
          onChange={(event) => field.onChange(event.target.valueAsNumber)}
          onBlur={field.onBlur}
          aria-invalid={Boolean(fieldState.error)}
          aria-describedby={`${name}-hint ${name}-error`}
          className="mt-auto bg-white"
        />
        <p id={`${name}-error`} role="alert" className="text-xs text-red-600">
          {fieldState.error?.message}
        </p>
      </div>
    )}
  />
);

const WeightField = ({ control, name, label, hint, min = 0 }: FieldProps) => (
  <Controller
    control={control}
    name={name}
    render={({ field, fieldState }) => (
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <label htmlFor={name} className="text-sm font-medium text-neutral800">
              {label}
            </label>
            <p id={`${name}-hint`} className="text-xs text-neutral600">
              {hint}
            </p>
          </div>
          <span className="text-sm font-semibold text-brand">{field.value.toFixed(2)}</span>
        </div>
        <input
          id={name}
          ref={field.ref}
          type="range"
          min={min}
          max={1}
          step={0.01}
          value={field.value}
          onChange={(event) => field.onChange(event.target.valueAsNumber)}
          onBlur={field.onBlur}
          aria-describedby={`${name}-hint`}
          className="w-full accent-emerald-600"
        />
        {fieldState.error && (
          <p role="alert" className="text-xs text-red-600">
            {fieldState.error.message}
          </p>
        )}
      </div>
    )}
  />
);

const RoutingConfigForm = ({ config }: { config: RoutingConfigData }) => {
  const { mutate, isPending } = useUpdateRoutingConfig();
  const { control, handleSubmit, reset, resetField, setValue, watch, formState } = useForm<FormValues>({
    resolver: zodResolver(routingConfigSchema),
    defaultValues: toForm(config),
  });
  const { dirtyFields, isDirty } = formState;
  const proximityOn = watch("weightProximity") > 0;

  useEffect(() => {
    reset(toForm(config), { keepDirtyValues: true });
  }, [config, reset]);

  const onSubmit = (values: FormValues) =>
    mutate(pickDirty(values, dirtyFields), {
      onSuccess: (saved) => {
        reset(toForm(saved));
        toast.success("Routing settings saved");
      },
      onError: (error) => toast.error(getErrorMessage(error)),
    });

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="space-y-8 rounded-2xl bg-white p-5"
    >
      <fieldset className="space-y-4">
        <legend className="font-inter font-semibold text-brand">Offers</legend>
        <div className="grid gap-5 md:grid-cols-3">
          <NumberField
            control={control}
            name="offerTimeoutSeconds"
            label="Offer window (seconds)"
            hint="How long a franchise has to reply before the next one is tried."
          />
          <NumberField
            control={control}
            name="maxAttempts"
            label="Maximum attempts"
            hint="How many franchises are tried before a booking needs manual assignment."
          />
          <NumberField
            control={control}
            name="heartbeatTimeoutMinutes"
            label="Online window (minutes)"
            hint="A franchise not seen within this time gets no offers."
          />
        </div>
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="font-inter font-semibold text-brand">How franchises are ranked</legend>
        <p className="text-xs text-neutral600">
          A higher weight gives a factor more influence. Weights do not need to add up to 1.
        </p>
        <WeightField
          control={control}
          name="weightOnTimeRate"
          label="On-time delivery"
          hint="Favours franchises that deliver on time."
        />
        <WeightField
          control={control}
          name="weightAcceptanceRate"
          label="Acceptance rate"
          hint="Favours franchises that usually accept offers."
        />
        <WeightField
          control={control}
          name="weightLoadPenalty"
          label="Current workload"
          hint="Favours franchises with fewer active tasks."
        />

        <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <MapPin size={18} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden />
              <div>
                <p className="text-sm font-semibold text-neutral800">
                  Prefer the nearest franchise
                </p>
                <p className="text-xs text-neutral600">
                  Compares each franchise's business address with the pickup address.
                </p>
              </div>
            </div>
            <Switch
              aria-label="Prefer the nearest franchise"
              checked={proximityOn}
              onCheckedChange={(on) => {
                setValue(
                  "weightProximity",
                  on ? Number(config.weightProximity) || DEFAULT_PROXIMITY_WEIGHT : 0,
                  { shouldDirty: true, shouldValidate: true },
                );
                // Turning this off hides the distance field, so an invalid value there would block saving.
                if (!on) resetField("proximityReferenceKm");
              }}
            />
          </div>
          {proximityOn && (
            <div className="mt-4 space-y-5 border-t border-emerald-100 pt-4">
              <WeightField
                control={control}
                name="weightProximity"
                min={0.01}
                label="Proximity weight"
                hint="How much distance affects the ranking."
              />
              <NumberField
                control={control}
                name="proximityReferenceKm"
                label="Reference distance (km)"
                hint="A franchise this far away gets half the proximity score. A larger value makes distance matter less."
              />
            </div>
          )}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={!isDirty || isPending} loading={isPending}>
          Save settings
        </Button>
        {isDirty && (
          <Button
            type="button"
            variant="outline"
            onClick={() => reset(toForm(config))}
            disabled={isPending}
          >
            Discard changes
          </Button>
        )}
      </div>
    </form>
  );
};

export default RoutingConfigForm;
