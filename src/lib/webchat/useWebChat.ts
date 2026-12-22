import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import {
  bookQuote,
  bootstrapSession,
  chatSocketUrl,
  confirmAddressFromPlace,
  getHistory,
  getInstantQuotes,
  getStatus,
  listPackageTypes,
  selectQuote,
  submitSenderPhone,
  sendInteractiveSelection,
  sendText,
  sendVoiceNote,
} from "./client";
import type {
  AddressType,
  BookQuoteResult,
  ChatMessage,
  ConversationStatus,
  InstantQuoteResult,
  PackageTypesResult,
} from "./types";
import { isTokenLinked, readStoredToken, storeToken } from "./sessionToken";
import { hasAuthSession } from "@/lib/authSession";
import { linkGuestChatToAccount } from "./accountLink";

const AGENT_TYPING_TIMEOUT_MS = 6000;
const TYPING_EMIT_THROTTLE_MS = 3000;

export interface UseWebChatResult {
  ready: boolean;
  error: string | null;
  conversationId: string | null;
  messages: ChatMessage[];
  status: ConversationStatus | null;
  sending: boolean;
  agentTyping: boolean;
  sendMessage: (text: string) => Promise<void>;
  sendSelection: (selection: {
    id: string;
    title: string;
    description?: string;
  }) => Promise<void>;
  sendVoice: (audioBase64: string, mimeType: string) => Promise<string>;
  confirmAddress: (
    addressType: AddressType,
    placeId: string,
  ) => Promise<{ ok: boolean; message?: string }>;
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
  emitTyping: () => void;
}

