"use client";

import { useAuth } from "@/components/auth/AuthProvider";
import { getCapabilities, normalizeRole } from "@/lib/rbac";

export function useRbac() {
  const { user, hydrated } = useAuth();
  const role = hydrated ? normalizeRole(user?.role) : "unknown";
  const caps = getCapabilities(role);
  const isSuperadmin = hydrated && role === "superadmin";

  return {
    user,
    role,
    caps,
    hydrated,
    canCreate: hydrated && (caps.mutations === "all" || caps.mutations === "inputs"),
    canDelete: isSuperadmin && caps.mutations === "all",
    canExport: isSuperadmin && caps.exportPrint,
    canApproveUsers: isSuperadmin && caps.userApproval,
    canViewAnalytics: hydrated && caps.analyticsHub,
  };
}