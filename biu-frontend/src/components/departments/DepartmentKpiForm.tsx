"use client";

import React, { useState } from "react";
import { DepartmentKPICreateInput } from "@/types/department";

interface DepartmentKpiFormProps {
  departments: string[];
  onSubmitKpi: (payload: DepartmentKPICreateInput) => Promise<void>;
}

export function DepartmentKpiForm({
  departments,
  onSubmitKpi,
}: DepartmentKpiFormProps) {
  const [departmentName, setDepartmentName] = useState(
    departments[0] || "Monitoring & Evaluation"
  );
  const [areaOfFocus, setAreaOfFocus] = useState("");
  const [objective, setObjective] = useState("");
  const [kpiTitle, setKpiTitle] = useState("");
  const [baselineValue, setBaselineValue] = useState<number>(0);
  const [targetValue, setTargetValue] = useState<number>(100);
  const [achievedValue, setAchievedValue] = useState<number>(0);
  const [reportingPeriod, setReportingPeriod] = useState("Q4 2026");
  const [narrative, setNarrative] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const denominator = Number(targetValue) - Number(baselineValue);
  const previewRate =
    denominator > 0
      ? Math.round(((Number(achievedValue) - Number(baselineValue)) / denominator) * 10000) / 100
      : Number(targetValue) > 0
      ? Math.round((Number(achievedValue) / Number(targetValue)) * 10000) / 100
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      await onSubmitKpi({
        department_name: departmentName,
        area_of_focus: areaOfFocus.trim(),
        objective: objective.trim(),
        kpi_title: kpiTitle.trim(),
        baseline_value: Number(baselineValue),
        target_value: Number(targetValue),
        achieved_value: Number(achievedValue),
        reporting_period: reportingPeriod.trim(),
        narrative: narrative.trim(),
      });

      setFeedback({
        type: "success",
        message: "KPI saved to BIU database.",
      });
      setAreaOfFocus("");
      setObjective("");
      setKpiTitle("");
      setBaselineValue(0);
      setAchievedValue(0);
      setNarrative("");
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Failed to save KPI.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm"
    >
      <h2 className="text-base font-bold text-slate-900">Log Departmental KPI</h2>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Department
        </label>
        <select
          value={departmentName}
          onChange={(e) => setDepartmentName(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 bg-white"
        >
          {departments.map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Area of Focus
        </label>
        <input
          type="text"
          required
          value={areaOfFocus}
          onChange={(e) => setAreaOfFocus(e.target.value)}
          placeholder="e.g., Data Quality & Reporting"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Objective
        </label>
        <input
          type="text"
          required
          value={objective}
          onChange={(e) => setObjective(e.target.value)}
          placeholder="e.g., Timely submission of unit indicators"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          KPI Title
        </label>
        <input
          type="text"
          required
          value={kpiTitle}
          onChange={(e) => setKpiTitle(e.target.value)}
          placeholder="e.g., Monthly M&E reports submitted on time"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800"
        />
      </div>

      <div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Baseline
            </label>
            <input
              type="number"
              step="any"
              min="0"
              required
              value={baselineValue}
              onChange={(e) => setBaselineValue(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-800"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Target
            </label>
            <input
              type="number"
              step="any"
              min="0"
              required
              value={targetValue}
              onChange={(e) => setTargetValue(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-800"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Achieved
            </label>
            <input
              type="number"
              step="any"
              min="0"
              required
              value={achievedValue}
              onChange={(e) => setAchievedValue(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-800"
            />
          </div>
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">
          Progress vs. Baseline:{" "}
          <span className="font-mono font-semibold text-slate-700">
            {previewRate}%
          </span>
        </p>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Reporting Period
        </label>
        <input
          type="text"
          required
          value={reportingPeriod}
          onChange={(e) => setReportingPeriod(e.target.value)}
          placeholder="e.g., Q4 2026"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-800"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Narrative / Notes
        </label>
        <textarea
          rows={3}
          value={narrative}
          onChange={(e) => setNarrative(e.target.value)}
          placeholder="Context, bottlenecks, or verification notes..."
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800"
        />
      </div>

      {feedback && (
        <p
          className={`text-xs rounded-lg p-2.5 ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {feedback.message}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-xl bg-slate-900 text-white py-2.5 px-4 text-sm font-semibold hover:bg-slate-800 disabled:opacity-50 transition"
      >
        {submitting ? "Saving..." : "Save KPI"}
      </button>
    </form>
  );
}