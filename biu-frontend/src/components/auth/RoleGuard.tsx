"use client";

import React from "react";
import Link from "next/link";
import { useAuth } from "./AuthProvider";
import { getCapabilities, getDefaultRouteForRole, normalizeRole } from "@/lib/rbac";

type GuardFeature =
  | "deptSpace"
  | "parastatalSpace"
  | "odkSpace"
  | "analyticsHub"
  | "userApproval";

interface RoleGuardProps {
  feature: GuardFeature;
  children: React.ReactNode;
}

export function RoleGuard({ feature, children }: RoleGuardProps) {
  const { user } = useAuth();
  const role = normalizeRole(user?.role);
  const caps = getCapabilities(role);

  const allowed = (() => {
    switch (feature) {
      case "userApproval":
        return caps.userApproval;
      case "analyticsHub":
        return caps.analyticsHub;
      case "deptSpace":
        return caps.deptSpace !== "none";
      case "parastatalSpace":
        return caps.parastatalSpace !== "none";
      case "odkSpace":
        return caps.odkSpace !== "none";
    }
  })();

  if (!user) {
    return (
      <div className="mx-auto my-10 max-w-xl rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-700 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Sign in required</h2>
        <p className="mt-1 text-slate-600">Please sign in from the header to access this workspace.</p>
        <Link href="/" className="mt-4 inline-block rounded-lg bg-emerald-800 px-4 py-2 text-xs font-medium text-white">
          Return to Homepage
        </Link>
      </div>
    );
  }

  if (!allowed) {
    const fallbackRoute = getDefaultRouteForRole(role);
    return (
      <div className="mx-auto my-10 max-w-xl rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        <h2 className="text-base font-semibold">Restricted for {role ?? user.role}</h2>
        <p className="mt-1">Your role does not have access to this module.</p>
        <Link
          href={fallbackRoute}
          className="mt-4 inline-block rounded-lg border border-amber-800/30 bg-white px-4 py-2 text-xs font-medium text-amber-950"
        >
          Go to Allowed Workspace
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}