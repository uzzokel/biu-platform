"use client";
import { useRbac } from "@/hooks/useRbac";
import React, { useState } from "react";
import { exportOdkSubmissionsToExcel } from "@/services/fieldOdkExcelExport";
import { OdkFormDefinition, OdkSubmission } from "@/types/fieldOdk";
import { useAuth } from "@/components/auth/AuthProvider";
import { getCapabilities, normalizeRole } from "@/lib/rbac";

const PAGE_SIZE = 10;

interface FieldOdkTableProps {
  items: OdkSubmission[];
  forms: OdkFormDefinition[];
  selectedFormId: string;
  selectedPeriod: string;
  onFilterChange: (formId: string, reportingPeriod: string) => void;
  onDeleteSubmission: (id: number) => Promise<void>;
}

export function FieldOdkTable({
  items,
  forms,
  selectedFormId,
  selectedPeriod,
  onFilterChange,
  onDeleteSubmission,
}: FieldOdkTableProps) {
  const { user: __rbacUser } = useAuth();
  const __rbacCaps = getCapabilities(normalizeRole(__rbacUser?.role));
  const canDelete = __rbacCaps.mutations === "all";
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [activeRow, setActiveRow] = useState<OdkSubmission | null>(null);
  const { canExport } = useRbac();
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedItems = items.slice(startIndex, startIndex + PAGE_SIZE);

  const handleDelete = async (id: number) => {
    if (!canDelete) return;
    setDeletingId(id);
    try {
      await onDeleteSubmission(id);
      if (activeRow?.id === id) setActiveRow(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-p60-border p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-p60-ink">
            Unified ODK Submissions Register
          </h2>
          <span className="text-xs font-mono text-p60-muted">
            {items.length} matching records
          </span>
        </div>

        {canExport && (
        <button
          type="button"
          disabled={items.length === 0}
          onClick={() => exportOdkSubmissionsToExcel(items)}
          className="px-3.5 py-1.5 text-xs font-medium text-white bg-s30 hover:opacity-90 rounded-lg transition disabled:opacity-40 disabled:pointer-events-none"
        >
          Export Table (.xlsx)
        </button>
        )}
      </div>

      {/* Filter by Survey ID and Survey Period */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-p60-bg p-3 rounded-xl border border-p60-border">
        <div>
          <label className="block text-[11px] font-semibold text-p60-ink mb-1">
            Filter by Survey ID
          </label>
          <select
            value={selectedFormId}
            onChange={(e) => {
              setCurrentPage(1);
              onFilterChange(e.target.value, selectedPeriod);
            }}
            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
          >
            <option value="">All Surveys</option>
            {forms.map((f) => (
              <option key={f.form_id} value={f.form_id}>
                {f.form_id} ({f.title})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-p60-ink mb-1">
            Filter by Survey Period
          </label>
          <input
            type="text"
            value={selectedPeriod}
            onChange={(e) => {
              setCurrentPage(1);
              onFilterChange(selectedFormId, e.target.value);
            }}
            placeholder="e.g., 2026-Q1 or 2026-12"
            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
          />
        </div>

        <div className="flex items-end">
          <button
            type="button"
            onClick={() => {
              setCurrentPage(1);
              onFilterChange("", "");
            }}
            className="px-3 py-1.5 text-xs font-medium text-p60-ink bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition"
          >
            Reset Filters
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs bg-white">
          <thead className="bg-p60-bg text-p60-ink uppercase font-semibold border-b border-p60-border">
            <tr>
              <th className="p-3">Survey ID</th>
              <th className="p-3">Period</th>
              <th className="p-3">Location</th>
              <th className="p-3">Enumerator</th>
              <th className="p-3 text-right">Questions</th>
              <th className="p-3 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {paginatedItems.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-slate-400">
                  No ODK mobile submissions match the current filter.
                </td>
              </tr>
            ) : (
              paginatedItems.map((row) => {
                const questionCount = Object.keys(row.survey_answers ?? {}).length;
                const isDeleting = deletingId === row.id;
                return (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="p-3 font-mono font-semibold text-s30">
                      {row.form_id}
                    </td>
                    <td className="p-3 font-mono text-slate-700">
                      {row.reporting_period}
                    </td>
                    <td className="p-3 text-slate-700">
                      {row.location_label || "—"}
                    </td>
                    <td className="p-3 text-slate-600">
                      {row.enumerator_id || "—"}
                    </td>
                    <td className="p-3 text-right font-mono text-slate-700">
                      {questionCount}
                    </td>
                    <td className="p-3 text-center space-x-3">
                      <button
                        type="button"
                        onClick={() => setActiveRow(row)}
                        className="text-s30 hover:underline font-medium"
                      >
                        View
                      </button>
                      {canDelete && (
<button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => handleDelete(row.id)}
                        className="text-red-600 hover:underline font-medium disabled:opacity-40"
                      >
                        {isDeleting ? "Deleting..." : "Delete"}
                      </button>
                      )}
                    </td>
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
              className="px-3 py-1.5 rounded-lg border border-p60-border hover:bg-p60-bg disabled:opacity-40 font-medium"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
              className="px-3 py-1.5 rounded-lg border border-p60-border hover:bg-p60-bg disabled:opacity-40 font-medium"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Detail view for all 30+ survey answers */}
      {activeRow && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-p60-border max-w-2xl w-full max-h-[80vh] overflow-y-auto p-6 shadow-lg space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-p60-ink">
                  {activeRow.survey_title}
                </h3>
                <p className="text-xs font-mono text-p60-muted">
                  Survey ID: {activeRow.form_id} · Period: {activeRow.reporting_period} ·{" "}
                  {activeRow.instance_id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveRow(null)}
                className="px-3 py-1 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-50"
              >
                Close
              </button>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {Object.entries(activeRow.survey_answers ?? {}).map(
                ([key, value]) => (
                  <div
                    key={key}
                    className="p-3 rounded-xl bg-p60-bg border border-p60-border"
                  >
                    <dt className="font-mono text-[11px] text-p60-muted">
                      {key}
                    </dt>
                    <dd className="font-medium text-p60-ink mt-0.5 break-words">
                      {value === null || value === undefined || value === ""
                        ? "—"
                        : typeof value === "object"
                        ? JSON.stringify(value)
                        : String(value)}
                    </dd>
                  </div>
                )
              )}
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}