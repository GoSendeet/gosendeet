const TOKEN_KEY = "sendeet_webchat_token";

export function readStoredToken(): string | undefined {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

export function storeToken(token: string) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Private browsing or storage disabled: the session still works for this
    // page view, it just won't resume after a reload.
  }
}

// Peeks at a token's own "linked" claim without verifying its signature —
// fine here, since this only decides whether to skip a redundant link
// attempt, never anything security-sensitive (the server re-verifies on
// every request regardless).
export function isTokenLinked(token: string): boolean {
  try {
    const [body] = token.split(".");
    if (!body) return false;
    const base64 = body.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded));
    return Boolean(payload?.linked);
  } catch {
    return false;
  }
}

// Called on logout: a linked webchat session must not keep acting as this
// account once the person has signed out of the website, even though the
// chat's own token would otherwise stay valid until its capped expiry.
// Dropping it here means the next chat open starts a brand new, anonymous
// guest session instead of resuming the now-stale linked one.
export function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Same as above: nothing to clean up if storage was never usable.
  }
}
