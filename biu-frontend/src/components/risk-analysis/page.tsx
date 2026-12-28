"use client";

import { useRbac } from "@/hooks/useRbac";
import React, { useEffect, useMemo, useState } from "react";
import { ModuleNav } from "@/components/shared/ModuleNav";
import {
  createRiskEntry,
  deleteRiskEntry,
  fetchRiskEntries,
  updateRiskEntry,
} from "@/services/riskAnalysisApi";
import type {
  MitigationStrategy,
  RiskCategory,
  RiskEntryInput,
  RiskEntryRecord,
  RiskSeverity,
  RiskStatus,
} from "@/types/riskAnalysis";
import { exportRiskAnalysisPdf } from "@/utils/riskAnalysisPdfExport";

const DRAFT_RISK_CODE = "RSK-QT42026-NEW";

function computeRagSeverity(score: number): RiskSeverity {
  if (score >= 15) return "red";
  if (score >= 7) return "amber";
  return "green";
}

function makeRiskCode(period = "Qt4-2026"): string {
  const clean = period.replace(/[^a-zA-Z0-9]/g, "").toUpperCase() || "2026";
  const bytes = new Uint8Array(4);
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.getRandomValues === "function"
  ) {
    crypto.getRandomValues(bytes);
  }
  const suffix = Array.from(bytes, (b) => (b % 36).toString(36))
    .join("")
    .padEnd(5, "0")
    .slice(0, 5)
    .toUpperCase();
  return `RSK-${clean}-${suffix}`;
}

function createEmptyRiskForm(): RiskEntryInput {
  return {
    risk_code: DRAFT_RISK_CODE,
    reporting_officer_id: "",
    state: "",
    lga: "",
    cluster: "",
    location: "",
    reporting_period: "Qt4-2026",
    key_result_areas: "",
    risk_title: "",
    risk_description: "",
    category: "operational",
    probability: 3,
    impact: 3,
    mitigation_strategy: "mitigate",
    third_party_owner: "",
    mitigation_actions: "",
    risk_owner: "",
    review_date: "",
    status: "open",
    residual_probability: null,
    residual_impact: null,
  };
}

