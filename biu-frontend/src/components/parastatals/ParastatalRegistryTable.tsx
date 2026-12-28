"use client";
import { useRbac } from "@/hooks/useRbac";

import React, { useState } from "react";
import {
  FmitiAgency,
  NIGERIAN_STATES,
  ParastatalRecord,
} from "@/types/parastatal";

interface ParastatalRegistryTableProps {
  agency: FmitiAgency;
  records: ParastatalRecord[];
  loading: boolean;
  searchQuery: string;
  filterState: string;
  filterSector: string;
  filterYear: string;
  onSearchQueryChange: (val: string) => void;
  onFilterStateChange: (val: string) => void;
  onFilterSectorChange: (val: string) => void;
  onFilterYearChange: (val: string) => void;
  onApplyFilters: (e: React.FormEvent) => void;
  onDeleteRecord: (id: number) => Promise<void>;
}

const PAGE_SIZE = 10;

export function ParastatalRegistryTable({
  agency,
  records,
  loading,
  searchQuery,
  filterState,
  filterSector,
  filterYear,
  onSearchQueryChange,
  onFilterStateChange,
  onFilterSectorChange,
  onFilterYearChange,
  onApplyFilters,
  onDeleteRecord,
}: ParastatalRegistryTableProps) {
  const { canDelete } = useRbac();
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(records.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const paginatedRecords = records.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleDelete = async (id: number) => {
    if (!canDelete) return;
    setDeleteError(null);
    setDeletingId(id);
    try {
      await onDeleteRecord(id);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Failed to delete record."
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-900">
          {agency.name} Register
        </h2>
        <span className="text-xs font-mono text-slate-500">
          {records.length} records
        </span>
      </div>

      {/* Filter Toolbar */}
      <form
        onSubmit={onApplyFilters}
        className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex flex-wrap gap-2.5"
      >
        <input
          type="text"
          placeholder="Search company, reg. no., KRA or KPI..."
          value={searchQuery}
          onChange={(e) => onSearchQueryChange(e.target.value)}
          className="flex-1 min-w-[180px] bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
        />

        <input
          type="text"
          placeholder="Year (e.g. 2026)"
          value={filterYear === "ALL" ? "" : filterYear}
          onChange={(e) => onFilterYearChange(e.target.value.trim() || "ALL")}
          className="w-28 bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-mono"
        />

        <select
          value={filterState}
          onChange={(e) => onFilterStateChange(e.target.value)}
          className="bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
        >
          <option value="ALL">All 36 States & FCT</option>
          {NIGERIAN_STATES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          value={filterSector}
          onChange={(e) => onFilterSectorChange(e.target.value)}
          className="bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
        >
          <option value="ALL">All Sectors</option>
          <option value="Manufacturing">Manufacturing</option>
          <option value="Agriculture">Agriculture</option>
          <option value="ICT">ICT & Tech</option>
          <option value="Export">Export</option>
        </select>

        <button
          type="submit"
          className="bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-4 py-1.5 rounded-lg transition"
        >
          Filter
        </button>
      </form>

      {deleteError && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3 rounded-xl">
          {deleteError}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
            <tr>
              <th className="p-3">Company Name</th>
              <th className="p-3">Reg. Number</th>
              <th className="p-3">Reg. Date</th>
              <th className="p-3">State / Sector</th>
              <th className="p-3">Key Result Area</th>
              <th className="p-3">KPI</th>
              <th className="p-3">Period</th>
              <th className="p-3 text-right">Baseline</th>
              <th className="p-3 text-right">Target</th>
              <th className="p-3 text-right">Achieved</th>
              <th className="p-3 text-right">Rate</th>
              <th className="p-3">Agency / Extra Info</th>
              <th className="p-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={13} className="p-6 text-center text-slate-400">
                  Loading records...
                </td>
              </tr>
            ) : paginatedRecords.length === 0 ? (
              <tr>
                <td colSpan={13} className="p-6 text-center text-slate-400">
                  No parastatal records found.
                </td>
              </tr>
            ) : (
              paginatedRecords.map((row) => {
                const isDeleting = deletingId === row.id;
                const customEntries = Object.entries(row.extra_payload || {});
                return (
                  <tr key={row.id} className="hover:bg-slate-50 align-top">
                    <td className="p-3 font-semibold text-slate-900">
                      {row.company_name}
                    </td>
                    <td className="p-3 font-mono text-slate-700">
                      {row.registration_number}
                    </td>
                    <td className="p-3 font-mono text-slate-600 whitespace-nowrap">
                      {row.registration_date || "—"}
                    </td>
                    <td className="p-3 text-slate-700">
                      <span className="font-medium">{row.state}</span>
                      <span className="block text-[11px] text-slate-500">
                        {row.sector}
                      </span>
                    </td>
                    <td className="p-3 text-slate-700">
                      <span className="font-medium">{row.key_result_area}</span>
                      <span className="block text-[11px] text-slate-500">
                        {row.objective}
                      </span>
                    </td>
                    <td className="p-3 text-slate-800">{row.kpi_title}</td>
                    <td className="p-3 font-mono text-slate-600 whitespace-nowrap">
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
                    <td className="p-3 text-[11px] text-slate-600 space-y-0.5">
                      {agency.code === "cac" && (
                        <>
                          <div>{row.legal_status}</div>
                          <div className="font-mono">
                            ₦{row.share_capital?.toLocaleString()}
                          </div>
                        </>
                      )}
                      {agency.code === "boi" && (
                        <>
                          <div className="font-mono font-semibold text-slate-800">
                            ₦{row.loan_amount?.toLocaleString()}
                          </div>
                          <div>
                            {row.disbursement_status} ({row.active_status})
                          </div>
                        </>
                      )}
                      {agency.code !== "cac" &&
                        agency.code !== "boi" &&
                        row.commodity_or_product && (
                          <div>
                            {row.commodity_or_product} ({row.cert_or_license_status})
                          </div>
                        )}
                      {customEntries.map(([k, v], idx) => (
                        <div key={idx}>
                          <strong>{k}:</strong> {String(v)}
                        </div>
                      ))}
                    </td>
                    <td className="p-3 text-center">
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

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
          <span>
            Page {safePage} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={safePage === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-300 disabled:opacity-40 hover:bg-slate-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={safePage === totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-300 disabled:opacity-40 hover:bg-slate-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}