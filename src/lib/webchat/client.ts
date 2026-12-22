import axios from "axios";
import type {
  AddressType,
  BookQuoteResult,
  ChatHistoryResponse,
  ConversationStatus,
  InstantQuoteResult,
  PackageTypesResult,
  WebChatSession,
} from "./types";

// Separate from src/services/axios.ts on purpose: that instance talks to the
// gosendeet-backend (VITE_API_BASE_URL) and force-logs the user out of their
// gosendeet account on a 401. Web chat talks to a different backend
// (whatsapp-agent) with guest sessions that have nothing to do with that
// account, so it must not share those interceptors.
// No env var needs setting in Vercel for this: falls back to the real
// staging whatsapp-agent host. Local dev already sets VITE_CHAT_API_BASE_URL
// explicitly in its own .env (per .env.example), which takes precedence.
const CHAT_BASE_URL: string =
  import.meta.env.VITE_CHAT_API_BASE_URL ?? "https://beta-agent.gosendeet.com";

export const chatApi = axios.create({
  baseURL: `${CHAT_BASE_URL}/web-chat`,
  timeout: 30000,
  headers: { "Content-Type": "application/json" },
});

export const chatSocketUrl = CHAT_BASE_URL;

const authHeader = (token: string) => ({
  headers: { Authorization: `Bearer ${token}` },
});

export async function bootstrapSession(
  existingToken?: string,
): Promise<WebChatSession> {
  const { data } = await chatApi.post<WebChatSession>(
    "/session",
    {},
    existingToken ? authHeader(existingToken) : undefined,
  );
  return data;
}

// Redeems a single-use linking code (minted same-origin against the
// gosendeet-backend, see accountLink.ts) to fold a guest's webchat session
// into the account that just proved it belongs to them.
export async function linkSession(
  code: string,
  existingToken: string,
): Promise<WebChatSession> {
  const { data } = await chatApi.post<WebChatSession>(
    "/session/link",
    { code },
    authHeader(existingToken),
  );
  return data;
}

export async function getStatus(
  conversationId: string,
  token: string,
): Promise<ConversationStatus> {
  const { data } = await chatApi.get<ConversationStatus>(
    `/conversations/${conversationId}`,
    authHeader(token),
  );
  return data;
}

export async function getHistory(
  conversationId: string,
  token: string,
  params?: { before?: number; take?: number },
): Promise<ChatHistoryResponse> {
  const { data } = await chatApi.get<ChatHistoryResponse>(
    `/conversations/${conversationId}/messages`,
    { ...authHeader(token), params },
  );
  return data;
}

export async function sendText(
  conversationId: string,
  token: string,
  text: string,
): Promise<void> {
  await chatApi.post(
    `/conversations/${conversationId}/messages`,
    { text },
    authHeader(token),
  );
}

export async function sendInteractiveSelection(
  conversationId: string,
  token: string,
  selection: { id: string; title: string; description?: string },
): Promise<void> {
  await chatApi.post(
    `/conversations/${conversationId}/messages`,
    { interactive: selection },
    authHeader(token),
  );
}

export async function sendVoiceNote(
  conversationId: string,
  token: string,
  audioBase64: string,
  mimeType: string,
): Promise<{ text: string }> {
  const { data } = await chatApi.post<{ ok: boolean; text: string }>(
    `/conversations/${conversationId}/voice-notes`,
    { audioBase64, mimeType },
    authHeader(token),
  );
  return { text: data.text };
}

export async function getInstantQuotes(
  conversationId: string,
  token: string,
  params: {
    pickupPlaceId: string;
    dropoffPlaceId: string;
    pickupDate: string;
    pickupTime: string;
    packageTypeId?: string;
    weight?: string;
  },
): Promise<InstantQuoteResult> {
  const { data } = await chatApi.post(
    `/conversations/${conversationId}/quotes`,
    params,
    authHeader(token),
  );
  return data;
}

export async function listPackageTypes(
  conversationId: string,
  token: string,
): Promise<PackageTypesResult> {
  const { data } = await chatApi.get(
    `/conversations/${conversationId}/package-types`,
    authHeader(token),
  );
  return data;
}

export async function bookQuote(
  conversationId: string,
  token: string,
  params: { quoteId: string; receiverName: string; receiverPhone: string },
): Promise<BookQuoteResult> {
  const { data } = await chatApi.post(
    `/conversations/${conversationId}/book`,
    params,
    authHeader(token),
  );
  return data;
}

export async function submitSenderPhone(
  conversationId: string,
  token: string,
  senderPhone: string,
): Promise<BookQuoteResult> {
  const { data } = await chatApi.post(
    `/conversations/${conversationId}/sender-phone`,
    { senderPhone },
    authHeader(token),
  );
  return data;
}

export async function selectQuote(
  conversationId: string,
  token: string,
  messageId: string,
  quoteId: string,
): Promise<{ ok: boolean }> {
  const { data } = await chatApi.post(
    `/conversations/${conversationId}/quotes/${messageId}/select`,
    { quoteId },
    authHeader(token),
  );
  return data;
}

export async function confirmAddressFromPlace(
  conversationId: string,
  token: string,
  addressType: AddressType,
  placeId: string,
): Promise<{ ok: boolean; message?: string }> {
  const { data } = await chatApi.post(
    `/conversations/${conversationId}/addresses`,
    { addressType, placeId },
    authHeader(token),
  );
  return data;
}
