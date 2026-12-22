import { CheckCircle2 } from "lucide-react";
import type { QuoteOption, QuoteResultsPayload } from "@/lib/webchat/types";

interface Props {
  messageId: string;
  status: "active" | "resolved";
  payload: QuoteResultsPayload;
  response?: { quoteId?: string };
  selectQuote: (messageId: string, quoteId: string) => Promise<void>;
  selecting: boolean;
}

function formatPrice(quote: QuoteOption): string {
  const total = Number(quote.courierCost) + quote.serviceCharge;
  return `${quote.currency} ${total.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

export default function QuoteResultsCard({ messageId, status, payload, response, selectQuote, selecting }: Props) {
  const resolved = status === "resolved";

  return (
    <div className="mt-2 flex flex-col gap-2 rounded-xl border border-[#d7e4df] bg-[#f7fbf9] p-3">
      <p className="text-[12px] text-[#5b6b66]">
        {payload.pickupLabel} → {payload.dropoffLabel}
      </p>
      {payload.quotes.map((quote) => {
        const isChosen = resolved && response?.quoteId === quote.id;
        return (
          <button
            key={quote.id}
            type="button"
            disabled={resolved || selecting}
            onClick={() => void selectQuote(messageId, quote.id)}
            className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition disabled:cursor-not-allowed ${
              isChosen
                ? "border-[#005b46] bg-[#eef8f3]"
                : "border-[#d7e4df] bg-white hover:border-[#005b46] disabled:opacity-50 disabled:hover:border-[#d7e4df]"
            }`}
          >
            <span className="flex flex-col gap-0.5">
              <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[#101b22]">
                {isChosen && <CheckCircle2 size={14} className="shrink-0 text-[#005b46]" />}
                {quote.courierName}
                {quote.isCheapest && (
                  <span className="rounded-full bg-[#e3f8ee] px-1.5 py-0.5 text-[10px] font-medium text-[#005b46]">
                    Cheapest
                  </span>
                )}
                {quote.isFastest && (
                  <span className="rounded-full bg-[#eaf5ff] px-1.5 py-0.5 text-[10px] font-medium text-[#0b6bcb]">
                    Fastest
                  </span>
                )}
              </span>
              <span className="text-[11px] text-[#8a938f]">
                Est. delivery {new Date(quote.estimatedDeliveryDate).toLocaleDateString()}
              </span>
            </span>
            <span className="text-[13px] font-semibold text-[#005b46]">{formatPrice(quote)}</span>
          </button>
        );
      })}
    </div>
  );
}
