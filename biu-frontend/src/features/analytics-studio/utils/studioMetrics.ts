import type { KpiMetric, StudioSlotConfig } from "../types/studio";

export const KPI_SLOT_IDS = [
  "kpi-1",
  "kpi-2",
  "kpi-3",
  "kpi-4",
  "kpi-5",
  "kpi-6",
  "kpi-7",
] as const;

export const CHART_SLOT_IDS = [
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
] as const;

export function createDefaultSlots(): StudioSlotConfig[] {
  const kpis: StudioSlotConfig[] = KPI_SLOT_IDS.map((slotId, idx) => ({
    slotId,
    band: "kpi",
    chartType: "card",
    title: `Metric ${idx + 1}`,
    column: null,
    aggregation: "mean",
    unit: "",
    caption: "",
    cachedValue: null,
  }));

  const charts: StudioSlotConfig[] = CHART_SLOT_IDS.map((slotId, idx) => ({
    slotId,
    band: "chart",
    chartType: "bar",
    title: `Chart ${idx + 1}`,
    column: null,
    columns: [],
    xColumn: null,
    yColumn: null,
    bins: 10,
  }));

  return [...kpis, ...charts];
}

export function mergeWithDefaultSlots(saved?: StudioSlotConfig[] | null): StudioSlotConfig[] {
  const defaults = createDefaultSlots();
  if (!saved?.length) return defaults;

  const byId = new Map(saved.map((slot) => [slot.slotId, slot]));
  return defaults.map((base) => {
    const incoming = byId.get(base.slotId);
    if (!incoming) return base;
    return {
      ...base,
      ...incoming,
      unit: incoming.unit ?? "",
      caption: incoming.caption ?? "",
      columns: incoming.columns ?? [],
    };
  });
}

export function computeNumericMetric(
  rows: Record<string, unknown>[],
  column: string | null | undefined,
  metric: KpiMetric
): number | null {
  if (!column || !rows.length) return null;

  const values = rows
    .map((row) => {
      const raw = row[column];
      if (typeof raw === "number") return raw;
      if (typeof raw === "string" && raw.trim() !== "") {
        const parsed = Number(raw.replace(/,/g, ""));
        return Number.isFinite(parsed) ? parsed : NaN;
      }
      return NaN;
    })
    .filter((n) => Number.isFinite(n));

  if (!values.length) return null;

  if (metric === "sum") {
    return values.reduce((acc, v) => acc + v, 0);
  }
  if (metric === "median") {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  }
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

export function computeCategoricalCounts(
  rows: Record<string, unknown>[],
  column: string,
  topN = 6
): { label: string; count: number; share: number }[] {
  if (!column || !rows.length) return [];
  const counts = new Map<string, number>();
  let total = 0;

  for (const row of rows) {
    const raw = row[column];
    const label = raw === null || raw === undefined || String(raw).trim() === "" ? "(Blank)" : String(raw);
    counts.set(label, (counts.get(label) ?? 0) + 1);
    total += 1;
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([label, count]) => ({
      label,
      count,
      share: total ? (count / total) * 100 : 0,
    }));
}