export function useWebChat(open: boolean): UseWebChatResult {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<ConversationStatus | null>(null);
  const [sending, setSending] = useState(false);
  const [agentTyping, setAgentTyping] = useState(false);
  const tokenRef = useRef<string | null>(null);
  const agentTypingTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const socketRef = useRef<Socket | null>(null);
  const lastTypingEmitAt = useRef(0);

  const resync = useCallback(async () => {
    const token = tokenRef.current;
    if (!token || !conversationId) return;
    const [history, latestStatus] = await Promise.all([
      getHistory(conversationId, token, { take: 100 }),
      getStatus(conversationId, token),
    ]);
    setMessages(history.items);
    setStatus(latestStatus);
  }, [conversationId]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setError(null);
    void (async () => {
      try {
        let session = await bootstrapSession(readStoredToken());
        if (cancelled) return;
        storeToken(session.token);
        // Already signed in to the gosendeet website (whether just now or
        // from an earlier visit) but this widget's own session was never
        // proven linked — link it before proceeding, so initiateBooking's
        // session-validity gate doesn't wrongly ask for sign-up/log-in when
        // the customer is, in fact, already authenticated. linkGuestChatToAccount
        // reads the guest token just stored above and, on success, stores
        // the new linked one in its place.
        if (hasAuthSession() && !isTokenLinked(session.token)) {
          await linkGuestChatToAccount();
          if (cancelled) return;
          session = await bootstrapSession(readStoredToken());
          if (cancelled) return;
          storeToken(session.token);
        }
        tokenRef.current = session.token;
        setConversationId(session.conversationId);
        const [history, latestStatus] = await Promise.all([
          getHistory(session.conversationId, session.token, { take: 100 }),
          getStatus(session.conversationId, session.token),
        ]);
        if (cancelled) return;
        setMessages(history.items);
        setStatus(latestStatus);
        setReady(true);
      } catch {
        if (!cancelled) setError("Could not start the chat. Please try again.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !ready || !conversationId || !tokenRef.current) return;
    const socket: Socket = io(`${chatSocketUrl}/web-chat`, {
      transports: ["websocket"],
      auth: { token: tokenRef.current, conversationId },
    });
    socketRef.current = socket;
    socket.on("event", () => {
      setAgentTyping(false);
      void resync();
    });
    socket.on("agent-typing", () => {
      setAgentTyping(true);
      if (agentTypingTimeoutRef.current) clearTimeout(agentTypingTimeoutRef.current);
      agentTypingTimeoutRef.current = setTimeout(
        () => setAgentTyping(false),
        AGENT_TYPING_TIMEOUT_MS,
      );
    });
    socket.on("connect_error", () => {
      setError("Realtime connection lost. Reconnecting…");
    });
    socket.on("connect", () => setError(null));
    return () => {
      if (agentTypingTimeoutRef.current) clearTimeout(agentTypingTimeoutRef.current);
      setAgentTyping(false);
      socketRef.current = null;
      socket.disconnect();
    };
  }, [open, ready, conversationId, resync]);

  const emitTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastTypingEmitAt.current < TYPING_EMIT_THROTTLE_MS) return;
    lastTypingEmitAt.current = now;
    socketRef.current?.emit("typing");
  }, []);

  const sendMessage = useCallback(
    async (text: string) => {
      const token = tokenRef.current;
      if (!token || !conversationId) return;
      setSending(true);
      try {
        await sendText(conversationId, token, text);
        await resync();
      } finally {
        setSending(false);
      }
    },
    [conversationId, resync],
  );

  const sendSelection = useCallback(
    async (selection: { id: string; title: string; description?: string }) => {
      const token = tokenRef.current;
      if (!token || !conversationId) return;
      setSending(true);
      try {
        await sendInteractiveSelection(conversationId, token, selection);
        await resync();
      } finally {
        setSending(false);
      }
    },
    [conversationId, resync],
  );

  const sendVoice = useCallback(
    async (audioBase64: string, mimeType: string) => {
      const token = tokenRef.current;
      if (!token || !conversationId) throw new Error("Chat is not ready yet");
      setSending(true);
      try {
        const { text } = await sendVoiceNote(
          conversationId,
          token,
          audioBase64,
          mimeType,
        );
        await resync();
        return text;
      } finally {
        setSending(false);
      }
    },
    [conversationId, resync],
  );

  const confirmAddress = useCallback(
    async (addressType: AddressType, placeId: string) => {
      const token = tokenRef.current;
      if (!token || !conversationId) throw new Error("Chat is not ready yet");
      const result = await confirmAddressFromPlace(
        conversationId,
        token,
        addressType,
        placeId,
      );
      await resync();
      return result;
    },
    [conversationId, resync],
  );

  const getInstantQuotesCb = useCallback(
    async (params: {
      pickupPlaceId: string;
      dropoffPlaceId: string;
      pickupDate: string;
      pickupTime: string;
      packageTypeId?: string;
      weight?: string;
    }) => {
      const token = tokenRef.current;
      if (!token || !conversationId) throw new Error("Chat is not ready yet");
      const result = await getInstantQuotes(conversationId, token, params);
      await resync();
      return result;
    },
    [conversationId, resync],
  );

  const listPackageTypesCb = useCallback(async () => {
    const token = tokenRef.current;
    if (!token || !conversationId) throw new Error("Chat is not ready yet");
    return listPackageTypes(conversationId, token);
  }, [conversationId]);

  const bookQuoteCb = useCallback(
    async (params: {
      quoteId: string;
      receiverName: string;
      receiverPhone: string;
    }) => {
      const token = tokenRef.current;
      if (!token || !conversationId) throw new Error("Chat is not ready yet");
      const result = await bookQuote(conversationId, token, params);
      await resync();
      return result;
    },
    [conversationId, resync],
  );

  const selectQuoteCb = useCallback(
    async (messageId: string, quoteId: string) => {
      const token = tokenRef.current;
      if (!token || !conversationId) throw new Error("Chat is not ready yet");
      await selectQuote(conversationId, token, messageId, quoteId);
      await resync();
    },
    [conversationId, resync],
  );

  const submitSenderPhoneCb = useCallback(
    async (senderPhone: string) => {
      const token = tokenRef.current;
      if (!token || !conversationId) throw new Error("Chat is not ready yet");
      const result = await submitSenderPhone(conversationId, token, senderPhone);
      await resync();
      return result;
    },
    [conversationId, resync],
  );

  return {
    ready,
    error,
    conversationId,
    messages,
    status,
    sending,
    agentTyping,
    sendMessage,
    sendSelection,
    sendVoice,
    confirmAddress,
    getInstantQuotes: getInstantQuotesCb,
    listPackageTypes: listPackageTypesCb,
    bookQuote: bookQuoteCb,
    selectQuote: selectQuoteCb,
    submitSenderPhone: submitSenderPhoneCb,
    emitTyping,
  };
}
