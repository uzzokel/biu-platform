"use client";

import {useEffect, useMemo, useState, useRef} from "react";
import {
  Responsive,
  useContainerWidth,
  type Layout,
  type LayoutItem,
  type ResponsiveLayouts,
} from "react-grid-layout";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import type { StudioAggregation, StudioWidget, StudioWidgetType } from "../types/studioGrid";

export interface DynamicStudioGridProps {
  columns: string[];
  rows: Array<Record<string, unknown>>;
  storageScope?: string;
  widgets?: StudioWidget[];
  selectedWidgetId?: string | null;
  onSelectWidget?: (id: string) => void;
  onAddWidget?: (type: StudioWidgetType, atPosition?: { x: number; y: number }) => void;
  onRemoveWidget?: (id: string) => void;
}

const DEFAULT_WIDGETS: StudioWidget[] = [
  { id: "kpi-1", type: "kpi", title: "Record Count", unit: "rows", aggregation: "count" },
  { id: "kpi-2", type: "kpi", title: "Primary Metric", unit: "", aggregation: "sum" },
  { id: "chart-bar", type: "bar", title: "Breakdown by Category", aggregation: "sum" },
  { id: "chart-line", type: "line", title: "Trend Across Records", aggregation: "avg" },
];

const DEFAULT_LAYOUT: LayoutItem[] = [
  { i: "kpi-1", x: 0, y: 0, w: 3, h: 2, minW: 2, minH: 2 },
  { i: "kpi-2", x: 3, y: 0, w: 3, h: 2, minW: 2, minH: 2 },
  { i: "chart-bar", x: 0, y: 2, w: 6, h: 5, minW: 4, minH: 4 },
  { i: "chart-line", x: 6, y: 2, w: 6, h: 5, minW: 4, minH: 4 },
];

