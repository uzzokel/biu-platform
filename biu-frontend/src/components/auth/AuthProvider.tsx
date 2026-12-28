"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { normalizeRole } from "@/lib/rbac";

export type AuthUser = {
  username: string;
  email: string;
  full_name?: string;
  role: string;
  state?: string;
  permissions: string[];
};

type AuthContextValue = {
  token: string | null;
  user: AuthUser | null;
  hydrated: boolean;
  setSession: (token: string, user: AuthUser) => void;
  logout: () => void;
  hasPermission: (perm: string) => boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const TOKEN_KEY = "biu_auth_token";
const USER_KEY = "biu_auth_user";

const emptySubscribe = () => () => {};

function readStoredSession(): { token: string | null; user: AuthUser | null } {
  if (typeof window === "undefined") {
    return { token: null, user: null };
  }
  try {
    const savedToken = window.localStorage.getItem(TOKEN_KEY);
    const savedUser = window.localStorage.getItem(USER_KEY);
    if (!savedToken || !savedUser) {
      return { token: null, user: null };
    }
    return {
      token: savedToken,
      user: JSON.parse(savedUser) as AuthUser,
    };
  } catch {
    return { token: null, user: null };
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [session, setSessionState] = useState<{
    token: string | null;
    user: AuthUser | null;
  }>({ token: null, user: null });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSessionState(readStoredSession());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function setSession(nextToken: string, nextUser: AuthUser) {
    setSessionState({ token: nextToken, user: nextUser });
    try {
      window.localStorage.setItem(TOKEN_KEY, nextToken);
      window.localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    } catch {
      // ignore storage errors
    }
  }

  function logout() {
    setSessionState({ token: null, user: null });
    try {
      window.localStorage.removeItem(TOKEN_KEY);
      window.localStorage.removeItem(USER_KEY);
    } catch {
      // ignore storage errors
    }
  }

  function hasPermission(perm: string) {
    if (!hydrated || !session.user) return false;
    if (normalizeRole(session.user.role) === "superadmin") return true;
    return (
      Array.isArray(session.user.permissions) &&
      session.user.permissions.includes(perm)
    );
  }

  return (
    <AuthContext.Provider
      value={{
        token: session.token,
        user: session.user,
        hydrated,
        setSession,
        logout,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}