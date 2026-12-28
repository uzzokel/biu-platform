"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";
import { getCapabilities, normalizeRole } from "@/lib/rbac";

type RegistrationRecord = {
  id: number;
  full_name: string;
  gender: string;
  state: string;
  designation: string;
  title: string;
  role: string;
  official_email: string;
  phone_number: string;
  username: string | null;
  status: string;
  created_at: string;
};

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000/api/v1";

export function AdminApprovalsTable() {
  const { token, user } = useAuth();
  const canApproveUsers = getCapabilities(normalizeRole(user?.role)).userApproval;

  const [rows, setRows] = useState<RegistrationRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("pending");
  const [loading, setLoading] = useState(false);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchRegistrations = useCallback(
    async (isActive?: () => boolean) => {
      if (!token || !canApproveUsers) return;
      const canUpdate = () => (isActive ? isActive() : true);

      await Promise.resolve();
      if (!canUpdate()) return;

      setLoading(true);
      setError(null);
      try {
        const qs = statusFilter ? `?status_filter=${encodeURIComponent(statusFilter)}` : "";
        const res = await fetch(`${API_BASE}/admin/registrations${qs}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (!canUpdate()) return;
        if (!res.ok) {
          setError(data.detail ?? "Failed to load registrations");
          return;
        }
        setRows(data);
      } catch {
        if (!canUpdate()) return;
        setError("Network error loading registrations");
      } finally {
        if (canUpdate()) setLoading(false);
      }
    },
    [token, canApproveUsers, statusFilter]
  );

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void fetchRegistrations(() => active);
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [fetchRegistrations]);

  async function handleApprove(id: number) {
    if (!token || !canApproveUsers) return;
    setApprovingId(id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE}/admin/registrations/${id}/approve`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail ?? "Approval failed");
        return;
      }
      setNotice(`Approved #${id} -> assigned username ${data.username} (${data.email_dispatch})`);
      await fetchRegistrations();
    } catch {
      setError("Network error approving registration");
    } finally {
      setApprovingId(null);
    }
  }

  if (!canApproveUsers) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        Superadmin access is required to view registration approvals.
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-xl border bg-white p-5 text-slate-900 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">Officer Registration Approvals</h3>
          <p className="text-xs text-slate-500">Approve pending officers to generate unique IDs and queue credentials</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border px-3 py-1.5 text-xs"
          >
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="">All</option>
          </select>
          <button
            type="button"
            onClick={() => void fetchRegistrations()}
            className="rounded-lg border px-3 py-1.5 text-xs hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>
      </div>

      {error && <p className="rounded bg-red-50 p-2.5 text-xs text-red-700">{error}</p>}
      {notice && <p className="rounded bg-emerald-50 p-2.5 text-xs text-emerald-800">{notice}</p>}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b bg-slate-50 text-slate-600">
              <th className="p-2.5">Name</th>
              <th className="p-2.5">Title / Tier</th>
              <th className="p-2.5">State</th>
              <th className="p-2.5">Official Email</th>
              <th className="p-2.5">Username</th>
              <th className="p-2.5">Status</th>
              <th className="p-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="p-4 text-center text-slate-500">
                  Loading...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-4 text-center text-slate-500">
                  No registrations in this view.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="border-b last:border-0">
                  <td className="p-2.5 font-medium">{r.full_name}</td>
                  <td className="p-2.5">{r.title}</td>
                  <td className="p-2.5">{r.state}</td>
                  <td className="p-2.5">{r.official_email}</td>
                  <td className="p-2.5 font-mono">{r.username ?? "—"}</td>
                  <td className="p-2.5 capitalize">{r.status}</td>
                  <td className="p-2.5 text-right">
                    {r.status !== "approved" ? (
                      <button
                        type="button"
                        disabled={approvingId === r.id}
                        onClick={() => void handleApprove(r.id)}
                        className="rounded bg-emerald-800 px-3 py-1.5 font-medium text-white hover:bg-emerald-900 disabled:opacity-60"
                      >
                        {approvingId === r.id ? "Approving..." : "Approve"}
                      </button>
                    ) : (
                      <span className="text-slate-400">Approved</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}