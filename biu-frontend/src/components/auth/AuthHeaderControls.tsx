"use client";

import React, { Component, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { LoginModal } from "./LoginModal";
import { RegisterModal } from "./RegisterModal";
import { getCapabilities, getDefaultRouteForRole, normalizeRole } from "@/lib/rbac";

type Props = {
  onOpenAdminDashboard?: () => void;
};

type BoundaryState = {
  hasError: boolean;
  message: string;
};

class AuthModalBoundary extends Component<{ children: React.ReactNode }, BoundaryState> {
  state: BoundaryState = { hasError: false, message: "" };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === "string"
          ? error
          : "Authentication dialog error.";
    return { hasError: true, message };
  }

  componentDidCatch(error: unknown) {
    console.error("Auth modal boundary caught error:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="fixed right-4 bottom-4 z-[10000] max-w-sm rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 shadow-lg"
        >
          <div className="font-semibold">Authentication UI error</div>
          <div className="mt-1 break-words">{this.state.message}</div>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: "" })}
            className="mt-2 rounded border border-red-300 bg-white px-2.5 py-1 text-[11px] font-medium text-red-800 hover:bg-red-100"
          >
            Dismiss
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function AuthHeaderControls({ onOpenAdminDashboard }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, setSession, logout } = useAuth();
  const [loginOpen, setLoginOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);

  const roleKey = normalizeRole(user?.role);
  const caps = getCapabilities(roleKey);

  function handleLogout() {
    setLoginOpen(false);
    setRegisterOpen(false);
    logout();
    if (pathname && pathname !== "/") {
      router.push("/");
    }
  }

  function openWorkspace(href: string) {
    if (href === "/admin/approvals" && onOpenAdminDashboard) {
      onOpenAdminDashboard();
      return;
    }
    router.push(href);
  }

  return (
    <>
      {!user ? (
        <button
          type="button"
          onClick={() => setLoginOpen(true)}
          className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-900"
        >
          Login
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span className="hidden text-xs text-slate-600 sm:inline">
            {String(user.username ?? "Account")} ({String(roleKey ?? user.role ?? "user")})
          </span>

          {caps.userApproval && (
            <button
              type="button"
              onClick={() => openWorkspace("/admin/approvals")}
              className="rounded-lg border border-emerald-800 px-3 py-2 text-xs font-medium text-emerald-900 hover:bg-emerald-50"
            >
              Admin Dashboard
            </button>
          )}

          {roleKey === "department_officer" && (
            <button
              type="button"
              onClick={() => openWorkspace("/departments")}
              className="rounded-lg border border-emerald-800 px-3 py-2 text-xs font-medium text-emerald-900 hover:bg-emerald-50"
            >
              Department Space
            </button>
          )}

          {roleKey === "parastatal_officer" && (
            <button
              type="button"
              onClick={() => openWorkspace("/parastatals")}
              className="rounded-lg border border-emerald-800 px-3 py-2 text-xs font-medium text-emerald-900 hover:bg-emerald-50"
            >
              Parastatal Space
            </button>
          )}

          {roleKey === "field_officer" && (
            <button
              type="button"
              onClick={() => openWorkspace("/field-odk")}
              className="rounded-lg border border-emerald-800 px-3 py-2 text-xs font-medium text-emerald-900 hover:bg-emerald-50"
            >
              ODK Space
            </button>
          )}

          {roleKey === "admin1" && (
            <button
              type="button"
              onClick={() => openWorkspace("/analytics")}
              className="rounded-lg border border-emerald-800 px-3 py-2 text-xs font-medium text-emerald-900 hover:bg-emerald-50"
            >
              Analytics Hub
            </button>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border px-3 py-2 text-xs text-slate-700 hover:bg-slate-50"
          >
            Logout
          </button>
        </div>
      )}

      <AuthModalBoundary>
        <LoginModal
          open={loginOpen}
          onClose={() => setLoginOpen(false)}
          onSuccess={(token, authUser, redirectTo) => {
            setSession(token, authUser);
            setLoginOpen(false);
            const target = redirectTo ?? getDefaultRouteForRole(authUser.role);
            if (target && target !== pathname) {
              router.push(target);
            }
          }}
          onSwitchToRegister={() => {
            setLoginOpen(false);
            setRegisterOpen(true);
          }}
        />

        <RegisterModal
          open={registerOpen}
          onClose={() => setRegisterOpen(false)}
          onSwitchToLogin={() => {
            setRegisterOpen(false);
            setLoginOpen(true);
          }}
        />
      </AuthModalBoundary>
    </>
  );
}