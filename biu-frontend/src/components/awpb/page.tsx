"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AwppbCharts } from "@/components/awpb/AwppbCharts";
import { AwppbConstructionForm } from "@/components/awpb/AwppbConstructionForm";
import { AWPB_CURRENCIES, generateActivityCode } from "@/constants/awpbOptions";
import {
  createWorkplanItem,
  deleteWorkplanItem,
  exportAwppbConstructionPdf,
  exportAwppbExcel,
  exportAwppbPerformancePdf,
  fetchAwppbAnalysis,
  fetchPerformanceRows,
  fetchWorkplanItems,
  updateWorkplanItem,
  upsertPerformanceEntry,
} from "@/services/awpbApi";
import type {
  AwppbAnalysisResponse,
  AwppbFilters,
  AwppbPerformanceRow,
  AwppbWorkplanCreateInput,
  AwppbWorkplanItem,
  RagStatus,
} from "@/types/awpb";
import { useAuth } from "@/components/auth/AuthProvider";
import { useRbac } from "@/hooks/useRbac";
import { getCapabilities, normalizeRole } from "@/lib/rbac";

type ActiveTab = "construction" | "performance" | "analysis";

type AwpbFormState = AwppbWorkplanCreateInput & {
  output?: string;
};

const MODULE_LINKS = [
  { href: "/", label: "Overview" },
  { href: "/awpb", label: "AWPB" },
  { href: "/parastatals", label: "Parastatals" },
  { href: "/beneficiaries", label: "Beneficiaries" },
  { href: "/field-odk", label: "Field ODK" },
] as const;

function createEmptyForm(
  period = "Qt1-2026",
  activityCode = ""
): AwpbFormState {
  return {
    activity_code: activityCode,
    component_department: "Project Management",
    category: "Civil Works",
    state_hq: "HQ",
    currency: "NGN",
    description: "",
    unit_cost: 0,
    quantity: 0,
    period,
    responsible_officer: "",
    output: "",
    remarks: "",
  };
}

function currencySymbol(code?: string): string {
  return AWPB_CURRENCIES.find((c) => c.code === code)?.symbol ?? code ?? "NGN";
}

