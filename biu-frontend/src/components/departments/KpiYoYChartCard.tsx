"use client";

import React from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type KpiYoYPoint = {
  period: string;
  achieved: number;
  target: number;
  achievement_rate: number;
  yoy_delta_pct?: number | null;
};

export type KpiYoYSeries = {
  kpi_title: string;
  unit?: string;
  latest_achievement_rate?: number | null;
  latest_rate?: number | null;
  latest_period?: string | null;
  yoy_delta_pct?: number | null;
  points: KpiYoYPoint[];
};

function formatRate(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? `${value.toFixed(1)}%`
    : "—";
}

export function KpiYoYChartCard({ series }: { series: KpiYoYSeries }) {
  const points = Array.isArray(series?.points) ? series.points : [];
  const latestRate =
    typeof series?.latest_rate === "number" && Number.isFinite(series.latest_rate)
      ? series.latest_rate
      : typeof series?.latest_achievement_rate === "number" &&
          Number.isFinite(series.latest_achievement_rate)
        ? series.latest_achievement_rate
        : 0;

  const latestPeriod =
    series?.latest_period || points[points.length - 1]?.period || "Latest";

  const delta =
    typeof series?.yoy_delta_pct === "number" && Number.isFinite(series.yoy_delta_pct)
      ? series.yoy_delta_pct
      : null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {series?.unit || "KPI"}
          </p>
          <h5 className="text-sm font-bold text-slate-900">
            {series?.kpi_title || "Untitled KPI"}
          </h5>
        </div>
        {delta !== null && (
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-mono font-semibold ${
              delta >= 0
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-700"
            }`}
          >
            {delta >= 0 ? `+${delta.toFixed(1)}%` : `${delta.toFixed(1)}%`} YoY
          </span>
        )}
      </div>

      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-bold font-mono text-slate-900">
          {latestRate.toFixed(1)}%
        </span>
        <span className="text-xs text-slate-500">
          vs 100% target ({latestPeriod})
        </span>
      </div>

      <div className="h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="period" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <ReferenceLine y={100} stroke="#10b981" strokeDasharray="4 4" />
            <Tooltip
              formatter={(value) => [
                formatRate(typeof value === "number" ? value : Number(value)),
                "Achievement",
              ]}
            />
            <Line
              type="monotone"
              dataKey="achievement_rate"
              stroke="#0f172a"
              strokeWidth={2}
              dot={{ r: 3 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
