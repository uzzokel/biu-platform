"use client";

import React, { useCallback, useEffect, useState } from "react";
import * as XLSX from "xlsx";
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

type CredentialHandoff = {
  id: number;
  full_name: string;
  official_email: string;
  role: string;
  username: string;
  email_dispatch: string;
};

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000/api/v1";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">")
    .replace(/"/g, "&quot;");
}

export function AdminApprovalsTable() {
  const { token, user } = useAuth();
  const caps = getCapabilities(normalizeRole(user?.role));
  const canApproveUsers = caps.userApproval;
  const canExportUsers = normalizeRole(user?.role) === "superadmin" && caps.exportPrint;

  const [rows, setRows] = useState<RegistrationRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("pending");
  const [loading, setLoading] = useState(false);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [actionId, setActionId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [handoff, setHandoff] = useState<CredentialHandoff | null>(null);
  const [copied, setCopied] = useState(false);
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

  async function handleBlock(id: number) {
    if (!token || !canApproveUsers) return;
    setActionId(id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE}/admin/registrations/${id}/block`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail ?? "Block failed");
        return;
      }
      setNotice(`Blocked registration #${id}`);
      await fetchRegistrations();
    } catch {
      setError("Network error while blocking user.");
    } finally {
      setActionId(null);
    }
  }

  async function handleDelete(id: number) {
    if (!token || !canApproveUsers) return;
    if (!window.confirm(`Permanently delete registration #${id} from the database?`)) return;
    setActionId(id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE}/admin/registrations/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail ?? "Delete failed");
        return;
      }
      setNotice(`Deleted registration #${id}`);
      await fetchRegistrations();
    } catch {
      setError("Network error while deleting user.");
    } finally {
      setActionId(null);
    }
  }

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
      setCopied(false);
      setHandoff({
        id: data.id ?? id,
        full_name: data.full_name ?? "",
        official_email: data.official_email ?? "",
        role: data.role ?? "",
        username: data.username ?? "",
        email_dispatch: data.email_dispatch ?? "manual_handoff",
      });
      await fetchRegistrations();
    } catch {
      setError("Network error approving registration");
    } finally {
      setApprovingId(null);
    }
  }

  function getExportRows(): RegistrationRecord[] {
    const approvedOnly = rows.filter((r) => r.status === "approved");
    return approvedOnly.length > 0 ? approvedOnly : rows;
  }

  function handleExportExcel() {
    if (!canExportUsers) return;
    const exportSource = getExportRows();
    if (exportSource.length === 0) {
      setError("No records available to export.");
      return;
    }

    const formatted = exportSource.map((r) => ({
      ID: r.id,
      "Full Name": r.full_name,
      Gender: r.gender,
      State: r.state,
      Designation: r.designation,
      "Title / Tier": r.title,
      Role: r.role,
      "Official Email": r.official_email,
      "Phone Number": r.phone_number,
      Username: r.username ?? "",
      Status: r.status,
      "Created At": r.created_at,
    }));

    const ws = XLSX.utils.json_to_sheet(formatted);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Approved Users");
    const stamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `biu_approved_users_${stamp}.xlsx`);
  }

  function handlePrintPdf() {
    if (!canExportUsers) return;
    const exportSource = getExportRows();
    if (exportSource.length === 0) {
      setError("No records available to print.");
      return;
    }

    const printWindow = window.open("", "_blank", "width=1000,height=720");
    if (!printWindow) {
      setError("Pop-up blocked. Please allow pop-ups to print/export PDF.");
      return;
    }

    const bodyRows = exportSource
      .map(
        (r) => `
          <tr>
            <td>${r.id}</td>
            <td>${escapeHtml(r.full_name)}</td>
            <td>${escapeHtml(r.title)}</td>
            <td>${escapeHtml(r.state)}</td>
            <td>${escapeHtml(r.official_email)}</td>
            <td>${escapeHtml(r.phone_number)}</td>
            <td>${escapeHtml(r.username ?? "—")}</td>
            <td>${escapeHtml(r.status)}</td>
          </tr>
        `
      )
      .join("");

    const html = `
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>BIU Approved Users Register</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; color: #0f172a; }
            h2 { margin: 0 0 6px; font-size: 18px; }
            p { margin: 0 0 14px; font-size: 12px; color: #475569; }
            table { width: 100%; border-collapse: collapse; font-size: 11px; }
            th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
            th { background: #f8fafc; font-weight: 600; }
            @media print { body { margin: 10px; } }
          </style>
        </head>
        <body>
          <h2>BIU Approved Users Register</h2>
          <p>Generated: ${escapeHtml(new Date().toLocaleString())} · Records: ${exportSource.length}</p>
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Title / Tier</th>
                <th>State</th>
                <th>Official Email</th>
                <th>Phone</th>
                <th>Username</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>${bodyRows}</tbody>
          </table>
          <script>window.onload = () => { window.focus(); window.print(); };</script>
        </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  }

  async function handleCopyHandoff() {
    if (!handoff) return;
    const summary = [
      `BIU Approved Account (#${handoff.id})`,
      `Name: ${handoff.full_name || "?"}`,
      `Email: ${handoff.official_email || "?"}`,
      `Role: ${handoff.role || "?"}`,
      `Username: ${handoff.username}`,
      `Email Dispatch: ${handoff.email_dispatch}`,
      "Password: Set by officer during registration (not stored in plaintext; use reset flow if forgotten).",
    ].join("\n");
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
    } catch {
      setError("Clipboard copy failed. Copy the username and details manually.");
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
          <p className="text-xs text-slate-500">
            Approve pending officers to generate unique IDs. Switch filter to Approved to export records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border px-3 py-1.5 text-xs"
          >
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="blocked">Blocked</option>
            <option value="">All</option>
          </select>
          <button
            type="button"
            onClick={() => void fetchRegistrations()}
            className="rounded-lg border px-3 py-1.5 text-xs hover:bg-slate-50"
          >
            Refresh
          </button>
          {canExportUsers && (
            <>
              <button
                type="button"
                onClick={handleExportExcel}
                className="rounded-lg border border-emerald-700 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-100"
              >
                Export Excel
              </button>
              <button
                type="button"
                onClick={handlePrintPdf}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-900"
              >
                Print / PDF
              </button>
            </>
          )}
        </div>
      </div>

      {error && <p className="rounded bg-red-50 p-2.5 text-xs text-red-700">{error}</p>}
      {notice && <p className="rounded bg-emerald-50 p-2.5 text-xs text-emerald-800">{notice}</p>}
      {handoff && (
        <div className="rounded-lg border border-amber-300 bg-amber-50/90 p-3.5 text-xs text-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-amber-950">One-Time Credential Handoff</p>
              <p className="text-[11px] text-amber-900">
                SMTP may be queued or unavailable; share these account details securely and dismiss after handoff.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyHandoff()}
                className="rounded border border-amber-700 bg-white px-2.5 py-1 font-medium text-amber-950 hover:bg-amber-100"
              >
                {copied ? "Copied" : "Copy Details"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setHandoff(null);
                  setCopied(false);
                }}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 text-slate-700 hover:bg-slate-100"
              >
                Dismiss
              </button>
            </div>
          </div>
          <dl className="mt-2.5 grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-3">
            <div>
              <dt className="text-[10px] uppercase tracking-wide text-slate-500">Officer</dt>
              <dd className="font-medium">{handoff.full_name || "?"}</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-wide text-slate-500">Official Email</dt>
              <dd>{handoff.official_email || "?"}</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-wide text-slate-500">Username</dt>
              <dd className="font-mono font-semibold text-emerald-900">{handoff.username}</dd>
            </div>
          </dl>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b bg-slate-50 text-slate-600">
              <th className="p-2.5">Name</th>
              <th className="p-2.5">Title / Tier</th>
              <th className="p-2.5">State</th>
              <th className="p-2.5">Official Email</th>
              <th className="p-2.5">Phone</th>
              <th className="p-2.5">Username</th>
              <th className="p-2.5">Status</th>
              <th className="p-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="p-4 text-center text-slate-500">
                  Loading...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-4 text-center text-slate-500">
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
                  <td className="p-2.5">{r.phone_number}</td>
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
                      <span className="text-slate-400">{String(r.status) === "blocked" ? "Blocked" : "Approved"}</span>
                    )}
                    {r.status !== "blocked" && (
                      <button
                        type="button"
                        disabled={actionId === r.id}
                        onClick={() => void handleBlock(r.id)}
                        className="ml-2 rounded border border-amber-700 px-2.5 py-1 text-amber-900 hover:bg-amber-50 disabled:opacity-60"
                      >
                        Block
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={actionId === r.id}
                      onClick={() => void handleDelete(r.id)}
                      className="ml-2 rounded border border-rose-700 px-2.5 py-1 text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                    >
                      Delete
                    </button>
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
