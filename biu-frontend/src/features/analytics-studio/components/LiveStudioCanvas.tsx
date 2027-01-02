"use client";

import React, { useMemo } from "react";
import type { ColumnProfile, StudioHeaderMeta, StudioSlot } from "../types/studio";
import { aggregateValues, parseNumericValue } from "../utils/transformSeries";

export interface CategoricalSummary {
  column: string;
  items: { label: string; count: number; share: number }[];
}

interface LiveStudioCanvasProps {
  scope: string;
  header: StudioHeaderMeta;
  quartoMode: boolean;
  filename?: string | null;
  rowCount?: number;
  columns: ColumnProfile[];
  rows: Record<string, unknown>[];
  previewRows: Record<string, unknown>[];
  slots: StudioSlot[];
  selectedSlotId?: string;
  categoricalSummaries: CategoricalSummary[];
  onSelectSlot: (slotId: string) => void;
  onRemoveSlot?: (slotId: string) => void;
  onSelectAndComputeKpi: (slotId: string) => void;
  onRefreshClear: () => void;
  onExportSummary: (summaryText: string) => void;
}

const DEFAULT_KPI_OUTLINE: StudioSlot[] = Array.from({ length: 7 }, (_, i) => ({
  slotId: `kpi-${i + 1}`,
  band: "kpi",
  chartType: "card",
  title: `KPI ${i + 1}`,
  aggregation: "mean",
  column: null,
  unit: "",
  caption: "Click to configure in sidebar",
  cachedValue: null,
}));

const DEFAULT_CHART_OUTLINE: StudioSlot[] = [
  { slotId: "chart-1", band: "chart", chartType: "bar", title: "Primary Distribution", column: null },
  { slotId: "chart-2", band: "chart", chartType: "yoy_dual_line", title: "YoY Trend Comparison", column: null },
  { slotId: "chart-3", band: "chart", chartType: "pie", title: "Category Share", column: null },
  { slotId: "chart-4", band: "chart", chartType: "indicator", title: "Target Attainment", column: null },
  { slotId: "chart-5", band: "chart", chartType: "table", title: "Cohort Breakdown", column: null },
];

function formatValue(val: unknown): string {
  if (val === null || val === undefined || val === "") return "ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â";
  if (typeof val === "number") {
    if (!Number.isFinite(val)) return "ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â";
    return Math.abs(val) >= 1000
      ? val.toLocaleString(undefined, { maximumFractionDigits: 2 })
      : val.toLocaleString(undefined, { maximumFractionDigits: 3 });
  }
  return String(val);
}

function resolveLogoSrc(imageUrl?: string | null): string {
  if (!imageUrl) return "/national-emblem-symbol_141130-4720.jpg";
  if (imageUrl.startsWith("http") || imageUrl.startsWith("/") || imageUrl.startsWith("data:")) {
    return imageUrl;
  }
  return `/${imageUrl.replace(/^\/+/, "")}`;
}

