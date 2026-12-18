"use client";

import { useEffect } from "react";

type DebugUser = { username: string; email: string; bio: string | null; image: string | null };

declare global {
  interface Window {
    __conduit_debug__?: {
      getToken(): string | null;
      getAuthState(): "authenticated" | "unauthenticated" | "unavailable" | "loading";
      getCurrentUser(): (DebugUser & { token: string }) | null;
    };
  }
}

/**
 * Exposes `window.__conduit_debug__`. The JWT lives in an httpOnly cookie and is never
 * handed to browser scripts, so `getToken()` returns null and `token` is empty.
 */
export function DebugBridge({ user }: { user: DebugUser | null }) {
  useEffect(() => {
    window.__conduit_debug__ = {
      getToken: () => null,
      getAuthState: () => (user ? "authenticated" : "unauthenticated"),
      getCurrentUser: () => (user ? { ...user, token: "" } : null),
    };
  }, [user]);
  return null;
}
