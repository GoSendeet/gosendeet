import { CheckCircle2 } from "lucide-react";
import type {
  AccountPromptPayload,
  BookQuoteResult,
  ChatListRow,
  ChatMessage,
  ContactCapturePayload,
  InstantQuoteResult,
  PackageTypesResult,
  PaymentLinkPayload,
  QuoteFormResponse,
  QuoteResultsPayload,
} from "@/lib/webchat/types";
import QuoteFormCard from "./QuoteFormCard";
import QuoteResultsCard from "./QuoteResultsCard";
import ContactCaptureCard from "./ContactCaptureCard";
import PaymentLinkCard from "./PaymentLinkCard";
import AccountPromptCard from "./AccountPromptCard";
import SenderPhonePromptCard from "./SenderPhonePromptCard";

interface Props {
  message: ChatMessage;
  onSelectRow: (row: ChatListRow) => void;
  selecting: boolean;
  getInstantQuotes: (params: {
    pickupPlaceId: string;
    dropoffPlaceId: string;
    pickupDate: string;
    pickupTime: string;
    packageTypeId?: string;
    weight?: string;
  }) => Promise<InstantQuoteResult>;
  listPackageTypes: () => Promise<PackageTypesResult>;
  bookQuote: (params: {
    quoteId: string;
    receiverName: string;
    receiverPhone: string;
  }) => Promise<BookQuoteResult>;
  selectQuote: (messageId: string, quoteId: string) => Promise<void>;
  submitSenderPhone: (senderPhone: string) => Promise<BookQuoteResult>;
}

export default function MessageBubble({
  message,
  onSelectRow,
  selecting,
  getInstantQuotes,
  listPackageTypes,
  bookQuote,
  selectQuote,
  submitSenderPhone,
}: Props) {
  if (message.sender === "system") {
    return (
      <div className="my-2 flex justify-center">
        <span className="rounded-full bg-[#f1f5f4] px-3 py-1 text-xs text-[#5b6b66]">
          {message.content.text}
        </span>
      </div>
    );
  }

  const isUser = message.sender === "user";
  const isSupport = message.sender === "support";

  const label = isSupport
    ? message.staffSender?.displayName ?? "Support"
    : message.sender === "agent"
      ? "Sendeet AI"
      : null;

  return (
    <div className={`my-1.5 flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[82%] ${isUser ? "items-end" : "items-start"} flex flex-col gap-1`}>
        {label && (
          <span
            className={`px-1 text-[11px] font-semibold ${
              isSupport ? "text-[#0b6bcb]" : "text-[#005b46]"
            }`}
          >
            {label}
          </span>
        )}
        <div
          className={`rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed ${
            isUser
              ? "rounded-tr-sm bg-[#005b46] text-white"
              : isSupport
                ? "rounded-tl-sm border border-[#bfe0fb] bg-[#eaf5ff] text-[#0b2e4d]"
                : "rounded-tl-sm border border-[#e4e9e7] bg-white text-[#101b22]"
          }`}
        >
          {message.content.text && (
            <p className="whitespace-pre-wrap break-words">{message.content.text}</p>
          )}

          {message.content.mediaUrl && message.content.mimeType?.startsWith("audio") && (
            <audio
              controls
              src={message.content.mediaUrl}
              className="mt-2 h-9 w-full max-w-[240px]"
            />
          )}

          {message.content.list && (
            <div className="mt-2 flex flex-col gap-2">
              {message.content.list.sections.flatMap((section) =>
                section.rows.map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    disabled={selecting}
                    onClick={() => onSelectRow(row)}
                    className="flex w-full flex-col items-start gap-0.5 rounded-xl border border-[#d7e4df] bg-[#f7fbf9] px-3 py-2 text-left transition hover:border-[#005b46] hover:bg-[#eef8f3] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[#101b22]">
                      <CheckCircle2 size={14} className="shrink-0 text-[#005b46]" />
                      {row.title}
                    </span>
                    {row.description && (
                      <span className="pl-[20px] text-[12px] text-[#5b6b66]">
                        {row.description}
                      </span>
                    )}
                  </button>
                )),
              )}
            </div>
          )}

          {message.content.interactive?.kind === "quote-form" && (
            <QuoteFormCard
              status={message.content.interactive.status}
              response={message.content.interactive.response as QuoteFormResponse | undefined}
              getInstantQuotes={getInstantQuotes}
              listPackageTypes={listPackageTypes}
            />
          )}

          {message.content.interactive?.kind === "quote-results" && (
            <QuoteResultsCard
              messageId={message.id}
              status={message.content.interactive.status}
              payload={message.content.interactive.payload as unknown as QuoteResultsPayload}
              response={message.content.interactive.response as { quoteId?: string } | undefined}
              selectQuote={selectQuote}
              selecting={selecting}
            />
          )}

          {message.content.interactive?.kind === "contact-capture" && (
            <ContactCaptureCard
              status={message.content.interactive.status}
              payload={message.content.interactive.payload as unknown as ContactCapturePayload}
              response={
                message.content.interactive.response as
                  | { receiverName?: string; receiverPhone?: string }
                  | undefined
              }
              bookQuote={bookQuote}
              submitting={selecting}
            />
          )}

          {message.content.interactive?.kind === "payment-link" && (
            <PaymentLinkCard
              status={message.content.interactive.status}
              payload={message.content.interactive.payload as unknown as PaymentLinkPayload}
              resolvedPayload={
                message.content.interactive.resolvedPayload as
                  | { status?: "paid" | "failed" }
                  | undefined
              }
            />
          )}

          {message.content.interactive?.kind === "account-prompt" && (
            <AccountPromptCard
              status={message.content.interactive.status}
              payload={message.content.interactive.payload as unknown as AccountPromptPayload}
              resolvedPayload={
                message.content.interactive.resolvedPayload as
                  | { superseded?: boolean }
                  | undefined
              }
            />
          )}

          {message.content.interactive?.kind === "sender-phone-prompt" && (
            <SenderPhonePromptCard
              status={message.content.interactive.status}
              response={
                message.content.interactive.response as
                  | { senderPhone?: string }
                  | undefined
              }
              resolvedPayload={
                message.content.interactive.resolvedPayload as
                  | { superseded?: boolean }
                  | undefined
              }
              submitSenderPhone={submitSenderPhone}
              submitting={selecting}
            />
          )}
        </div>
      </div>
    </div>
  );
}
