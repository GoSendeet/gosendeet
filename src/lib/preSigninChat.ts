// Set right before navigating away from the chat widget to sign up or sign
// in (there's no in-page modal for this today — it's a full navigation), so
// that once auth succeeds we know to land back at the chat interface instead
// of the usual post-auth destination.
const CHAT_RETURN_KEY = "preSigninChatReturn";

export const markChatReturnPending = () => {
  try {
    sessionStorage.setItem(CHAT_RETURN_KEY, "1");
  } catch {
    // Private browsing or storage disabled: worst case, auth just lands on
    // the normal post-auth page instead of back at chat.
  }
};

export const consumeChatReturnPending = (): boolean => {
  try {
    const pending = sessionStorage.getItem(CHAT_RETURN_KEY) === "1";
    sessionStorage.removeItem(CHAT_RETURN_KEY);
    return pending;
  } catch {
    return false;
  }
};
