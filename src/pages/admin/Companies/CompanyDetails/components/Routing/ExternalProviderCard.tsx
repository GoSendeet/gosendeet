import { useState } from "react";
import { toast } from "sonner";

import ConfirmDialog from "@/components/modals/ConfirmDialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getErrorMessage } from "@/lib/utils";
import { useUpdateExternalProvider } from "@/queries/admin/useRouting";
import type { ExternalProvider, FranchiseRouting } from "@/services/routing";

const NONE = "NONE";

const PROVIDERS: Record<ExternalProvider | typeof NONE, string> = {
  NONE: "None",
  GIG: "GIG Logistics",
  FEZ: "FEZ Delivery",
};

const ExternalProviderCard = ({ company }: { company: FranchiseRouting }) => {
  const current = company.externalProvider ?? NONE;
  const [selected, setSelected] = useState<ExternalProvider | typeof NONE>(current);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { mutate, isPending, error, reset } = useUpdateExternalProvider(company.companyId);

  const save = () =>
    mutate(selected === NONE ? null : selected, {
      onSuccess: () => {
        setConfirmOpen(false);
        toast.success("External provider updated");
      },
    });

  return (
    <section aria-labelledby="external-provider-title" className="rounded-2xl bg-white p-5">
      <h3 id="external-provider-title" className="font-inter font-semibold text-brand">
        External delivery provider
      </h3>
      <p className="mt-1 max-w-2xl text-sm text-neutral600">
        Choose a provider only if this company is that courier. Its paid bookings are then sent to
        the courier's own system, and it can't be a franchise. The company name has no effect.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Select value={selected} onValueChange={(value) => setSelected(value as typeof selected)}>
          <SelectTrigger
            aria-label="External delivery provider"
            className="h-[40px] w-[220px] rounded-lg border-2 bg-white"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(PROVIDERS).map(([key, label]) => (
              <SelectItem key={key} value={key}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          type="button"
          size="sm"
          disabled={selected === current || isPending}
          onClick={() => {
            reset();
            setConfirmOpen(true);
          }}
        >
          Save provider
        </Button>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={
          selected === NONE
            ? `Disconnect ${company.companyName} from ${PROVIDERS[current]}?`
            : `Connect ${company.companyName} to ${PROVIDERS[selected]}?`
        }
        confirmLabel={selected === NONE ? "Disconnect" : "Connect"}
        destructive={selected === NONE}
        isPending={isPending}
        error={error ? getErrorMessage(error) : undefined}
        onConfirm={save}
      >
        {selected !== NONE && (
          <p>New paid bookings for this company will be sent to {PROVIDERS[selected]}.</p>
        )}
        {current !== NONE && (
          <p>
            Bookings already sent to {PROVIDERS[current]} can no longer be tracked or cancelled with
            it from here.
          </p>
        )}
      </ConfirmDialog>
    </section>
  );
};

export default ExternalProviderCard;
