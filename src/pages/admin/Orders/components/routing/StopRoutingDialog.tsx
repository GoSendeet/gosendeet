import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { STOP_REASON, stopReasonError } from "@/lib/routing";
import { getErrorMessage } from "@/lib/utils";
import { useStopRouting } from "@/queries/admin/useRouting";

/**
 * Stops automatic routing and withdraws any open offer. It never assigns a franchise: that stays a separate step,
 * so the dialog says so and leaves Assign franchise to the booking page.
 */
const StopRoutingDialog = ({
  bookingId,
  trackingNumber,
  pendingOfferCompany,
  onClose,
}: {
  bookingId: string;
  trackingNumber: string;
  /** The franchise holding an open offer, which stopping withdraws. */
  pendingOfferCompany: string | null;
  onClose: () => void;
}) => {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const { mutate, isPending, error } = useStopRouting(bookingId);

  const reasonError = stopReasonError(reason);
  const showError = touched && reasonError;
  const length = reason.trim().length;

  const close = (open: boolean) => {
    if (!open && !isPending) onClose();
  };

  const submit = () => {
    setTouched(true);
    if (reasonError) return;
    mutate(reason, {
      onSuccess: ({ message }) => {
        toast.success(message);
        onClose();
      },
    });
  };

  return (
    <Dialog open onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-inter text-brand">Stop automatic routing</DialogTitle>
          <DialogDescription>
            Booking {trackingNumber} will not be offered to any more franchises and will wait in the
            manual assignment queue. No franchise is assigned until you assign one.
          </DialogDescription>
        </DialogHeader>

        {pendingOfferCompany && (
          <p role="alert" className="rounded-md bg-yellow-100 p-3 text-sm text-yellow-800">
            The open offer to {pendingOfferCompany} will be withdrawn, and they will be told it is no
            longer available.
          </p>
        )}

        <div className="space-y-1.5">
          <label htmlFor="stopReason" className="text-sm font-medium">
            Reason
          </label>
          <Textarea
            id="stopReason"
            value={reason}
            maxLength={STOP_REASON.max + 50}
            disabled={isPending}
            placeholder="Why should this booking be assigned by hand?"
            aria-invalid={Boolean(showError)}
            aria-describedby="stopReasonHelp"
            onChange={(event) => setReason(event.target.value)}
            onBlur={() => setTouched(true)}
          />
          <div id="stopReasonHelp" className="flex justify-between gap-3 text-xs">
            <span className={showError ? "text-red-600" : "text-neutral600"}>
              {showError ? reasonError : `${STOP_REASON.min} to ${STOP_REASON.max} characters. Admins can see it in the routing history.`}
            </span>
            <span
              className={length > STOP_REASON.max ? "text-red-600" : "text-neutral600"}
              aria-label="Characters used"
            >
              {length}/{STOP_REASON.max}
            </span>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-600">
            {getErrorMessage(error)}
          </p>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" disabled={isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            loading={isPending}
            disabled={isPending || Boolean(touched && reasonError)}
            onClick={submit}
          >
            Stop routing
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default StopRoutingDialog;
