import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MessagesSquare, X } from "lucide-react";
import { useWebChat } from "@/lib/webchat/useWebChat";
import type { AddressType, ChatListRow } from "@/lib/webchat/types";
import MessageBubble from "./MessageBubble";
import ModeBanner from "./ModeBanner";
import Composer from "./Composer";
import AddressPicker from "./AddressPicker";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function ChatPanel({ open, onClose }: Props) {
  const chat = useWebChat(open);
  const [addressPickerType, setAddressPickerType] = useState<AddressType | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [chat.messages.length, chat.agentTyping]);

  if (!open) return null;

  const handleSelectRow = (row: ChatListRow) => {
    void chat.sendSelection(row);
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-stretch justify-center bg-black/45 backdrop-blur-md sm:items-center sm:p-6">
      <div className="flex h-full w-full flex-col overflow-hidden bg-white sm:h-[82vh] sm:max-h-[720px] sm:w-[min(900px,100%)] sm:rounded-2xl sm:border sm:border-white/40 sm:bg-white/95 sm:shadow-2xl sm:backdrop-blur-xl">
        <div className="flex items-center justify-between border-b border-[#eef1f0] bg-white px-4 py-3 sm:rounded-t-2xl">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#e3f8ee] text-[#005b46]">
              <MessagesSquare size={16} />
            </span>
            <div>
              <p className="text-sm font-semibold text-[#101b22]">Chat with Sendeet</p>
              <p className="text-[11px] text-[#8a938f]">
                Compare prices, book a delivery, or track a parcel
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-[#5b6b66] hover:bg-[#f1f5f4]"
            aria-label="Close chat"
          >
            <X size={18} />
          </button>
        </div>

        <ModeBanner status={chat.status} />

        <div ref={listRef} className="flex-1 overflow-y-auto bg-[#fbfdfc] px-4 py-3">
          {!chat.ready && !chat.error && (
            <p className="py-10 text-center text-sm text-[#8a938f]">Connecting…</p>
          )}
          {chat.error && (
            <p className="py-10 text-center text-sm text-red-600">{chat.error}</p>
          )}
          {chat.messages.map((message) => (
            <MessageBubble
              key={message.id}
              message={message}
              onSelectRow={handleSelectRow}
              selecting={chat.sending}
              getInstantQuotes={chat.getInstantQuotes}
              listPackageTypes={chat.listPackageTypes}
              bookQuote={chat.bookQuote}
              selectQuote={chat.selectQuote}
              submitSenderPhone={chat.submitSenderPhone}
            />
          ))}
          {chat.agentTyping && (
            <div className="my-1.5 flex justify-start">
              <div className="flex items-center gap-1 rounded-2xl rounded-tl-sm border border-[#bfe0fb] bg-[#eaf5ff] px-3.5 py-2.5">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#0b6bcb] [animation-delay:-0.3s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#0b6bcb] [animation-delay:-0.15s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#0b6bcb]" />
              </div>
            </div>
          )}
        </div>

        <Composer
          disabled={!chat.ready || chat.sending}
          onSendText={chat.sendMessage}
          onSendVoice={chat.sendVoice}
          onOpenAddressPicker={setAddressPickerType}
          onTyping={chat.emitTyping}
        />
      </div>

      {addressPickerType && (
        <AddressPicker
          addressType={addressPickerType}
          onClose={() => setAddressPickerType(null)}
          onConfirm={async (addressType, placeId) => {
            await chat.confirmAddress(addressType, placeId);
            await chat.sendMessage(
              addressType === "pickup"
                ? "I've set my pickup location."
                : "I've set my drop-off location.",
            );
          }}
        />
      )}
    </div>,
    document.body,
  );
}