function fmtMoney(v: number | string | null | undefined): string {
  const n = Number(v ?? 0);
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function RagBadge({ status }: { status: RagStatus }) {
  const styles: Record<RagStatus, string> = {
    red: "bg-red-100 text-red-800 border-red-200",
    amber: "bg-amber-100 text-amber-800 border-amber-200",
    green: "bg-emerald-100 text-emerald-800 border-emerald-200",
    overrun: "bg-purple-100 text-purple-800 border-purple-200",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export default function AwpbPage() {
  const { user: __rbacUser } = useAuth();
  const __rbacCaps = getCapabilities(normalizeRole(__rbacUser?.role));
  const canDelete = __rbacCaps.mutations === "all";
  const [tab, setTab] = useState<ActiveTab>("construction");
  const [filters, setFilters] = useState<AwppbFilters>({});
  const [items, setItems] = useState<AwppbWorkplanItem[]>([]);
  const [perfRows, setPerfRows] = useState<AwppbPerformanceRow[]>([]);
  const [analysis, setAnalysis] = useState<AwppbAnalysisResponse | null>(null);

  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const { canExport } = useRbac();
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [form, setForm] = useState<AwpbFormState>(() => createEmptyForm());
  const [editingId, setEditingId] = useState<number | null>(null);
  const [savingItem, setSavingItem] = useState(false);

  const [perfDrafts, setPerfDrafts] = useState<
    Record<
      number,
      { amount_disbursed: string; observations: string; corrective_action: string }
    >
  >({});
  const [savingPerfId, setSavingPerfId] = useState<number | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    if (editingId !== null || form.activity_code) return;
    const timer = window.setTimeout(() => {
      setForm((prev) =>
        prev.activity_code
          ? prev
          : {
              ...prev,
              activity_code: generateActivityCode(prev.period || "Qt1-2026"),
            }
      );
    }, 0);
    return () => window.clearTimeout(timer);
  }, [editingId, form.activity_code]);

  const loadAll = useCallback(async (activeFilters: AwppbFilters) => {
    setLoading(true);
    setError(null);
    try {
      const [itemData, perfData, analysisData] = await Promise.all([
        fetchWorkplanItems(activeFilters),
        fetchPerformanceRows(activeFilters),
        fetchAwppbAnalysis(activeFilters),
      ]);
      setItems(itemData);
      setPerfRows(perfData);
      setAnalysis(analysisData);

      const drafts: Record<
        number,
        {
          amount_disbursed: string;
          observations: string;
          corrective_action: string;
        }
      > = {};
      for (const row of perfData) {
        drafts[row.workplan_item_id] = {
          amount_disbursed: String(row.amount_disbursed ?? 0),
          observations: row.observations ?? "",
          corrective_action: row.corrective_action ?? "",
        };
      }
      setPerfDrafts(drafts);
    } catch (e) {
      setError(
        e instanceof Error
          ? `${e.message} (Check that FastAPI is running and NEXT_PUBLIC_API_URL/CORS match.)`
          : "Failed to load AWPB data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const run = async () => {
      setLoading(true);
      try {
        const [itemData, perfData, analysisData] = await Promise.all([
          fetchWorkplanItems(filters),
          fetchPerformanceRows(filters),
          fetchAwppbAnalysis(filters),
        ]);
        if (!active) return;

        setItems(itemData);
        setPerfRows(perfData);
        setAnalysis(analysisData);
        setError(null);

        const drafts: Record<
          number,
          {
            amount_disbursed: string;
            observations: string;
            corrective_action: string;
          }
        > = {};
        for (const row of perfData) {
          drafts[row.workplan_item_id] = {
            amount_disbursed: String(row.amount_disbursed ?? 0),
            observations: row.observations ?? "",
            corrective_action: row.corrective_action ?? "",
          };
        }
        setPerfDrafts(drafts);
      } catch (e) {
        if (!active) return;
        setError(
          e instanceof Error
            ? `${e.message} (Check that FastAPI is running and NEXT_PUBLIC_API_URL/CORS match.)`
            : "Failed to load AWPB data."
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    void run();

    return () => {
      active = false;
    };
  }, [filters]);

  const previewTotalCost = useMemo(
    () => Number(form.unit_cost || 0) * Number(form.quantity || 0),
    [form.unit_cost, form.quantity]
  );

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingItem(true);
    setError(null);
    try {
      const nextPeriod = form.period || "Qt1-2026";
      const activityCode =
        form.activity_code?.trim() || generateActivityCode(nextPeriod);
      const outputValue = (form.output ?? form.remarks ?? "").trim();

      const payload: AwpbFormState = {
        ...form,
        activity_code: activityCode,
        output: outputValue,
        remarks: outputValue,
        total_cost: previewTotalCost,
      } as AwpbFormState;

      if (editingId !== null) {
        await updateWorkplanItem(editingId, payload);
        notify("Workplan item updated.");
      } else {
        await createWorkplanItem(payload);
        notify("Workplan item created.");
      }

      setForm(createEmptyForm(nextPeriod, generateActivityCode(nextPeriod)));
      setEditingId(null);
      await loadAll(filters);
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} — your form inputs were kept so you can retry.`
          : "Save failed — your form inputs were kept so you can retry."
      );
    } finally {
      setSavingItem(false);
    }
  };

  const handleEdit = (item: AwppbWorkplanItem) => {
    const existingOutput =
      (item as AwppbWorkplanItem & { output?: string | null }).output ??
      item.remarks ??
      "";
    setEditingId(item.id);
    setForm({
      activity_code: item.activity_code || generateActivityCode(item.period),
      component_department: item.component_department,
      category: item.category,
      state_hq: item.state_hq,
      currency: item.currency,
      description: item.description,
      unit_cost: Number(item.unit_cost),
      quantity: Number(item.quantity),
      period: item.period,
      responsible_officer: item.responsible_officer,
      output: existingOutput,
      remarks: existingOutput,
    });
    setTab("construction");
  };

  const handleDelete = async (id: number) => {
    if (!canDelete) return;
    try {
      await deleteWorkplanItem(id);
      notify("Workplan item deleted.");
      await loadAll(filters);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  };

  const handleSavePerformance = async (workplanItemId: number) => {
    const draft = perfDrafts[workplanItemId];
    if (!draft) return;
    setSavingPerfId(workplanItemId);
    setError(null);
    try {
      await upsertPerformanceEntry(workplanItemId, {
        amount_disbursed: Number(draft.amount_disbursed || 0),
        observations: draft.observations,
        corrective_action: draft.corrective_action,
      });
      notify("Performance updated & RAG recalculated.");
      await loadAll(filters);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save performance."
      );
    } finally {
      setSavingPerfId(null);
    }
  };

  const runExport = async (key: string, fn: () => Promise<void>) => {
    setExporting(key);
    setError(null);
    try {
      await fn();
      notify("Export downloaded.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl min-w-0 space-y-5 overflow-x-clip px-3 py-4 sm:space-y-6 sm:px-6 sm:py-6">
      <nav
        aria-label="Workspace modules"
        className="flex items-center gap-1.5 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm print:hidden"
      >
        {MODULE_LINKS.map((item) => {
          const isCurrent = item.href === "/awpb";
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium sm:text-sm ${
                isCurrent
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between print:hidden">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Annual Workplan & Budget (AWPB)
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Budget construction, disbursement performance monitoring, and RAG
            analysis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canExport && (
          <>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => runExport("xlsx", () => exportAwppbExcel(filters))}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:px-3 sm:text-sm"
          >
            {exporting === "xlsx" ? "Exporting..." : "Export Excel (.xlsx)"}
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() =>
              runExport("pdf-items", () => exportAwppbConstructionPdf(filters))
            }
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:px-3 sm:text-sm"
          >
            {exporting === "pdf-items" ? "Exporting..." : "Construction PDF"}
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() =>
              runExport("pdf-perf", () => exportAwppbPerformancePdf(filters))
            }
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:px-3 sm:text-sm"
          >
            {exporting === "pdf-perf" ? "Exporting..." : "Performance PDF"}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-lg bg-slate-900 px-2.5 py-2 text-xs font-medium text-white hover:bg-slate-800 sm:px-3 sm:text-sm"
          >
            Print View
          </button>
          </>
          )}
        </div>
      </div>

      {toast && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {toast}
        </div>
      )}
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadAll(filters)}
            className="rounded border border-red-300 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:grid-cols-2 sm:gap-3 sm:p-4 lg:grid-cols-6 print:hidden">
        <input
          placeholder="State / HQ"
          value={filters.state_hq ?? ""}
          onChange={(e) =>
            setFilters((f) => ({ ...f, state_hq: e.target.value }))
          }
          className="min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          placeholder="Department / Component"
          value={filters.component_department ?? ""}
          onChange={(e) =>
            setFilters((f) => ({ ...f, component_department: e.target.value }))
          }
          className="min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          placeholder="Category"
          value={filters.category ?? ""}
          onChange={(e) =>
            setFilters((f) => ({ ...f, category: e.target.value }))
          }
          className="min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          placeholder="Period (e.g. Qt1-2026)"
          value={filters.period ?? ""}
          onChange={(e) =>
            setFilters((f) => ({ ...f, period: e.target.value }))
          }
          className="min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          placeholder="Search code, desc, officer..."
          value={filters.q ?? ""}
          onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
          className="min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={() => setFilters({})}
          className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Reset Filters
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium uppercase text-slate-500">
            Total Budget
          </div>
          <div className="mt-1 truncate text-xl font-bold text-slate-900 sm:text-2xl">
            {fmtMoney(analysis?.summary_total_budget)}
          </div>
        </div>
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium uppercase text-slate-500">
            Total Disbursed
          </div>
          <div className="mt-1 truncate text-xl font-bold text-teal-700 sm:text-2xl">
            {fmtMoney(analysis?.summary_total_disbursed)}
          </div>
        </div>
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium uppercase text-slate-500">
            Overall Achievement
          </div>
          <div className="mt-1 truncate text-xl font-bold text-slate-900 sm:text-2xl">
            {fmtMoney(analysis?.summary_pct_achieved)}%
          </div>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto border-b border-slate-200 pb-2 print:hidden">
        {(
          [
            ["construction", "1. Budget Construction"],
            ["performance", "2. Budget Performance"],
            ["analysis", "3. Analysis & Trends"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-medium sm:px-4 sm:text-sm ${
              tab === key
                ? "bg-[#0f3359] text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="text-sm text-slate-500">Loading AWPB records...</div>
      )}

      {tab === "construction" && (
        <div className="min-w-0 space-y-6">
          <AwppbConstructionForm
            form={form}
            editingId={editingId}
            saving={savingItem}
            onChange={(nextForm) =>
              setForm({
                ...nextForm,
                output: nextForm.output ?? nextForm.remarks ?? "",
                remarks: nextForm.output ?? nextForm.remarks ?? "",
              })
            }
            onSubmit={handleFormSubmit}
            onCancelEdit={() => {
              const nextPeriod = form.period || "Qt1-2026";
              setEditingId(null);
              setForm(createEmptyForm(nextPeriod, generateActivityCode(nextPeriod)));
            }}
          />

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-[880px] w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Department / Component</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">State / HQ</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Output</th>
                  <th className="px-4 py-3 text-right">Total Cost / Target</th>
                  <th className="px-4 py-3">Period</th>
                  <th className="px-4 py-3 text-right print:hidden">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const outputText =
                    (item as AwppbWorkplanItem & { output?: string | null })
                      .output ?? item.remarks;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                        {item.activity_code || `#${item.id}`}
                      </td>
                      <td className="px-4 py-3">{item.component_department}</td>
                      <td className="px-4 py-3">{item.category}</td>
                      <td className="px-4 py-3">{item.state_hq}</td>
                      <td className="px-4 py-3">{item.description}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {outputText || (
                          <span className="text-slate-400">20 Staff trained</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold whitespace-nowrap">
                        {currencySymbol(item.currency)} {fmtMoney(item.total_cost)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{item.period}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap print:hidden">
                        <button
                          type="button"
                          onClick={() => handleEdit(item)}
                          className="mr-2 text-xs font-medium text-blue-700 hover:underline"
                        >
                          Edit
                        </button>
                        {canDelete && (
<button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="text-xs font-medium text-red-700 hover:underline"
                        >
                          Delete
                        </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {items.length === 0 && (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-8 text-center text-slate-400"
                    >
                      No workplan items found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "performance" && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-[760px] w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3 text-right">Budget</th>
                <th className="px-4 py-3 text-right">Disbursed</th>
                <th className="px-4 py-3 text-right">%</th>
                <th className="px-4 py-3">RAG</th>
                <th className="px-4 py-3">Observations & Action</th>
                <th className="px-4 py-3 text-right print:hidden">Save</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {perfRows.map((row) => {
                const draft = perfDrafts[row.workplan_item_id] ?? {
                  amount_disbursed: String(row.amount_disbursed ?? 0),
                  observations: row.observations ?? "",
                  corrective_action: row.corrective_action ?? "",
                };
                return (
                  <tr key={row.workplan_item_id} className="align-top">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {row.component_department}
                      </div>
                      <div className="text-xs text-slate-500">
                        {row.description}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-medium whitespace-nowrap">
                      {currencySymbol(row.currency)} {fmtMoney(row.total_cost)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={draft.amount_disbursed}
                        onChange={(e) =>
                          setPerfDrafts((prev) => ({
                            ...prev,
                            [row.workplan_item_id]: {
                              ...draft,
                              amount_disbursed: e.target.value,
                            },
                          }))
                        }
                        className="w-28 sm:w-32 rounded border border-slate-300 px-2 py-1 text-right text-sm"
                      />
                    </td>
                    <td className="px-4 py-3 text-right font-semibold whitespace-nowrap">
                      {fmtMoney(row.pct_achieved)}%
                    </td>
                    <td className="px-4 py-3">
                      <RagBadge status={row.rag_status} />
                    </td>
                    <td className="px-4 py-3 space-y-1.5">
                      <input
                        placeholder="Observations"
                        value={draft.observations}
                        onChange={(e) =>
                          setPerfDrafts((prev) => ({
                            ...prev,
                            [row.workplan_item_id]: {
                              ...draft,
                              observations: e.target.value,
                            },
                          }))
                        }
                        className="w-full min-w-[180px] rounded border border-slate-300 px-2 py-1 text-xs"
                      />
                      <input
                        placeholder="Corrective action"
                        value={draft.corrective_action}
                        onChange={(e) =>
                          setPerfDrafts((prev) => ({
                            ...prev,
                            [row.workplan_item_id]: {
                              ...draft,
                              corrective_action: e.target.value,
                            },
                          }))
                        }
                        className="w-full min-w-[180px] rounded border border-slate-300 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap print:hidden">
                      <button
                        type="button"
                        disabled={savingPerfId === row.workplan_item_id}
                        onClick={() =>
                          handleSavePerformance(row.workplan_item_id)
                        }
                        className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                      >
                        {savingPerfId === row.workplan_item_id
                          ? "Saving..."
                          : "Save"}
                      </button>
                    </td>
                  </tr>
                );
              })}
              {perfRows.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-slate-400"
                  >
                    No performance rows found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "analysis" && (
        <div className="min-w-0 overflow-x-auto">
          <AwppbCharts
            byDepartment={analysis?.by_department ?? []}
            byCategory={analysis?.by_category ?? []}
            byStateHq={analysis?.by_state_hq ?? []}
          />
        </div>
      )}
    </div>
  );
}