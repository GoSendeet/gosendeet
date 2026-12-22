import { useState } from "react";
import type { BookQuoteResult, ContactCapturePayload } from "@/lib/webchat/types";

interface Props {
  status: "active" | "resolved";
  payload: ContactCapturePayload;
  response?: { receiverName?: string; receiverPhone?: string };
  bookQuote: (params: {
    quoteId: string;
    receiverName: string;
    receiverPhone: string;
  }) => Promise<BookQuoteResult>;
  submitting: boolean;
}

function formatPrice(quote: ContactCapturePayload["selectedQuote"]): string {
  const total = Number(quote.courierCost) + quote.serviceCharge;
  return `${quote.currency} ${total.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

export default function ContactCaptureCard({ status, payload, response, bookQuote, submitting }: Props) {
  // Prefill from a previous attempt (e.g. one that paused for sign-in) —
  // this card stays active across that round trip, but the sign-in page is
  // a real navigation away and back, so local state alone wouldn't survive it.
  const [receiverName, setReceiverName] = useState(payload.lastAttempt?.receiverName ?? "");
  const [receiverPhone, setReceiverPhone] = useState(payload.lastAttempt?.receiverPhone ?? "");
  const [error, setError] = useState<string | null>(null);

  if (status === "resolved") {
    return (
      <div className="mt-2 flex flex-col gap-1.5 rounded-xl border border-[#d7e4df] bg-[#f7fbf9] p-3 opacity-75">
        <p className="text-[13px] font-semibold text-[#101b22]">Receiver details</p>
        <p className="text-[12px] text-[#5b6b66]">
          {response?.receiverName} · {response?.receiverPhone}
        </p>
      </div>
    );
  }

  const handleConfirm = async () => {
    const phone = receiverPhone.trim();
    if (!receiverName.trim() || phone.length !== 11) {
      setError("Enter the receiver's full name and an 11-digit phone number.");
      return;
    }
    setError(null);
    try {
      const result = await bookQuote({
        quoteId: payload.selectedQuote.id,
        receiverName: receiverName.trim(),
        receiverPhone: phone,
      });
      const handledElsewhere =
        result.actionHint === "onboarding-user" ||
        result.missingFields?.includes("sendeetId") ||
        result.missingFields?.includes("senderPhoneNumber");
      if (!result.ok && !handledElsewhere) {
        setError(result.message ?? "Could not start this booking. Please try again.");
      }
    } catch {
      setError("Could not start this booking. Please try again.");
    }
  };

  return (
    <div className="mt-2 flex flex-col gap-2.5 rounded-xl border border-[#d7e4df] bg-[#f7fbf9] p-3">
      <p className="text-[13px] font-semibold text-[#101b22]">
        Who's receiving this delivery?
      </p>
      <p className="text-[12px] text-[#5b6b66]">
        {payload.selectedQuote.courierName} · {formatPrice(payload.selectedQuote)}
      </p>
      <input
        type="text"
        value={receiverName}
        onChange={(event) => setReceiverName(event.target.value)}
        placeholder="Receiver's full name"
        className="w-full rounded-lg border border-[#d7e4df] px-3 py-2 text-sm outline-none focus:border-[#005b46]"
      />
      <input
        type="tel"
        value={receiverPhone}
        onChange={(event) => setReceiverPhone(event.target.value.replace(/\D/g, "").slice(0, 11))}
        placeholder="Receiver's phone number"
        className="w-full rounded-lg border border-[#d7e4df] px-3 py-2 text-sm outline-none focus:border-[#005b46]"
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
      <button
        type="button"
        disabled={submitting}
        onClick={() => void handleConfirm()}
        className="rounded-full bg-[#005b46] py-2 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting ? "Booking…" : "Confirm booking"}
      </button>
    </div>
  );
}
