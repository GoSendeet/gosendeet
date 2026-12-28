import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import type { BookQuoteResult } from "@/lib/webchat/types";

interface Props {
  status: "active" | "resolved";
  response?: { senderPhone?: string };
  resolvedPayload?: { superseded?: boolean };
  submitSenderPhone: (senderPhone: string) => Promise<BookQuoteResult>;
  submitting: boolean;
}

export default function SenderPhonePromptCard({ status, response, resolvedPayload, submitSenderPhone, submitting }: Props) {
  const [senderPhone, setSenderPhone] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (status === "resolved" && resolvedPayload?.superseded) {
    return (
      <div className="mt-2 flex items-center gap-1.5 rounded-xl border border-[#d7e4df] bg-[#f7fbf9] p-3 opacity-60">
        <p className="text-[13px] text-[#5b6b66]">Superseded by a newer prompt.</p>
      </div>
    );
  }

  if (status === "resolved") {
    return (
      <div className="mt-2 flex items-center gap-1.5 rounded-xl border border-[#d7e4df] bg-[#f7fbf9] p-3">
        <CheckCircle2 size={16} className="text-[#005b46]" />
        <p className="text-[13px] font-semibold text-[#101b22]">
          {response?.senderPhone ? `Sender phone: ${response.senderPhone}` : "Sender phone saved"}
        </p>
      </div>
    );
  }

  const handleSubmit = async () => {
    if (senderPhone.length !== 11) {
      setError("Enter an 11-digit phone number.");
      return;
    }
    setError(null);
    try {
      const result = await submitSenderPhone(senderPhone);
      if (!result.ok) {
        setError(result.message ?? "Could not save this number. Please try again.");
      }
    } catch {
      setError("Could not save this number. Please try again.");
    }
  };

  return (
    <div className="mt-2 flex flex-col gap-2.5 rounded-xl border border-[#d7e4df] bg-[#f7fbf9] p-3">
      <p className="text-[13px] font-semibold text-[#101b22]">
        What's the best phone number to reach you as the sender?
      </p>
      <input
        type="tel"
        value={senderPhone}
        onChange={(event) => setSenderPhone(event.target.value.replace(/\D/g, "").slice(0, 11))}
        placeholder="Your phone number"
        className="w-full rounded-lg border border-[#d7e4df] px-3 py-2 text-sm outline-none focus:border-[#005b46]"
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
      <button
        type="button"
        disabled={submitting}
        onClick={() => void handleSubmit()}
        className="rounded-full bg-[#005b46] py-2 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting ? "Saving…" : "Continue"}
      </button>
    </div>
  );
}