function renderChartGraphic(
  slot: StudioSlot,
  rows: Record<string, unknown>[],
  columns: ColumnProfile[]
) {
  const numericCols = columns.filter((c) => c.type === "numeric").map((c) => c.name);
  const categoryCols = columns.filter((c) => c.type !== "numeric").map((c) => c.name);
  const yCol = slot.column || numericCols[0] || "";
  const xCol = categoryCols[0] || columns[0]?.name || "";

  if (!rows.length) {
    return (
      <div className="flex h-40 items-center justify-center rounded border border-dashed border-[#243B53] text-xs text-[#94A3B8]">
        Upload a dataset to plot {slot.chartType}.
      </div>
    );
  }

  if (slot.chartType === "table") {
    const cols = columns.slice(0, 4).map((c) => c.name);
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[11px] text-[#CBD5E1]">
          <thead>
            <tr className="border-b border-[#243B53] text-[#94A3B8]">
              {cols.map((c) => (
                <th key={c} className="py-1.5 pr-2 font-medium">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 5).map((r, i) => (
              <tr key={i} className="border-b border-[#1B2F45]">
                {cols.map((c) => (
                  <td key={c} className="py-1 pr-2 truncate max-w-[140px]">{String(r[c] ?? "Ã¢â‚¬â€")}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (slot.chartType === "pie") {
    const counts = new Map<string, number>();
    for (const r of rows) {
      const k = String(r[xCol] ?? "Unspecified").trim() || "Unspecified";
      const v = yCol ? parseNumericValue(r[yCol]) : 1;
      counts.set(k, (counts.get(k) ?? 0) + (Number.isFinite(v) && v > 0 ? v : 1));
    }
    const entries = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const total = entries.reduce((acc, [, v]) => acc + v, 0) || 1;
    const palette = ["#38BDF8", "#34D399", "#FBBF24", "#A78BFA", "#F87171"];
    let offset = 0;
    const r = 34;
    const circ = 2 * Math.PI * r;

    return (
      <div className="flex items-center gap-4">
        <svg viewBox="0 0 100 100" className="h-32 w-32 shrink-0">
          {entries.map(([label, val], i) => {
            const frac = val / total;
            const dash = frac * circ;
            const el = (
              <circle
                key={label}
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke={palette[i % palette.length]}
                strokeWidth="16"
                strokeDasharray={`${dash} ${circ}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 50 50)"
              />
            );
            offset += dash;
            return el;
          })}
        </svg>
        <div className="space-y-1 text-[11px]">
          {entries.map(([label, val], i) => (
            <div key={label} className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: palette[i % palette.length] }} />
              <span className="truncate max-w-[130px] text-[#E2E8F0]">{label}</span>
              <span className="text-[#94A3B8]">{((val / total) * 100).toFixed(1)}%</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (slot.chartType === "indicator") {
    const vals = yCol ? rows.map((r) => parseNumericValue(r[yCol])).filter(Number.isFinite) : [];
    const val = vals.length ? (aggregateValues(vals, slot.aggregation ?? "mean") ?? 0) : rows.length;
    const maxVal = Math.max(100, ...(vals.length ? vals : [val]));
    const pct = Math.max(0, Math.min(100, (val / maxVal) * 100));
    return (
      <div className="flex flex-col items-center justify-center py-2">
        <svg viewBox="0 0 160 90" className="w-44">
          <path d="M 15 80 A 65 65 0 0 1 145 80" fill="none" stroke="#1E3A5F" strokeWidth="14" strokeLinecap="round" />
          <path
            d="M 15 80 A 65 65 0 0 1 145 80"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray="204"
            strokeDashoffset={204 - (204 * pct) / 100}
          />
        </svg>
        <div className="text-lg font-semibold text-[#F8FAFC]">{formatValue(val)}</div>
        <div className="text-[11px] text-[#94A3B8]">{yCol || "row count"} ({pct.toFixed(0)}% scale)</div>
      </div>
    );
  }

  // Default: bar or yoy_dual_line SVG plot
  const points = rows.slice(0, 12).map((r, idx) => {
    const v = yCol ? parseNumericValue(r[yCol]) : 1;
    return {
      label: String(r[xCol] ?? idx + 1).slice(0, 8),
      value: Number.isFinite(v) ? v : 0,
    };
  });
  const maxV = Math.max(1, ...points.map((p) => Math.abs(p.value)));

  if (slot.chartType === "yoy_dual_line") {
    const w = 320;
    const h = 130;
    const coords = points.map((p, i) => {
      const x = points.length > 1 ? (i / (points.length - 1)) * (w - 24) + 12 : w / 2;
      const y = h - 18 - (Math.max(0, p.value) / maxV) * (h - 34);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-36">
        <line x1="12" y1={h - 18} x2={w - 12} y2={h - 18} stroke="#243B53" strokeWidth="1" />
        <polyline fill="none" stroke="#38BDF8" strokeWidth="2.5" points={coords.join(" ")} />
      </svg>
    );
  }

  return (
    <div className="flex h-36 items-end gap-1.5 pt-3">
      {points.map((p, i) => {
        const pct = Math.max(4, (Math.abs(p.value) / maxV) * 100);
        return (
          <div key={i} className="flex flex-1 flex-col items-center gap-1 min-w-0">
            <div className="w-full rounded-t bg-[#38BDF8]/80" style={{ height: `${pct}%` }} title={`${p.label}: ${p.value}`} />
            <span className="w-full truncate text-center text-[9px] text-[#94A3B8]">{p.label}</span>
          </div>
        );
      })}
    </div>
  );
}

export const LiveStudioCanvas: React.FC<LiveStudioCanvasProps> = ({
  scope,
  header,
  quartoMode,
  filename,
  rowCount = 0,
  columns,
  rows,
  previewRows,
  slots,
  selectedSlotId,
  categoricalSummaries,
  onSelectSlot,
  
  onRemoveSlot,onSelectAndComputeKpi,
  onRefreshClear,
  onExportSummary,
}) => {
  const computeSlotValue = (slot: StudioSlot): unknown => {
    if (slot.column && rows.length > 0) {
      const agg = slot.aggregation ?? "mean";
      if (agg === "count") return rows.length;
      const nums = rows
        .map((r) => parseNumericValue(r[slot.column!]))
        .filter((n) => Number.isFinite(n));
      if (nums.length > 0) {
        const computed = aggregateValues(nums, agg);
        if (computed !== null) return computed;
      }
    }
    return slot.cachedValue ?? null;
  };

  const kpiSlots = useMemo(() => {
    const existing = slots.filter((s) => s.band === "kpi");
    const base = DEFAULT_KPI_OUTLINE.map((fallback, idx) => {
      const slot = existing[idx] ?? fallback;
      return { ...slot, cachedValue: computeSlotValue(slot) };
    });
    const extra = existing.slice(DEFAULT_KPI_OUTLINE.length).map((slot) => ({
      ...slot,
      cachedValue: computeSlotValue(slot),
    }));
    return [...base, ...extra];
  }, [slots, rows]);

  const chartSlots = useMemo(() => {
    const existing = slots.filter((s) => s.band === "chart");
    const base = DEFAULT_CHART_OUTLINE.map((fallback, idx) => existing[idx] ?? fallback);
    const extra = existing.slice(DEFAULT_CHART_OUTLINE.length);
    return [...base, ...extra];
  }, [slots]);

  const tableRows = previewRows.length > 0 ? previewRows.slice(0, 4) : rows.slice(0, 4);
  const logoSrc = resolveLogoSrc(header?.imageUrl);

  const buildAnalysisSummary = () => {
    const lines: string[] = [
      `BIU Analytics Studio ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Scope: ${scope}`,
      `Title: ${header?.title || "BIU Executive Analytics Outline"}`,
      `Subtitle: ${header?.subtitle || "Institutional Slate Reporting View"}`,
      `Dataset: ${filename || "None loaded"} (${rowCount || rows.length} rows, ${columns.length} cols)`,
      `Mode: ${quartoMode ? "Quarto Report" : "Live Studio"}`,
      "",
      "KPI Summary:",
      ...kpiSlots.map(
        (k) =>
          `- ${k.title} [${k.aggregation ?? "mean"}]: ${formatValue(k.cachedValue)} ${k.unit ?? ""} (${k.column ?? "unbound"})`
      ),
      "",
      "Chart Slots:",
      ...chartSlots.map((c) => `- ${c.slotId}: ${c.title} (${c.chartType}, col: ${c.column ?? "unbound"})`),
    ];

    if (categoricalSummaries.length > 0) {
      lines.push("", "Categorical Highlights:");
      for (const cat of categoricalSummaries.slice(0, 3)) {
        const top = cat.items
          .slice(0, 3)
          .map((i) => `${i.label} ${i.share.toFixed(1)}%`)
          .join(", ");
        lines.push(`- ${cat.column}: ${top}`);
      }
    }
    return lines.join("\n");
  };

  return (
    <div className="flex-1 min-w-0 space-y-5 rounded-xl border border-[#243B53] bg-[#0B1724] p-4 sm:p-5 text-[#F8FAFC]">
      {/* Pre-configured Institutional Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#243B53] bg-[#13263A] px-5 py-4">
        <div className="flex items-center gap-4 min-w-0">
          <img
            src={logoSrc}
            alt="BIU Emblem"
            onError={(e) => {
              const img = e.currentTarget;
              if (img.dataset.fallbackApplied) return;
              img.dataset.fallbackApplied = "1";
              img.src = "/national-emblem-symbol_141130-4720.jpg";
            }}
            className="h-12 w-12 shrink-0 rounded-lg border border-[#334E68] bg-[#0B1724] object-contain p-1"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-lg font-semibold text-white">
                {header?.title?.trim() || "BIU Executive Analytics Outline"}
              </h1>
              <span className="rounded-full bg-[#0F766E]/25 px-2.5 py-0.5 text-[11px] font-medium text-[#5EEAD4]">
                {scope}
              </span>
              {quartoMode && (
                <span className="rounded-full bg-[#C27803]/25 px-2.5 py-0.5 text-[11px] font-semibold text-[#FCD34D]">
                  Quarto Report
                </span>
              )}
            </div>
            <p className="truncate text-xs text-[#CBD5E1]">
              {header?.subtitle?.trim() ||
                (filename
                  ? `${filename} Â· ${(rowCount || rows.length).toLocaleString()} rows`
                  : "Click any KPI card or chart box to open its prompt in the sidebar")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={onRefreshClear}
            className="rounded-lg border border-[#334E68] bg-[#1B334D] px-3 py-1.5 text-xs font-semibold text-[#E2E8F0] hover:bg-[#244263]"
          >
            Refresh / Clear
          </button>
          <button
            type="button"
            onClick={() => onExportSummary(buildAnalysisSummary())}
            className="rounded-lg bg-[#C27803] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#D97706]"
          >
            Export Summary
          </button>
        </div>
      </header>

      {/* 7 Pre-set KPI Cards (click opens sidebar prompt) */}
      <section aria-label="KPI Cards" className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-7">
        {kpiSlots.map((slot) => {
          const isSelected = slot.slotId === selectedSlotId;
          return (
            <div role="button" tabIndex={0}
              key={slot.slotId}
              onClick={() => onSelectAndComputeKpi(slot.slotId)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelectAndComputeKpi(slot.slotId); } }}
              className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                isSelected
                  ? "border-[#F59E0B] bg-[#1B3550] ring-2 ring-[#F59E0B]/30"
                  : "border-[#243B53] bg-[#13263A] hover:border-[#0F766E] hover:bg-[#172E46]"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-[#CBD5E1]">
                  {slot.title}{onRemoveSlot && (<button type="button" title="Delete card" onClick={(e) => { e.stopPropagation(); onRemoveSlot(slot.slotId); }} className="ml-2 rounded px-1.5 py-0.5 text-[10px] text-rose-300 hover:bg-rose-950/60">Ã—</button>)}
                </span>
                <span className="rounded bg-[#0F766E]/25 px-1.5 py-0.5 text-[10px] font-semibold text-[#5EEAD4]">
                  {slot.aggregation ?? "mean"}
                </span>
              </div>
              <div className="my-2 flex items-baseline gap-1">
                <span className="text-xl font-bold tabular-nums text-white">
                  {formatValue(slot.cachedValue)}
                </span>
                {slot.unit && <span className="text-xs text-[#94A3B8]">{slot.unit}</span>}
              </div>
              <div className="truncate text-[11px] text-[#94A3B8]">
                {slot.column ? `${slot.column} Â· ` : ""}
                {slot.caption || "Edit in sidebar"}
              </div>
            </div>
          );
        })}
      </section>

      {/* 5 Pre-set Chart Boxes (click opens sidebar prompt) */}
      <section aria-label="Chart Slots" className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
        {chartSlots.map((slot) => {
          const isSelected = slot.slotId === selectedSlotId;
          return (
            <div role="button" tabIndex={0}
              key={slot.slotId}
              onClick={() => onSelectSlot(slot.slotId)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelectSlot(slot.slotId); } }}
              className={`flex min-h-[210px] flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                isSelected
                  ? "border-[#F59E0B] bg-[#1B3550] ring-2 ring-[#F59E0B]/30"
                  : "border-[#243B53] bg-[#13263A] hover:border-[#0F766E] hover:bg-[#172E46]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold text-white">{slot.title}{onRemoveSlot && (<button type="button" title="Delete card" onClick={(e) => { e.stopPropagation(); onRemoveSlot(slot.slotId); }} className="ml-2 rounded px-1.5 py-0.5 text-[10px] text-rose-300 hover:bg-rose-950/60">Ã—</button>)}</span>
                <span className="rounded border border-[#334E68] bg-[#0B1724] px-1.5 py-0.5 text-[10px] font-medium text-[#93C5FD]">
                  {slot.chartType}
                </span>
              </div>

              <div className="my-3 flex-1 rounded-lg border border-dashed border-[#334E68] bg-[#0B1724]/80 p-2.5">{renderChartGraphic(slot, rows, columns)}</div>

              <div className="text-[11px] text-[#5EEAD4]">Click box to configure in sidebar ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢</div>
            </div>
          );
        })}
      </section>

      {/* Categorical Breakdowns */}
      <section aria-label="Categorical Breakdowns" className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {categoricalSummaries.length > 0 ? (
          categoricalSummaries.slice(0, 3).map((cat, idx) => (
            <div key={cat.column} className="rounded-xl border border-[#243B53] bg-[#13263A] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-white">{cat.column}</h2>
                <span className="text-[11px] text-[#94A3B8]">Top shares</span>
              </div>
              {cat.items.map((item) => (
                <div key={item.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="truncate text-[#E2E8F0]">{item.label}</span>
                    <span className="tabular-nums text-[#94A3B8]">
                      {item.count} ({item.share.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0B1724]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, item.share)}%`,
                        backgroundColor: idx === 1 ? "#0F766E" : "#C27803",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ))
        ) : (
          <div className="md:col-span-3 rounded-xl border border-dashed border-[#243B53] bg-[#13263A] p-4 text-xs text-[#94A3B8]">
            Categorical breakdown cards populate automatically once a dataset is uploaded.
          </div>
        )}
      </section>

      {/* 4-Row Reference Preview Table */}
      <section className="rounded-xl border border-[#243B53] bg-[#13263A] p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-white">
            Reference Preview (4 Rows)
          </h2>
          <span className="text-[11px] text-[#94A3B8]">{columns.length} columns</span>
        </div>
        {columns.length > 0 && tableRows.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#243B53] bg-[#0B1724] text-[#CBD5E1]">
                  {columns.map((col) => (
                    <th key={col.name} className="whitespace-nowrap px-3 py-2 font-semibold">
                      {col.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableRows.map((row, rIdx) => (
                  <tr key={rIdx} className="border-b border-[#243B53]/60 last:border-none">
                    {columns.map((col) => (
                      <td key={col.name} className="whitespace-nowrap px-3 py-2 tabular-nums text-[#E2E8F0]">
                        {formatValue(row[col.name])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-[#243B53] bg-[#0B1724] p-4 text-xs text-[#94A3B8]">
            No preview rows loaded yet.
          </div>
        )}
      </section>
    </div>
  );
};