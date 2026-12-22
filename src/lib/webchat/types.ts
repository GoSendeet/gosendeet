export type ChatSenderType = "agent" | "user" | "support" | "system";

export type ConversationMode = "AUTO" | "SEMI_AUTO" | "MANUAL";

export interface ChatListRow {
  id: string;
  title: string;
  description?: string;
}

export interface ChatListSection {
  title: string;
  rows: ChatListRow[];
}

export interface ChatListPayload {
  buttonText?: string;
  header?: string;
  footer?: string;
  sections: ChatListSection[];
}

export type InteractiveKind =
  | "quote-form"
  | "quote-results"
  | "contact-capture"
  | "payment-link"
  | "account-prompt"
  | "sender-phone-prompt";

export interface QuoteFormResponse {
  pickupLabel?: string;
  dropoffLabel?: string;
  packageTypeId?: string;
  pickupDate?: string;
  pickupTime?: string;
}

export interface QuoteResultsPayload {
  quotes: QuoteOption[];
  pickupLabel?: string;
  dropoffLabel?: string;
}

export interface ContactCapturePayload {
  selectedQuote: QuoteOption;
  lastAttempt?: { receiverName?: string; receiverPhone?: string };
}

export interface PaymentLinkPayload {
  authorizationUrl: string;
  reference?: string;
}

export interface AccountPromptPayload {
  signupUrl?: string;
  loginUrl?: string;
}

export interface InteractiveEnvelope {
  kind: InteractiveKind;
  status: "active" | "resolved";
  payload: Record<string, unknown>;
  response?: Record<string, unknown>;
  resolvedPayload?: Record<string, unknown>;
}

export interface ChatMessageContent {
  text?: string;
  list?: ChatListPayload;
  mediaUrl?: string;
  mimeType?: string;
  interactive?: InteractiveEnvelope;
}

export interface ChatMessage {
  id: string;
  sequence: number;
  sender: ChatSenderType;
  createdAt: string;
  content: ChatMessageContent;
  staffSender?: { id: string; displayName: string } | null;
}

export interface ChatHistoryResponse {
  items: ChatMessage[];
  nextBefore: number | null;
}

export interface ConversationStatus {
  id: string;
  mode: ConversationMode;
  needsAttention: boolean;
}

export interface WebChatSession {
  token: string;
  conversationId: string;
  expiresAt: string;
}

export type AddressType = "pickup" | "dropoff";

export interface PackageTypeOption {
  id: string;
  name: string;
  code?: string | null;
  maxWeight: number;
  weightUnit: string;
  imageUrl?: string | null;
}

export interface QuoteOption {
  id: string;
  courierName: string;
  courierCost: string;
  serviceCharge: number;
  currency: string;
  estimatedDeliveryDate: string;
  isFastest: boolean;
  isCheapest: boolean;
}

export interface InstantQuoteResult {
  ok: boolean;
  message?: string;
  data?: QuoteOption[];
  pickupLabel?: string;
  dropoffLabel?: string;
}

export interface PackageTypesResult {
  ok: boolean;
  message?: string;
  data?: PackageTypeOption[];
}

export interface BookQuoteResult {
  ok: boolean;
  message?: string;
  data?: { authorizationUrl?: string; reference?: string };
  missingFields?: string[];
  actionHint?: string;
}
