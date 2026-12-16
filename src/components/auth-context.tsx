"use client";

import { createContext, useContext } from "react";
import type { AuthCredentials, PublicUser } from "@/types/api";

export type AuthContextValue = {
  user: PublicUser | null;
  loading: boolean;
  openAuth: () => void;
  closeAuth: () => void;
  refresh: () => Promise<void>;
  register: (credentials: AuthCredentials) => Promise<PublicUser>;
  login: (credentials: AuthCredentials) => Promise<PublicUser>;
  logout: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>.");
  return value;
}
