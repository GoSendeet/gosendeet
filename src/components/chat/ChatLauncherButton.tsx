import { MessagesSquare } from "lucide-react";

interface Props {
  onClick: () => void;
}

// Persistent, deliberately eye-catching entry point into chat for logged-in
// customers — the dashboard has no other path back into the chat flow once
// a visitor closes it, so this needs to invite another chat rather than
// blend in as a minor utility icon.
export default function ChatLauncherButton({ onClick }: Props) {
  return (
    <div className="fixed bottom-5 right-5 z-40">
      <span className="absolute inset-0 rounded-full bg-[#005b46] opacity-60 animate-ping" />
      <button
        type="button"
        onClick={onClick}
        className="relative flex items-center gap-2 whitespace-nowrap rounded-full bg-[#005b46] px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-black/25 transition-transform hover:scale-105"
      >
        <MessagesSquare size={18} aria-hidden="true" />
        Chat with us
      </button>
    </div>
  );
}
