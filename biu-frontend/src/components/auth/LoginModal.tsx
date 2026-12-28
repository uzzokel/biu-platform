"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { AuthUser } from "@/components/auth/AuthProvider";
import { getDefaultRouteForRole, normalizeRole } from "@/lib/rbac";

interface Props {
  open: boolean;
  onClose: () => void;
  onSuccess: (token: string, user: AuthUser, redirectTo?: string) => void;
  onSwitchToRegister: () => void;
}

const RAW_API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";
const API_BASE = RAW_API_BASE.replace(/\/+$/, "");
const LOGIN_URL = API_BASE.endsWith("/api/v1")
  ? `${API_BASE}/auth/login`
  : `${API_BASE}/auth/login`;

function formatApiError(data: unknown, fallback: string): string {
  if (!data || typeof data !== "object") return fallback;
  const record = data as { detail?: unknown; message?: unknown };

  if (typeof record.detail === "string" && record.detail.trim()) {
    return record.detail;
  }

  if (Array.isArray(record.detail)) {
    const messages = record.detail.map((item) => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object") {
        const entry = item as { loc?: unknown; msg?: unknown };
        const loc = Array.isArray(entry.loc)
          ? entry.loc.filter((part) => part !== "body").join(".")
          : "";
        const msg = typeof entry.msg === "string" ? entry.msg : JSON.stringify(item);
        return loc ? `${loc}: ${msg}` : msg;
      }
      return String(item);
    });
    if (messages.length > 0) return messages.join("; ");
  }

  if (typeof record.message === "string" && record.message.trim()) {
    return record.message;
  }

  return fallback;
}

function normalizeAuthUser(value: unknown): AuthUser | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.role !== "string") return null;

  const canonicalRole = normalizeRole(candidate.role) ?? candidate.role.trim().toLowerCase();
  return {
    ...(candidate as AuthUser),
    role: canonicalRole,
  };
}

export function LoginModal({ open, onClose, onSuccess, onSwitchToRegister }: Props) {
  const [identifier, setIdentifier] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !loading) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, loading, onClose]);

  if (!open || typeof document === "undefined") return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;

    const trimmedIdentifier = identifier.trim();
    const trimmedPin = pin.trim();

    if (!trimmedIdentifier) {
      setError("Please enter your username or official email.");
      return;
    }
    if (!/^\d{6}$/.test(trimmedPin)) {
      setError("6-Digit PIN must contain exactly 6 digits.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await fetch(LOGIN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: trimmedIdentifier,
          password: trimmedPin,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(formatApiError(data, "Invalid credentials."));
        return;
      }

      const token = typeof data?.access_token === "string" ? data.access_token : "";
      const authUser = normalizeAuthUser(data?.user);
      if (!token || !authUser) {
        setError("Unexpected login response from server.");
        return;
      }

      const redirectTo = getDefaultRouteForRole(authUser.role);
      onSuccess(token, authUser, redirectTo);
      setIdentifier("");
      setPin("");
      onClose();
    } catch {
      setError("Unable to reach authentication service.");
    } finally {
      setLoading(false);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] overflow-y-auto bg-black/65 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div className="flex min-h-full items-center justify-center p-4 sm:p-6">
        <div className="my-auto max-h-[calc(100dvh-3rem)] w-full max-w-md overflow-y-auto rounded-xl bg-white p-6 text-slate-900 shadow-2xl">
          <div className="mb-4 flex items-center gap-3">
            <img
              src="/logofimit.jpg"
              alt="FMITI"
              className="h-10 w-10 rounded-md object-cover ring-1 ring-slate-200"
            />
            <div>
              <h2 id="login-modal-title" className="text-lg font-semibold text-slate-900">
                FMITI TIIU Sign In
              </h2>
              <p className="text-xs text-slate-500">
                Use your assigned username (e.g. DEP-LAG-001) or email
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3" noValidate>
            <div>
              <label htmlFor="login-identifier" className="mb-1 block text-xs font-medium text-slate-700">
                Username or Email
              </label>
              <input
                id="login-identifier"
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="DEP-LAG-001 or officer@fmiti.gov.ng"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="login-pin" className="mb-1 block text-xs font-medium text-slate-700">
                6-Digit PIN
              </label>
              <input
                id="login-pin"
                type="password"
                required
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                autoComplete="current-password"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="••••••"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tracking-widest focus:border-emerald-600 focus:outline-none"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between text-xs text-slate-600">
            <button
              type="button"
              onClick={onSwitchToRegister}
              className="font-medium text-emerald-700 hover:underline"
            >
              Request Officer Account
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="text-slate-500 hover:text-slate-800 disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}