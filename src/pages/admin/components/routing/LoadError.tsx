import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/utils";

export const LoadError = ({
  error,
  onRetry,
}: {
  error?: unknown;
  onRetry: () => void;
}) => (
  <div
    role="alert"
    className="flex flex-col items-center gap-4 rounded-2xl bg-white p-10 text-center"
  >
    <p className="text-sm text-red-600">
      {getErrorMessage(error, "We couldn't load this right now.")}
    </p>
    <Button type="button" variant="outline" size="sm" onClick={onRetry}>
      Try again
    </Button>
  </div>
);
