import { CheckCircle2, LogIn, UserPlus } from "lucide-react";
import type { AccountPromptPayload } from "@/lib/webchat/types";
import { markChatReturnPending } from "@/lib/preSigninChat";

interface Props {
  status: "active" | "resolved";
  payload: AccountPromptPayload;
  resolvedPayload?: { superseded?: boolean };
}

export default function AccountPromptCard({ status, payload, resolvedPayload }: Props) {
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
        <p className="text-[13px] font-semibold text-[#101b22]">Signed in</p>
      </div>
    );
  }

  return (
    <div className="mt-2 flex gap-2">
      {payload.signupUrl && (
        <a
          href={payload.signupUrl}
          onClick={markChatReturnPending}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#005b46] px-3.5 py-2 text-[13px] font-semibold text-white"
        >
          <UserPlus size={14} />
          Sign up
        </a>
      )}
      {payload.loginUrl && (
        <a
          href={payload.loginUrl}
          onClick={markChatReturnPending}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#005b46] px-3.5 py-2 text-[13px] font-semibold text-[#005b46]"
        >
          <LogIn size={14} />
          Log in
        </a>
      )}
    </div>
  );
}
