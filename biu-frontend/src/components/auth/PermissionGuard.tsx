"use client";

import React from "react";
import { useAuth } from "./AuthProvider";

type Props = {
  permission: string;
  children: React.ReactNode;
  fallback?: React.ReactNode;
};

export function PermissionGuard({ permission, children, fallback = null }: Props) {
  const { hasPermission } = useAuth();
  if (!hasPermission(permission)) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}