function SeverityBadge({
  severity,
  score,
}: {
  severity: RiskSeverity;
  score: number;
}) {
  const styles: Record<RiskSeverity, string> = {
    red: "border-red-200 bg-red-100 text-red-800",
    amber: "border-amber-200 bg-amber-100 text-amber-900",
    green: "border-emerald-200 bg-emerald-100 text-emerald-800",
  };
  const label: Record<RiskSeverity, string> = {
    red: "RED · HIGH",
    amber: "AMBER · MOD",
    green: "GREEN · LOW",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[severity]}`}
    >
      {label[severity]} ({score}/25)
    </span>
  );
}

export default function RiskAnalysisPage() {
  const { canDelete } = useRbac();
  const [entries, setEntries] = useState<RiskEntryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [form, setForm] = useState<RiskEntryInput>(() => createEmptyRiskForm());
  const [editingId, setEditingId] = useState<number | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [strategyFilter, setStrategyFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const rows = await fetchRiskEntries();
        if (!active) return;
        setEntries(rows);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load risk entries from backend."
        );
      } finally {
        if (active) {
          setLoading(false);
          setForm((prev) =>
            prev.risk_code === DRAFT_RISK_CODE
              ? { ...prev, risk_code: makeRiskCode(prev.reporting_period) }
              : prev
          );
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const liveScore = form.probability * form.impact;
  const liveSeverity = computeRagSeverity(liveScore);

  const liveResidualScore =
    form.residual_probability !== null && form.residual_impact !== null
      ? form.residual_probability * form.residual_impact
      : null;

  const summary = useMemo(() => {
    const red = entries.filter((e) => e.severity === "red").length;
    const amber = entries.filter((e) => e.severity === "amber").length;
    const green = entries.filter((e) => e.severity === "green").length;
    const open = entries.filter((e) => e.status !== "closed").length;
    return { total: entries.length, red, amber, green, open };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((item) => {
      if (severityFilter && item.severity !== severityFilter) return false;
      if (strategyFilter && item.mitigation_strategy !== strategyFilter)
        return false;
      if (statusFilter && item.status !== statusFilter) return false;
      if (!q) return true;
      return [
        item.risk_code,
        item.risk_title,
        item.risk_description,
        item.risk_owner,
        item.third_party_owner,
        item.reporting_officer_id,
        item.state,
        item.lga,
        item.cluster,
        item.key_result_areas,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [entries, searchQuery, severityFilter, strategyFilter, statusFilter]);

  const resetForm = () => {
    setEditingId(null);
    const next = createEmptyRiskForm();
    next.risk_code = makeRiskCode(next.reporting_period);
    setForm(next);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (
      form.mitigation_strategy === "transfer" &&
      !form.third_party_owner.trim()
    ) {
      setError(
        "Third-Party / Counterparty is required when Mitigation Strategy is Transfer."
      );
      return;
    }

    const payload: RiskEntryInput = {
      ...form,
      risk_code: form.risk_code.trim() || makeRiskCode(form.reporting_period),
      third_party_owner: form.third_party_owner.trim(),
    };

    try {
      setSaving(true);
      setError(null);

      if (editingId !== null) {
        const updated = await updateRiskEntry(editingId, payload);
        setEntries((prev) =>
          prev.map((row) => (row.id === editingId ? updated : row))
        );
        notify("Risk entry updated.");
      } else {
        const created = await createRiskEntry(payload);
        setEntries((prev) => [created, ...prev]);
        notify("Risk entry saved.");
      }
      resetForm();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save risk entry."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (record: RiskEntryRecord) => {
    setEditingId(record.id);
    setForm({
      risk_code: record.risk_code,
      reporting_officer_id: record.reporting_officer_id,
      state: record.state,
      lga: record.lga,
      cluster: record.cluster,
      location: record.location,
      reporting_period: record.reporting_period,
      key_result_areas: record.key_result_areas,
      risk_title: record.risk_title,
      risk_description: record.risk_description,
      category: record.category,
      probability: record.probability,
      impact: record.impact,
      mitigation_strategy: record.mitigation_strategy,
      third_party_owner: record.third_party_owner,
      mitigation_actions: record.mitigation_actions,
      risk_owner: record.risk_owner,
      review_date: record.review_date ?? "",
      status: record.status,
      residual_probability: record.residual_probability,
      residual_impact: record.residual_impact,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id: number) => {
    if (!canDelete) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm("Delete this risk entry? This cannot be undone.")
    ) {
      return;
    }

    try {
      setError(null);
      await deleteRiskEntry(id);
      setEntries((prev) => prev.filter((row) => row.id !== id));
      if (editingId === id) resetForm();
      notify("Risk entry deleted.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete risk entry."
      );
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl min-w-0 space-y-5 px-3 py-4 sm:space-y-6 sm:px-6 sm:py-6">
      <ModuleNav />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Risk Analysis Register (5×5 RAG Scoring)
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Track operational and financial risks, auto-calculate severity
            (probability × impact), assign third-party transfers, and monitor
            owners.
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportRiskAnalysisPdf(filteredEntries)}
          className="rounded-lg bg-[#0f3359] px-3 py-2 text-xs font-medium text-white hover:bg-[#0c2947] sm:text-sm"
        >
          Export Risk PDF
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">
            Total Risks (Active)
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {summary.total}{" "}
            <span className="text-xs font-normal text-slate-500">
              ({summary.open} open)
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 shadow-sm">
          <div className="text-xs font-semibold text-red-700">
            Red (High · 15–25)
          </div>
          <div className="mt-1 text-2xl font-bold text-red-900">
            {summary.red}
          </div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 shadow-sm">
          <div className="text-xs font-semibold text-amber-800">
            Amber (Mod · 7–14)
          </div>
          <div className="mt-1 text-2xl font-bold text-amber-950">
            {summary.amber}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 shadow-sm">
          <div className="text-xs font-semibold text-emerald-800">
            Green (Low · 1–6)
          </div>
          <div className="mt-1 text-2xl font-bold text-emerald-950">
            {summary.green}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {error}
        </div>
      )}

      {toast && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {toast}
        </div>
      )}

      {loading && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
          Loading persisted risk register...
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {editingId !== null ? "Update Risk Entry" : "Log New Risk Entry"}
          </h2>
          {editingId !== null && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-slate-600 hover:underline"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Risk Code
            </label>
            <input
              value={form.risk_code}
              onChange={(e) => setForm({ ...form, risk_code: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Reporting Officer ID
            </label>
            <input
              required
              placeholder="e.g. OFF-ABJ-014"
              value={form.reporting_officer_id}
              onChange={(e) =>
                setForm({ ...form, reporting_officer_id: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              State
            </label>
            <input
              required
              placeholder="e.g. FCT Abuja"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              LGA
            </label>
            <input
              required
              placeholder="e.g. Municipal Area Council"
              value={form.lga}
              onChange={(e) => setForm({ ...form, lga: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Cluster
            </label>
            <input
              required
              placeholder="e.g. North-Central Cluster"
              value={form.cluster}
              onChange={(e) => setForm({ ...form, cluster: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Location / Hub (Optional)
            </label>
            <input
              placeholder="e.g. Wuse Zone 6"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Reporting Period
            </label>
            <input
              required
              placeholder="e.g. Qt4-2026"
              value={form.reporting_period}
              onChange={(e) =>
                setForm({ ...form, reporting_period: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Key Result Areas / Workstream
            </label>
            <input
              required
              placeholder="e.g. Grants, ODK, SMEs"
              value={form.key_result_areas}
              onChange={(e) =>
                setForm({ ...form, key_result_areas: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Risk Title
            </label>
            <input
              required
              placeholder="Concise summary of the risk..."
              value={form.risk_title}
              onChange={(e) => setForm({ ...form, risk_title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Category
            </label>
            <select
              value={form.category}
              onChange={(e) =>
                setForm({ ...form, category: e.target.value as RiskCategory })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="operational">Operational</option>
              <option value="financial">Financial</option>
              <option value="compliance">Compliance</option>
              <option value="security">Security</option>
              <option value="technical">Technical</option>
              <option value="reputational">Reputational</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Status
            </label>
            <select
              value={form.status}
              onChange={(e) =>
                setForm({ ...form, status: e.target.value as RiskStatus })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="monitoring">Monitoring</option>
              <option value="closed">Closed</option>
            </select>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-6 items-end">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Probability (1–5)
              </label>
              <select
                value={form.probability}
                onChange={(e) =>
                  setForm({ ...form, probability: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value={1}>1 · Rare</option>
                <option value={2}>2 · Unlikely</option>
                <option value={3}>3 · Possible</option>
                <option value={4}>4 · Likely</option>
                <option value={5}>5 · Almost Certain</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Impact (1–5)
              </label>
              <select
                value={form.impact}
                onChange={(e) =>
                  setForm({ ...form, impact: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value={1}>1 · Negligible</option>
                <option value={2}>2 · Minor</option>
                <option value={3}>3 · Moderate</option>
                <option value={4}>4 · Major</option>
                <option value={5}>5 · Severe</option>
              </select>
            </div>
            <div className="sm:col-span-1 lg:col-span-2">
              <div className="mb-1 text-xs font-semibold text-slate-700">
                Calculated Severity (P × I)
              </div>
              <SeverityBadge severity={liveSeverity} score={liveScore} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Residual Prob.
              </label>
              <select
                value={form.residual_probability ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    residual_probability: e.target.value
                      ? Number(e.target.value)
                      : null,
                  })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">None</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Residual Impact
              </label>
              <select
                value={form.residual_impact ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    residual_impact: e.target.value
                      ? Number(e.target.value)
                      : null,
                  })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">None</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {liveResidualScore !== null && (
            <div className="mt-2 text-xs text-slate-600">
              Preview Residual Score:{" "}
              <strong className="font-mono">{liveResidualScore}/25</strong> (
              {computeRagSeverity(liveResidualScore).toUpperCase()})
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Mitigation Strategy
            </label>
            <select
              value={form.mitigation_strategy}
              onChange={(e) =>
                setForm({
                  ...form,
                  mitigation_strategy: e.target.value as MitigationStrategy,
                })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="mitigate">Mitigate</option>
              <option value="manage">Manage</option>
              <option value="transfer">Transfer (3rd Party)</option>
              <option value="accept">Accept</option>
              <option value="avoid">Avoid</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Third-Party / Counterparty
            </label>
            <input
              required={form.mitigation_strategy === "transfer"}
              placeholder={
                form.mitigation_strategy === "transfer"
                  ? "Required: insurer / vendor / partner"
                  : "Optional third-party assignee"
              }
              value={form.third_party_owner}
              onChange={(e) =>
                setForm({ ...form, third_party_owner: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Risk Owner (Responsible)
            </label>
            <input
              required
              placeholder="e.g. Finance & Grants Lead"
              value={form.risk_owner}
              onChange={(e) => setForm({ ...form, risk_owner: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Review / Target Date
            </label>
            <input
              type="date"
              value={form.review_date}
              onChange={(e) =>
                setForm({ ...form, review_date: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Risk Description & Triggers
            </label>
            <textarea
              required
              rows={2}
              placeholder="Describe the event, root cause, and operational exposure..."
              value={form.risk_description}
              onChange={(e) =>
                setForm({ ...form, risk_description: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Mitigation Actions & Controls
            </label>
            <textarea
              required
              rows={2}
              placeholder="Concrete controls, SLA checks, or transfer contract terms..."
              value={form.mitigation_actions}
              onChange={(e) =>
                setForm({ ...form, mitigation_actions: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#0f3359] px-4 py-2 text-sm font-medium text-white hover:bg-[#0c2947] disabled:opacity-50"
          >
            {saving
              ? "Saving..."
              : editingId !== null
                ? "Update Risk Entry"
                : "Save Risk Entry"}
          </button>
        </div>
      </form>

      <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <input
          placeholder="Search code, title, owner, third party, state, KRA..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Severities</option>
          <option value="red">Red (High)</option>
          <option value="amber">Amber (Moderate)</option>
          <option value="green">Green (Low)</option>
        </select>
        <select
          value={strategyFilter}
          onChange={(e) => setStrategyFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Strategies</option>
          <option value="mitigate">Mitigate</option>
          <option value="manage">Manage</option>
          <option value="transfer">Transfer (3rd Party)</option>
          <option value="accept">Accept</option>
          <option value="avoid">Avoid</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="monitoring">Monitoring</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-[1100px] w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Ref / Period</th>
              <th className="px-4 py-3">Risk & Scope</th>
              <th className="px-4 py-3">Score & RAG</th>
              <th className="px-4 py-3">Strategy & Actions</th>
              <th className="px-4 py-3">Owner & Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredEntries.map((entry) => (
              <tr key={entry.id} className="align-top hover:bg-slate-50">
                <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                  {entry.risk_code}
                  <div className="font-sans text-slate-500">
                    {entry.reporting_period}
                  </div>
                </td>
                <td className="px-4 py-3 text-xs">
                  <div className="font-semibold text-slate-900">
                    {entry.risk_title}
                  </div>
                  <div className="text-slate-600">
                    {entry.state} / {entry.lga} · {entry.cluster}
                    {entry.location ? ` · ${entry.location}` : ""}
                  </div>
                  <div className="mt-1 text-slate-500">
                    {entry.risk_description}
                  </div>
                </td>
                <td className="px-4 py-3 text-xs whitespace-nowrap space-y-1">
                  <SeverityBadge
                    severity={entry.severity}
                    score={entry.risk_score}
                  />
                  <div className="text-slate-500">
                    P:{entry.probability} × I:{entry.impact}
                  </div>
                  {entry.residual_score !== null && entry.residual_severity && (
                    <div className="text-[11px] text-slate-600">
                      Residual: {entry.residual_score}/25 (
                      {entry.residual_severity.toUpperCase()})
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-xs">
                  <div className="font-semibold uppercase text-slate-800">
                    {entry.mitigation_strategy}
                    {entry.third_party_owner
                      ? ` · ${entry.third_party_owner}`
                      : ""}
                  </div>
                  <div className="mt-1 text-slate-600">
                    {entry.mitigation_actions}
                  </div>
                </td>
                <td className="px-4 py-3 text-xs whitespace-nowrap space-y-0.5">
                  <div className="font-semibold text-slate-900">
                    {entry.risk_owner}
                  </div>
                  <div className="uppercase text-slate-600">{entry.status}</div>
                  {entry.review_date && (
                    <div className="text-slate-500">
                      Due: {entry.review_date}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap text-xs">
                  <button
                    type="button"
                    onClick={() => handleEdit(entry)}
                    className="mr-2 font-medium text-blue-700 hover:underline"
                  >
                    Edit
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDelete(entry.id)}
                      className="font-medium text-red-700 hover:underline"
                    >
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {filteredEntries.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-8 text-center text-slate-400"
                >
                  {entries.length === 0
                    ? "No risk entries logged yet. Use the form above to record an operational risk."
                    : "No risk entries match the current search or filter criteria."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}