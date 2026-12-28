import { CheckCircle2, CreditCard, XCircle } from "lucide-react";
import type { PaymentLinkPayload } from "@/lib/webchat/types";

interface Props {
  status: "active" | "resolved";
  payload: PaymentLinkPayload;
  resolvedPayload?: { status?: "paid" | "failed"; superseded?: boolean };
}

export default function PaymentLinkCard({ status, payload, resolvedPayload }: Props) {
  if (status === "resolved" && resolvedPayload?.superseded) {
    return (
      <div className="mt-2 flex items-center gap-1.5 rounded-xl border border-[#d7e4df] bg-[#f7fbf9] p-3 opacity-60">
        <p className="text-[13px] text-[#5b6b66]">A newer payment link replaced this one.</p>
      </div>
    );
  }

  if (status === "resolved" && resolvedPayload?.status === "paid") {
    return (
      <div className="mt-2 flex items-center gap-1.5 rounded-xl border border-[#d7e4df] bg-[#f7fbf9] p-3">
        <CheckCircle2 size={16} className="text-[#005b46]" />
        <p className="text-[13px] font-semibold text-[#101b22]">Paid — your booking is confirmed.</p>
      </div>
    );
  }

  if (status === "resolved" && resolvedPayload?.status === "failed") {
    return (
      <div className="mt-2 flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 p-3">
        <XCircle size={16} className="text-red-600" />
        <p className="text-[13px] font-semibold text-red-700">Payment failed. Please try again.</p>
      </div>
    );
  }

  return (
    <div className="mt-2 flex flex-col gap-2 rounded-xl border border-[#d7e4df] bg-[#f7fbf9] p-3">
      <p className="text-[13px] font-semibold text-[#101b22]">Almost there!</p>
      <p className="text-[12px] text-[#5b6b66]">Complete payment to confirm your booking.</p>
      <a
        href={payload.authorizationUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-[#005b46] px-3.5 py-2 text-[13px] font-semibold text-white"
      >
        <CreditCard size={14} />
        Pay now
      </a>
    </div>
  );
}