function toNumber(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const cleaned = val.replace(/[,%\s]/g, "");
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function buildLayoutForWidgets(widgets: StudioWidget[], existing: LayoutItem[]): LayoutItem[] {
  const byId = new Map(existing.map((item) => [item.i, item]));
  return widgets.map((w, idx) => {
    const prev = byId.get(w.id);
    if (prev) return prev;
    const isKpi = w.type === "kpi";
    return {
      i: w.id,
      x: (idx * 3) % 12,
      y: Math.floor(idx / 4) * 5 + (isKpi ? 0 : 2),
      w: isKpi ? 3 : 6,
      h: isKpi ? 2 : 5,
      minW: isKpi ? 2 : 4,
      minH: isKpi ? 2 : 4,
    };
  });
}

export function DynamicStudioGrid({
  columns,
  rows,
  storageScope = "default",
  widgets: externalWidgets,
  selectedWidgetId,
  onSelectWidget,
  onAddWidget,
  onRemoveWidget,
}: DynamicStudioGridProps) {
  const storageKey = `biu_studio_grid_v2_${storageScope || "default"}`;
  const [internalWidgets, setInternalWidgets] = useState<StudioWidget[]>(DEFAULT_WIDGETS);
  const widgets = externalWidgets ?? internalWidgets;

  const [layout, setLayout] = useState<LayoutItem[]>(() =>
    buildLayoutForWidgets(DEFAULT_WIDGETS, DEFAULT_LAYOUT)
  );
  const { width, containerRef, mounted } = useContainerWidth();

  const numericColumns = useMemo(() => {
    return columns.filter((col) =>
      rows.some((r) => toNumber(r[col]) !== null)
    );
  }, [columns, rows]);

  const lastLayoutKeyRef = useRef<string>("");
  const lastStorageKeyRef = useRef<string>(storageKey);

  useEffect(() => {
    const keyChanged = lastStorageKeyRef.current !== storageKey;
    if (keyChanged) {
      lastStorageKeyRef.current = storageKey;
      lastLayoutKeyRef.current = "";
    }

    let nextLayout: LayoutItem[] = buildLayoutForWidgets(widgets, DEFAULT_LAYOUT);
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as LayoutItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          nextLayout = buildLayoutForWidgets(widgets, parsed);
        }
      }
    } catch {
      // ignore corrupted storage
    }

    const serialized = JSON.stringify(nextLayout);
    if (serialized !== lastLayoutKeyRef.current) {
      lastLayoutKeyRef.current = serialized;
      setLayout(nextLayout);
    }
  }, [storageKey, widgets]);

  const handleLayoutChange = (nextLayout: Layout) => {
    const items = Array.from(nextLayout) as LayoutItem[];
    const serialized = JSON.stringify(items);
    if (serialized === lastLayoutKeyRef.current) return;
    lastLayoutKeyRef.current = serialized;
    setLayout(items);
    try {
      localStorage.setItem(storageKey, serialized);
    } catch {
      // ignore storage errors
    }
  };

  const handleAdd = (type: StudioWidgetType) => {
    if (onAddWidget) {
      onAddWidget(type);
      return;
    }
    const id = `${type}-${Date.now()}`;
    const next: StudioWidget = {
      id,
      type,
      title: `${type.toUpperCase()} Widget`,
      aggregation: type === "kpi" ? "count" : "sum",
    };
    setInternalWidgets((prev) => [...prev, next]);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const droppedType = e.dataTransfer.getData("application/x-studio-widget") as StudioWidgetType;
    if (!droppedType) return;
    handleAdd(droppedType);
  };

  const resetLayout = () => {
    if (!externalWidgets) {
      setInternalWidgets(DEFAULT_WIDGETS);
    }
    const fresh = buildLayoutForWidgets(externalWidgets ?? DEFAULT_WIDGETS, DEFAULT_LAYOUT);
    const serialized = JSON.stringify(fresh);
    lastLayoutKeyRef.current = serialized;
    setLayout(fresh);
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  };

  const computeWidget = (widget: StudioWidget) => {
    const agg: StudioAggregation = widget.aggregation ?? (widget.type === "kpi" ? "count" : "sum");
    const metricCol =
      widget.metricColumn && columns.includes(widget.metricColumn)
        ? widget.metricColumn
        : numericColumns[0];
    const catCol =
      widget.categoryColumn && columns.includes(widget.categoryColumn)
        ? widget.categoryColumn
        : columns.find((c) => c !== metricCol) ?? columns[0];

    if (widget.type === "kpi") {
      if (rows.length === 0) return { kpiText: "—", series: [] as Array<{ label: string; value: number }> };
      if (agg === "count" || !metricCol) {
        return { kpiText: rows.length.toLocaleString(), series: [] };
      }
      const nums = rows.map((r) => toNumber(r[metricCol])).filter((n): n is number => n !== null);
      if (nums.length === 0) return { kpiText: "0", series: [] };
      const sum = nums.reduce((a, b) => a + b, 0);
      const val = agg === "avg" ? sum / nums.length : sum;
      return {
        kpiText: val.toLocaleString(undefined, { maximumFractionDigits: 2 }),
        series: [],
      };
    }

    if (rows.length === 0 || !catCol) {
      return { kpiText: "", series: [] as Array<{ label: string; value: number }> };
    }

    const buckets = new Map<string, { sum: number; count: number }>();
    for (const row of rows) {
      const key = String(row[catCol] ?? "Unspecified");
      const entry = buckets.get(key) ?? { sum: 0, count: 0 };
      entry.count += 1;
      if (agg !== "count" && metricCol) {
        const n = toNumber(row[metricCol]);
        if (n !== null) entry.sum += n;
      }
      buckets.set(key, entry);
    }

    const series = Array.from(buckets.entries())
      .slice(0, 12)
      .map(([label, b]) => ({
        label,
        value:
          agg === "count"
            ? b.count
            : agg === "avg"
              ? b.count > 0
                ? Number((b.sum / b.count).toFixed(2))
                : 0
              : Number(b.sum.toFixed(2)),
      }));

    return { kpiText: "", series };
  };

  const layouts: ResponsiveLayouts = { lg: layout };

  return (
    <div
      ref={containerRef}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      className="flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-300">
          {rows.length > 0
            ? `Computed from ${rows.length.toLocaleString()} rows · ${columns.length} columns`
            : "No dataset loaded — upload data above to compute live metrics"}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleAdd("kpi")}
            className="rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs text-slate-100 hover:bg-slate-700"
          >
            + KPI
          </button>
          <button
            type="button"
            onClick={() => handleAdd("bar")}
            className="rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs text-slate-100 hover:bg-slate-700"
          >
            + Bar
          </button>
          <button
            type="button"
            onClick={resetLayout}
            className="rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs text-slate-100 hover:bg-slate-700"
          >
            Reset Layout
          </button>
        </div>
      </div>

      {mounted && (
        <Responsive
          className="layout"
          width={width}
          layouts={layouts}
          breakpoints={{ lg: 1024, md: 768, sm: 480, xs: 0 }}
          cols={{ lg: 12, md: 8, sm: 4, xs: 2 }}
          rowHeight={56}
          dragConfig={{ handle: ".drag-handle" }}
          onLayoutChange={handleLayoutChange}
        >
          {widgets.map((widget) => {
            const { kpiText, series } = computeWidget(widget);
            const isSelected = selectedWidgetId === widget.id;

            return (
              <div
                key={widget.id}
                onClick={() => onSelectWidget?.(widget.id)}
                className={`flex flex-col overflow-hidden rounded-xl border bg-[#0F2032] p-3 text-slate-100 ${
                  isSelected ? "border-sky-400" : "border-slate-700"
                }`}
              >
                <div className="drag-handle mb-2 flex cursor-move items-center justify-between gap-2 text-xs font-semibold text-slate-300">
                  <span className="truncate">{widget.title}</span>
                  <div className="flex items-center gap-2">
                    {onRemoveWidget && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveWidget(widget.id);
                        }}
                        className="text-slate-400 hover:text-rose-300"
                        title="Remove widget"
                      >
                        ×
                      </button>
                    )}
                    <span className="text-slate-500">::</span>
                  </div>
                </div>

                {widget.type === "kpi" ? (
                  <div className="flex flex-1 flex-col justify-center">
                    <div className="text-2xl font-bold text-white">
                      {kpiText}
                      {widget.unit ? (
                        <span className="ml-1.5 text-xs font-normal text-slate-400">
                          {widget.unit}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1 text-[11px] text-emerald-400">
                      {(widget.aggregation ?? "count").toUpperCase()}
                      {widget.metricColumn ? ` · ${widget.metricColumn}` : ""}
                    </div>
                  </div>
                ) : series.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center text-xs text-slate-400">
                    Upload a dataset or pick columns to render chart
                  </div>
                ) : (
                  <div className="min-h-[160px] min-w-0 flex-1">
                    <ResponsiveContainer width="100%" height="100%">
                      {widget.type === "bar" ? (
                        <BarChart data={series}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#243B53" />
                          <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                          <YAxis stroke="#94A3B8" fontSize={11} />
                          <Tooltip />
                          <Bar isAnimationActive={false} dataKey="value" fill="#38BDF8" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      ) : widget.type === "line" ? (
                        <LineChart data={series}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#243B53" />
                          <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                          <YAxis stroke="#94A3B8" fontSize={11} />
                          <Tooltip />
                          <Line isAnimationActive={false} type="monotone" dataKey="value" stroke="#34D399" strokeWidth={2} />
                        </LineChart>
                      ) : (
                        <AreaChart data={series}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#243B53" />
                          <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                          <YAxis stroke="#94A3B8" fontSize={11} />
                          <Tooltip />
                          <Area isAnimationActive={false}
                            type="monotone"
                            dataKey="value"
                            stroke="#818CF8"
                            fill="#818CF8"
                            fillOpacity={0.25}
                          />
                        </AreaChart>
                      )}
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            );
          })}
        </Responsive>
      )}
    </div>
  );
}