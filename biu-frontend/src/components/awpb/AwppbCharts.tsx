"use client";

import React from "react";
import type { AwppbAnalysisBucket } from "@/types/awpb";

export interface AwppbTrendPoint {
  period: string;
  budget: number;
  disbursed: number;
  pct_achieved?: number;
}

interface AwppbChartsProps {
  byDepartment: AwppbAnalysisBucket[];
  byCategory: AwppbAnalysisBucket[];
  byStateHq: AwppbAnalysisBucket[];
  byPeriod?: AwppbTrendPoint[];
}

function TrendLineCard({
  title,
  subtitle,
  points,
}: {
  title: string;
  subtitle: string;
  points: AwppbTrendPoint[];
}) {
  const width = 640;
  const height = 220;
  const pad = { top: 18, right: 20, bottom: 38, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  if (points.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
        <div className="mt-6 rounded-lg border border-dashed border-slate-200 py-10 text-center text-xs text-slate-400">
          No data available for trend line.
        </div>
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...points.flatMap((p) => [Number(p.budget || 0), Number(p.disbursed || 0)])
  );

  const xAt = (idx: number) =>
    points.length === 1
      ? pad.left + plotW / 2
      : pad.left + (idx / (points.length - 1)) * plotW;

  const yAt = (val: number) =>
    pad.top + plotH - (Math.max(0, val) / maxVal) * plotH;

  const budgetPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xAt(i)} ${yAt(Number(p.budget || 0))}`)
    .join(" ");

  const disbursedPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xAt(i)} ${yAt(Number(p.disbursed || 0))}`)
    .join(" ");

  const yTicks = [0, 0.5, 1].map((ratio) => ({
    ratio,
    y: pad.top + plotH - ratio * plotH,
    label: Math.round(maxVal * ratio).toLocaleString(),
  }));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0f3359]" />
            Budget
          </span>
          <span className="inline-flex items-center gap-1.5 text-teal-700">
            <span className="h-2.5 w-2.5 rounded-full bg-teal-600" />
            Disbursed
          </span>
        </div>
      </div>

      <div className="mt-3 overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-56 w-full min-w-[460px]"
          role="img"
          aria-label={title}
        >
          {yTicks.map((t) => (
            <g key={t.ratio}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={t.y}
                y2={t.y}
                stroke="#e2e8f0"
                strokeDasharray="4 4"
              />
              <text
                x={pad.left - 8}
                y={t.y + 4}
                textAnchor="end"
                fontSize="10"
                fill="#64748b"
              >
                {t.label}
              </text>
            </g>
          ))}

          <path
            d={budgetPath}
            fill="none"
            stroke="#0f3359"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={disbursedPath}
            fill="none"
            stroke="#0d9488"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {points.map((p, i) => {
            const x = xAt(i);
            const yB = yAt(Number(p.budget || 0));
            const yD = yAt(Number(p.disbursed || 0));
            return (
              <g key={`${p.period}-${i}`}>
                <circle cx={x} cy={yB} r="4" fill="#0f3359" />
                <circle cx={x} cy={yD} r="4" fill="#0d9488" />
                <text
                  x={x}
                  y={height - 12}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#475569"
                >
                  {p.period.length > 14 ? `${p.period.slice(0, 13)}…` : p.period}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function toTrendPoints(buckets: AwppbAnalysisBucket[]): AwppbTrendPoint[] {
  return buckets.map((b) => ({
    period: b.label,
    budget: Number(b.total_budget || 0),
    disbursed: Number(b.total_disbursed || 0),
    pct_achieved: Number(b.pct_achieved || 0),
  }));
}

export function AwppbCharts({
  byDepartment,
  byCategory,
  byStateHq,
  byPeriod,
}: AwppbChartsProps) {
  const periodPoints =
    byPeriod && byPeriod.length > 0 ? byPeriod : toTrendPoints(byDepartment);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <TrendLineCard
        title="Budget vs. Disbursed Trend"
        subtitle={
          byPeriod && byPeriod.length > 0
            ? "Period-over-period trajectory"
            : "Department trajectory (connect byPeriod for Qt1–Qt4 trends)"
        }
        points={periodPoints}
      />
      <TrendLineCard
        title="By Department"
        subtitle="Planned budget vs. actual disbursement"
        points={toTrendPoints(byDepartment)}
      />
      <TrendLineCard
        title="By Category"
        subtitle="Category-level spending curve"
        points={toTrendPoints(byCategory)}
      />
      <TrendLineCard
        title="By State / HQ"
        subtitle="Location-level budget vs. disbursement"
        points={toTrendPoints(byStateHq)}
      />
    </div>
  );
}