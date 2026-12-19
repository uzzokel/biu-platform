"use client";

import React, { useMemo, useState } from "react";
import {
  AWPB_CATEGORIES,
  AWPB_COMPONENTS,
  AWPB_CURRENCIES,
  FMITI_DEPARTMENTS,
  NIGERIA_STATES_AND_HQ,
  generateActivityCode,
} from "@/constants/awpbOptions";
import type { AwppbWorkplanCreateInput } from "@/types/awpb";

interface Props {
  form: AwppbWorkplanCreateInput;
  editingId: number | null;
  saving: boolean;
  onChange: (next: AwppbWorkplanCreateInput) => void;
  onSubmit: (e: React.FormEvent) => void;
  onCancelEdit: () => void;
}

export function AwppbConstructionForm({
  form,
  editingId,
  saving,
  onChange,
  onSubmit,
  onCancelEdit,
}: Props) {
  const [sourceMode, setSourceMode] = useState<"department" | "component">(
    "component"
  );

  const selectedCurrency = useMemo(
    () =>
      AWPB_CURRENCIES.find((c) => c.code === form.currency) ??
      AWPB_CURRENCIES[0],
    [form.currency]
  );

  const totalCostTarget = useMemo(
    () => Number(form.unit_cost || 0) * Number(form.quantity || 0),
    [form.unit_cost, form.quantity]
  );

  const handleModeSwitch = (mode: "department" | "component") => {
    setSourceMode(mode);
    const list = mode === "department" ? FMITI_DEPARTMENTS : AWPB_COMPONENTS;
    const currentInList = (list as readonly string[]).includes(
      form.component_department
    );
    if (!currentInList) {
      onChange({ ...form, component_department: list[0] });
    }
  };

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {editingId !== null
              ? `Edit Workplan Item #${editingId}`
              : "Budget Construction"}
          </h2>
          <p className="text-xs text-slate-500">
            Activity ID is required and auto-generated per new budget entry.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-700">
            Activity Code (Unique ID)
          </label>
          <input
            type="text"
            required
            readOnly
            value={form.activity_code || ""}
            className="w-48 rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 font-mono text-xs font-semibold text-slate-800"
          />
          {editingId === null && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...form,
                  activity_code: generateActivityCode(form.period),
                })
              }
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Regenerate
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {/* Select Component / Department */}
        <div className="lg:col-span-2">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-800">
              Select Component / Department
            </label>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => handleModeSwitch("department")}
                className={`rounded-md px-2.5 py-0.5 font-medium ${
                  sourceMode === "department"
                    ? "bg-[#0f3359] text-white"
                    : "text-slate-600"
                }`}
              >
                Department
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch("component")}
                className={`rounded-md px-2.5 py-0.5 font-medium ${
                  sourceMode === "component"
                    ? "bg-[#0f3359] text-white"
                    : "text-slate-600"
                }`}
              >
                Component
              </button>
            </div>
          </div>
          <select
            required
            value={form.component_department}
            onChange={(e) =>
              onChange({ ...form, component_department: e.target.value })
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            {(sourceMode === "department"
              ? FMITI_DEPARTMENTS
              : AWPB_COMPONENTS
            ).map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        {/* Category */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-800">
            Category
          </label>
          <select
            required
            value={form.category}
            onChange={(e) => onChange({ ...form, category: e.target.value })}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            {AWPB_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {/* Select State */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-800">
            Select State
          </label>
          <select
            required
            value={form.state_hq}
            onChange={(e) => onChange({ ...form, state_hq: e.target.value })}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            {NIGERIA_STATES_AND_HQ.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {/* Select Currency */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-800">
            Select Currency
          </label>
          <select
            required
            value={form.currency}
            onChange={(e) => onChange({ ...form, currency: e.target.value })}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            {AWPB_CURRENCIES.map((cur) => (
              <option key={cur.code} value={cur.code}>
                {cur.label}
              </option>
            ))}
          </select>
        </div>

        {/* Unit Cost */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-800">
            Unit Cost
          </label>
          <input
            type="number"
            required
            step="0.01"
            min="0"
            placeholder="0"
            value={form.unit_cost === 0 ? "" : form.unit_cost}
            onChange={(e) =>
              onChange({
                ...form,
                unit_cost: e.target.value === "" ? 0 : Number(e.target.value),
              })
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        {/* Quantity */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-800">
            Quantity
          </label>
          <input
            type="number"
            required
            step="0.01"
            min="0"
            placeholder="0"
            value={form.quantity === 0 ? "" : form.quantity}
            onChange={(e) =>
              onChange({
                ...form,
                quantity: e.target.value === "" ? 0 : Number(e.target.value),
              })
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        {/* Total Cost / Target */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-800">
            Total Cost / Target
          </label>
          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900">
            {selectedCurrency.symbol}{" "}
            {totalCostTarget.toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </div>
        </div>

        {/* Period */}
        <div className="lg:col-span-2">
          <label className="mb-1.5 block text-xs font-semibold text-slate-800">
            Period
          </label>
          <input
            type="text"
            required
            placeholder="Qt1-2026"
            value={form.period}
            onChange={(e) => onChange({ ...form, period: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        {/* Description */}
        <div className="md:col-span-2 lg:col-span-4">
          <label className="mb-1.5 block text-xs font-semibold text-slate-800">
            Description
          </label>
          <textarea
            required
            rows={3}
            placeholder="Detailed activities e.g. training of 20 staff @200 per Staff, DTA, Hall, Decoration etc"
            value={form.description}
            onChange={(e) => onChange({ ...form, description: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        {/* Responsible Officer */}
        <div className="md:col-span-1 lg:col-span-2">
          <label className="mb-1.5 block text-xs font-semibold text-slate-800">
            Responsible Officer
          </label>
          <textarea
            required
            rows={2}
            placeholder="M&E Officer"
            value={form.responsible_officer}
            onChange={(e) =>
              onChange({ ...form, responsible_officer: e.target.value })
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        {/* Remark */}
                    <div className="md:col-span-1 lg:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-slate-800">
                  Remark
                </label>
                <textarea
                  rows={2}
                  placeholder="Enter remarks..."
                  value={form.remarks ?? ""}
                  onChange={(e) =>
                    onChange({
                      ...form,
                      remarks: e.target.value,
                      output: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        {editingId !== null && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-[#0f3359] px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {saving
            ? "Saving..."
            : editingId !== null
            ? "Update Budget Line"
            : "Add Budget Line"}
        </button>
      </div>
    </form>
  );
}