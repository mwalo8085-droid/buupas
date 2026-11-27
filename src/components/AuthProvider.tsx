"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { authApi, isApiError } from "@/lib/api";
import type { OtpChallenge, PublicUser } from "@/types/api";
import { AuthContext, type AuthContextValue } from "@/components/auth-context";
import ManageAccountModal from "@/components/ManageAccountModal";

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setUser(await authApi.me());
    } catch (error) {
      if (!isApiError(error) || error.status !== 401) {
        // Transient failures should not sign the visitor out.
        return;
      }
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    authApi
      .me()
      .then((current) => {
        if (active) setUser(current);
      })
      .catch(() => {
        // A missing session is the normal signed-out state.
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const requestOtp = useCallback(async (identifier: string): Promise<OtpChallenge> => {
    return authApi.requestOtp(identifier);
  }, []);

  const verifyOtp = useCallback(async (challengeId: string, code: string): Promise<PublicUser> => {
    const session = await authApi.verifyOtp(challengeId, code);
    setUser(session.user);
    return session.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      openAuth: () => setOpen(true),
      closeAuth: () => setOpen(false),
      refresh,
      requestOtp,
      verifyOtp,
      logout,
    }),
    [user, loading, refresh, requestOtp, verifyOtp, logout],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      {open && <ManageAccountModal open onClose={() => setOpen(false)} />}
    </AuthContext.Provider>
  );
}
