import { api } from "@/services/axios";
import { linkSession } from "./client";
import { readStoredToken, storeToken } from "./sessionToken";

interface LinkTokenMintResponse {
  success: boolean;
  message: string;
  data: { code: string; sessionExpiresAt: string };
}

// Called once, right after a chat-initiated sign-in/sign-up completes: folds
// whatever guest webchat conversation this browser was having into the
// account that just signed in, so the AI and staff inbox both see it as the
// same (now-identified) customer. Best-effort — if it fails, the guest
// conversation keeps working, just not yet linked; nothing here is user
// visible on failure, since this isn't the kind of error that is up to the
// customer to do anything about.
export async function linkGuestChatToAccount(): Promise<void> {
  const existingToken = readStoredToken();
  if (!existingToken) return;

  try {
    const { data } = await api.post<LinkTokenMintResponse>(
      "/auth/link-token",
      {},
    );
    const code = data?.data?.code;
    if (!code) return;

    const session = await linkSession(code, existingToken);
    storeToken(session.token);
  } catch (error) {
    console.error("Unable to link guest chat session to account:", error);
  }
}
