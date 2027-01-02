import type { AggregationType, PieSpec, RadialIndicatorSpec } from "../types/studio";

export interface YoYPoint {
  year: string | number;
  currentYoY: number | null;
  lagYoY: number | null;
  spread: number | null;
}

export interface PieSlice {
  label: string;
  value: number;
  sharePct: number;
}

export function parseNumericValue(val: unknown): number {
  if (typeof val === "number") return Number.isFinite(val) ? val : NaN;
  if (val === null || val === undefined) return NaN;
  const cleaned = String(val).replace(/[,%\s]/g, "");
  if (!cleaned) return NaN;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

export function aggregateValues(values: number[], agg: AggregationType | string = "latest"): number | null {
  const clean = values.filter((v) => Number.isFinite(v));
  if (!clean.length) return null;
  switch (agg) {
    case "sum":
      return clean.reduce((a, b) => a + b, 0);
    case "avg":
    case "mean":
      return clean.reduce((a, b) => a + b, 0) / clean.length;
    case "median": {
      const sorted = [...clean].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
    }
    case "count":
      return clean.length;
    case "latest":
    default:
      return clean[clean.length - 1];
  }
}

export function buildDualYoYSeries(
  rows: Record<string, unknown>[],
  yearCol: string,
  yoyCol: string
): YoYPoint[] {
  const normalized = rows
    .map((r) => ({
      year: r[yearCol],
      val: Number(r[yoyCol]),
    }))
    .filter((d) => d.year !== null && d.year !== undefined && d.year !== "")
    .sort((a, b) => String(a.year).localeCompare(String(b.year), undefined, { numeric: true }));

  return normalized.map((item, idx) => {
    const currentYoY = Number.isFinite(item.val) ? item.val : null;
    const prev = idx > 0 ? normalized[idx - 1] : null;
    const prevYearNum = prev ? Number(prev.year) : NaN;
    const currYearNum = Number(item.year);
    const isConsecutiveYear =
      Number.isFinite(prevYearNum) && Number.isFinite(currYearNum)
        ? currYearNum - prevYearNum === 1
        : true;

    const lagYoY =
      prev && isConsecutiveYear && Number.isFinite(prev.val) ? prev.val : null;
    const spread =
      currentYoY !== null && lagYoY !== null ? Number((currentYoY - lagYoY).toFixed(2)) : null;

    return {
      year: item.year as string | number,
      currentYoY,
      lagYoY,
      spread,
    };
  });
}

export function buildPieSeries(
  rows: Record<string, unknown>[],
  spec: PieSpec
): PieSlice[] {
  const totals = new Map<string, number>();

  for (const row of rows) {
    const rawKey = row[spec.categoryColumn];
    const key =
      rawKey === null || rawKey === undefined || String(rawKey).trim() === ""
        ? "Unspecified"
        : String(rawKey);

    const delta =
      spec.aggregation === "count" || !spec.valueColumn
        ? 1
        : Number(row[spec.valueColumn]);

    if (spec.aggregation !== "count" && spec.valueColumn && !Number.isFinite(delta)) {
      continue;
    }
    totals.set(key, (totals.get(key) ?? 0) + Math.max(0, delta));
  }

  const sorted = [...totals.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);

  const topN = spec.topN ?? 6;
  const head = sorted.slice(0, topN);
  const tailSum = sorted.slice(topN).reduce((acc, item) => acc + item.value, 0);
  const slices = tailSum > 0 ? [...head, { label: "Other", value: tailSum }] : head;

  const grandTotal = slices.reduce((acc, item) => acc + item.value, 0);
  return slices.map((s) => ({
    ...s,
    sharePct: grandTotal > 0 ? Number(((s.value / grandTotal) * 100).toFixed(1)) : 0,
  }));
}

export function resolveMetric(
  rows: Record<string, unknown>[],
  binding: RadialIndicatorSpec["achieved"]
): number | null {
  if (binding.mode === "static") {
    return typeof binding.value === "number" && Number.isFinite(binding.value)
      ? binding.value
      : null;
  }
  if (!binding.column) return null;
  const nums = rows.map((r) => Number(r[binding.column!]));
  return aggregateValues(nums, binding.aggregation ?? "latest");
}

export function computeRadialSegments(spec: RadialIndicatorSpec, rows: Record<string, unknown>[]) {
  const achieved = resolveMetric(rows, spec.achieved);
  const target = resolveMetric(rows, spec.target);
  const baseline = spec.baseline ? resolveMetric(rows, spec.baseline) : null;

  const scaleMin = spec.scaleMin ?? 0;
  const computedMax = Math.max(100, target ?? 0, baseline ?? 0, achieved ?? 0);
  const scaleMax = spec.scaleMax ?? computedMax;
  const span = Math.max(scaleMax - scaleMin, 1e-9);

  const clampPct = (val: number) =>
    Math.max(0, Math.min(100, ((val - scaleMin) / span) * 100));

  const targetVal = target ?? scaleMax * 0.8;
  const bandWidth = spec.targetBandWidth ?? Math.max((scaleMax - scaleMin) * 0.12, 5);
  const greenStart = Math.max(scaleMin, targetVal - bandWidth / 2);
  const greenEnd = Math.min(scaleMax, targetVal + bandWidth / 2);

  const watchCutoff =
    baseline !== null
      ? Math.min(greenStart, Math.max(scaleMin, baseline))
      : scaleMin + span * ((spec.thresholds?.watchPct ?? 70) / 100);

  const segments = [
    { name: "Baseline Risk", color: "#dc2626", from: scaleMin, to: watchCutoff },
    { name: "Watch / Transition", color: "#eab308", from: watchCutoff, to: greenStart },
    { name: "Target Zone", color: "#16a34a", from: greenStart, to: greenEnd },
  ].filter((s) => s.to > s.from);

  const achievedAnglePct = achieved !== null ? clampPct(achieved) : null;
  const attainmentPct =
    achieved !== null && target && target !== 0 ? (achieved / target) * 100 : null;
  const deltaBaseline =
    achieved !== null && baseline !== null ? achieved - baseline : null;

  return {
    scaleMin,
    scaleMax,
    achieved,
    baseline,
    target,
    segments,
    achievedAnglePct,
    attainmentPct,
    deltaBaseline,
  };
}
