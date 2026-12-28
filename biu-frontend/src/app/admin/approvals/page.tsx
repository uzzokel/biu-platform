"use client";

import React from "react";
import { ModuleNav } from "@/components/shared/ModuleNav";
import { AdminApprovalsTable } from "@/components/auth/AdminApprovalsTable";
import { PermissionGuard } from "@/components/auth/PermissionGuard";

export default function AdminApprovalsPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 pt-4">
        <ModuleNav />
      </div>
      <main className="mx-auto max-w-6xl p-6">
        <PermissionGuard
          permission="admin:approve"
          fallback={
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
              Restricted area: Superadmin approval privileges are required.
            </div>
          }
        >
          <AdminApprovalsTable />
        </PermissionGuard>
      </main>
    </div>
  );
}
