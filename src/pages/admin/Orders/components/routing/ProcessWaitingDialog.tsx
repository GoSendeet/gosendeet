import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { describeProcessResult } from "@/lib/routing";
import { getErrorMessage } from "@/lib/utils";
import { useProcessWaitingBookings } from "@/queries/admin/useRouting";

/** Limits match ProcessWaitingBookingsRequest on the backend. */
const LIMITS = { batchSize: { min: 1, max: 20 }, maxAgeDays: { min: 1, max: 90 } };

const inRange = (value: string, { min, max }: { min: number; max: number }) => {
  const number = Number(value);
  return value !== "" && Number.isInteger(number) && number >= min && number <= max;
};

const ProcessWaitingDialog = ({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const [batchSize, setBatchSize] = useState("10");
  const [maxAgeDays, setMaxAgeDays] = useState("14");
  const { mutate, isPending, data, error, reset } = useProcessWaitingBookings();

  const valid =
    inRange(batchSize, LIMITS.batchSize) && inRange(maxAgeDays, LIMITS.maxAgeDays);

  const close = (next: boolean) => {
    if (isPending) return;
    if (!next) reset();
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-inter text-brand">Process waiting bookings</DialogTitle>
          <DialogDescription>
            Looks for a franchise for paid bookings that have not been routed yet, oldest first.
            Franchises are notified about new offers.
          </DialogDescription>
        </DialogHeader>

        {data ? (
          <ul role="status" className="list-disc space-y-1 pl-5 text-sm">
            {describeProcessResult(data).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="batchSize" className="text-sm font-medium">
                Bookings to process
              </label>
              <Input
                id="batchSize"
                type="number"
                {...LIMITS.batchSize}
                value={batchSize}
                disabled={isPending}
                onChange={(event) => setBatchSize(event.target.value)}
                aria-invalid={!inRange(batchSize, LIMITS.batchSize)}
              />
              <p className="text-xs text-neutral600">A whole number from 1 to 20.</p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="maxAgeDays" className="text-sm font-medium">
                Created in the last (days)
              </label>
              <Input
                id="maxAgeDays"
                type="number"
                {...LIMITS.maxAgeDays}
                value={maxAgeDays}
                disabled={isPending}
                onChange={(event) => setMaxAgeDays(event.target.value)}
                aria-invalid={!inRange(maxAgeDays, LIMITS.maxAgeDays)}
              />
              <p className="text-xs text-neutral600">A whole number from 1 to 90.</p>
            </div>
          </div>
        )}

        {isPending && (
          <p role="status" className="text-sm text-neutral600">
            Working through the bookings. This can take up to a minute.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {getErrorMessage(error)}
          </p>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => close(false)}
          >
            {data ? "Close" : "Cancel"}
          </Button>
          {data ? (
            data.remaining > 0 && (
              <Button type="button" onClick={reset}>
                Run again
              </Button>
            )
          ) : (
            <Button
              type="button"
              disabled={!valid || isPending}
              loading={isPending}
              onClick={() =>
                mutate({ batchSize: Number(batchSize), maxAgeDays: Number(maxAgeDays) })
              }
            >
              Start processing
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ProcessWaitingDialog;
