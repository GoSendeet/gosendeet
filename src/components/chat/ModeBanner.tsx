import { Headset } from "lucide-react";
import type { ConversationStatus } from "@/lib/webchat/types";

export default function ModeBanner({ status }: { status: ConversationStatus | null }) {
  if (!status || status.mode === "AUTO") return null;

  const label =
    status.mode === "MANUAL" && !status.needsAttention
      ? "Connected to a support agent"
      : "Your request is with a support agent — they'll reply here shortly";

  return (
    <div className="flex items-center gap-2 border-b border-[#bfe0fb] bg-[#eaf5ff] px-4 py-2 text-[12.5px] font-medium text-[#0b2e4d]">
      <Headset size={14} className="shrink-0" />
      {label}
    </div>
  );
}
