"use client";

import React, { useState } from "react";
import { exportDepartmentKpisToExcel } from "@/services/kpiExcelExport";
import { useAuth } from "@/components/auth/AuthProvider";
import { getCapabilities, normalizeRole } from "@/lib/rbac";
import { DepartmentKPI } from "@/types/department";

const PAGE_SIZE = 10;

interface DepartmentKpiTableProps {
  items: DepartmentKPI[];
  onDeleteKpi?: (id: number) => Promise<void>;
}

export function DepartmentKpiTable({
  items,
  onDeleteKpi,
}: DepartmentKpiTableProps) {
  const { user } = useAuth();
  const caps = getCapabilities(normalizeRole(user?.role));
  const canDelete = caps.mutations === "all" && typeof onDeleteKpi === "function";
  const canExport = caps.exportPrint;

  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedItems = items.slice(startIndex, startIndex + PAGE_SIZE);

  const handleDelete = async (id: number) => {
    if (!canDelete) return;
    if (!canDelete || !onDeleteKpi) return;
    setDeleteError(null);
    setDeletingId(id);
    try {
      await onDeleteKpi(id);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Failed to delete KPI record."
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-s30-border p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-s30">
            Departmental KPI Register
          </h2>
          <span className="text-xs font-mono text-p60-muted">
            {items.length} records
          </span>
        </div>

        {canExport && (
          <button
            type="button"
            disabled={items.length === 0}
            onClick={() => exportDepartmentKpisToExcel(items)}
            className="px-3.5 py-1.5 text-xs font-medium text-s30 bg-s30-soft hover:bg-s30 hover:text-white border border-s30-border rounded-lg transition disabled:opacity-40 disabled:pointer-events-none"
          >
            Export Table (.xlsx)
          </button>
        )}
      </div>

      {deleteError && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3 rounded-xl">
          {deleteError}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs bg-white">
          <thead className="bg-s30-soft text-s30 uppercase font-semibold border-b border-s30-border">
            <tr>
              <th className="p-3">Department</th>
              <th className="p-3">KPI</th>
              <th className="p-3">Period</th>
              <th className="p-3 text-right">Baseline</th>
              <th className="p-3 text-right">Target</th>
              <th className="p-3 text-right">Achieved</th>
              <th className="p-3 text-right">Rate</th>
              {canDelete && <th className="p-3 text-center">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {paginatedItems.length === 0 ? (
              <tr>
                <td colSpan={canDelete ? 8 : 7} className="p-6 text-center text-slate-400">
                  No department KPIs recorded yet.
                </td>
              </tr>
            ) : (
              paginatedItems.map((row) => {
                const isDeleting = deletingId === row.id;
                return (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="p-3 font-semibold text-slate-900">
                      {row.department_name}
                    </td>
                    <td className="p-3 text-slate-700">{row.kpi_title}</td>
                    <td className="p-3 font-mono text-slate-600">
                      {row.reporting_period}
                    </td>
                    <td className="p-3 text-right font-mono text-slate-600">
                      {row.baseline_value ?? 0}
                    </td>
                    <td className="p-3 text-right font-mono">
                      {row.target_value}
                    </td>
                    <td className="p-3 text-right font-mono">
                      {row.achieved_value}
                    </td>
                    <td className="p-3 text-right font-mono font-bold text-emerald-700">
                      {row.achievement_rate}%
                    </td>
                    {canDelete && (
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => handleDelete(row.id)}
                          className="text-red-600 hover:underline font-medium disabled:opacity-40"
                        >
                          {isDeleting ? "Deleting..." : "Delete"}
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {items.length > PAGE_SIZE && (
        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-600">
          <span className="font-mono">
            Showing {startIndex + 1}–{Math.min(startIndex + PAGE_SIZE, items.length)} of{" "}
            {items.length} (Page {safePage} of {totalPages})
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
              className="px-3 py-1.5 rounded-lg border border-s30-border hover:bg-s30-soft disabled:opacity-40 font-medium"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
              className="px-3 py-1.5 rounded-lg border border-s30-border hover:bg-s30-soft disabled:opacity-40 font-medium"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}