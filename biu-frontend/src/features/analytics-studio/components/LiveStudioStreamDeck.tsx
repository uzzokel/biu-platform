"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type StudioRow = Record<string, unknown>;

interface LiveStudioStreamDeckProps {
  columns: string[];
  rows: StudioRow[];
  storageScope?: string;
  tableName?: string;
}

interface StreamEvent {
  id: string;
  time: string;
  kind: "DATASET" | "WINDOW" | "RESET" | "ALERT";
  detail: string;
}

type WindowPreset = "1m" | "5m" | "15m" | "1h";

const WINDOW_LIMITS: Record<WindowPreset, number> = {
  "1m": 15,
  "5m": 30,
  "15m": 60,
  "1h": 120,
};

const toNum = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v.replace(/,/g, ""));
    return Number.isFinite(n) ? n : null;
  }
  return null;
};

const computeMedian = (values: number[]): number => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
};

type NormalityDeclaration = "Normal" | "Borderline" | "Non-Normal" | "Inconclusive";

function declareNormality(d: FormalNormality | null): {
  label: NormalityDeclaration;
  reason: string;
} {
  if (!d || d.n < 3 || !Number.isFinite(d.std) || d.std === 0) {
    return { label: "Inconclusive", reason: "Need n >= 3 with non-zero spread" };
  }

  const skew = d.skew == null ? 0 : Math.abs(d.skew);
  const kurt = d.kurtosis_excess == null ? 0 : Math.abs(d.kurtosis_excess);
  const shapiroOk = typeof d.shapiro_p === "number" ? d.shapiro_p >= 0.05 : true;
  const ksOk = typeof d.ks_norm_p === "number" ? d.ks_norm_p >= 0.05 : true;

  if (shapiroOk && ksOk && skew <= 0.5 && kurt <= 1) {
    return { label: "Normal", reason: "p >= 0.05 and shape within bounds" };
  }

  const strongDeparture =
    (typeof d.shapiro_p === "number" && d.shapiro_p < 0.05 && !ksOk) ||
    skew > 1 ||
    kurt > 2;

  if (strongDeparture) {
    return { label: "Non-Normal", reason: "Formal test or skew/kurtosis outside bounds" };
  }

  return { label: "Borderline", reason: "Mixed signals; check histogram & sample size" };
}

interface HistogramBin {
  label: string;
  count: number;
  normalRef: number;
}

interface FormalNormality {
  n: number;
  mean: number;
  median: number;
  std: number;
  skew: number | null;
  kurtosis_excess: number | null;
  shapiro_p?: number;
  ks_norm_p?: number;
  declaration?: NormalityDeclaration;
  declaration_reason?: string;
}

const buildDistribution = (values: number[], binCount = 12) => {
  if (values.length < 2) {
    return {
      bins: [] as HistogramBin[],
      skew: 0,
      std: 0,
      shapeLabel: "Need more data",
    };
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;

  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance =
    values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
  const std = Math.sqrt(variance);

  const skew =
    std > 0
      ? values.reduce((acc, v) => acc + ((v - mean) / std) ** 3, 0) /
        values.length
      : 0;

  let shapeLabel = "Symmetric / Bell-like";
  if (values.length < 12 || std === 0) {
    shapeLabel = "Low variance / small sample";
  } else if (Math.abs(skew) < 0.5) {
    shapeLabel = "Bell-shaped (approx. normal)";
  } else if (skew >= 0.5) {
    shapeLabel = "Right-skewed (tail right)";
  } else {
    shapeLabel = "Left-skewed (tail left)";
  }

  if (span === 0) {
    return {
      bins: [
        {
          label: min.toFixed(1),
          count: values.length,
          normalRef: values.length,
        },
      ],
      skew: 0,
      std: 0,
      shapeLabel: "Flat / constant",
    };
  }

  const binsCount = Math.min(binCount, Math.max(5, Math.ceil(Math.sqrt(values.length))));
  const width = span / binsCount;
  const counts = new Array<number>(binsCount).fill(0);

  for (const v of values) {
    const rawIdx = Math.floor((v - min) / width);
    const idx = Math.min(binsCount - 1, Math.max(0, rawIdx));
    counts[idx] += 1;
  }

  const invSqrt2Pi = 1 / Math.sqrt(2 * Math.PI);
  const densities = counts.map((_, i) => {
    const center = min + (i + 0.5) * width;
    const z = std > 0 ? (center - mean) / std : 0;
    return invSqrt2Pi * Math.exp(-0.5 * z * z);
  });
  const maxDensity = Math.max(...densities) || 1;
  const maxCount = Math.max(...counts) || 1;

  const bins: HistogramBin[] = counts.map((count, i) => {
    const lo = min + i * width;
    const hi = lo + width;
    const scaledCurve = (densities[i] / maxDensity) * maxCount;
    return {
      label: `${lo.toFixed(0)}-${hi.toFixed(0)}`,
      count,
      normalRef: Number(scaledCurve.toFixed(2)),
    };
  });

  return { bins, skew, std, shapeLabel };
};

interface StreamDeckPrefs {
  windowPreset: WindowPreset;
  chartType: "area" | "bar";
  showBaseline: boolean;
  showMedian: boolean;
  anomalyMultiplier: number;
  metricCol: string;
}

const DEFAULT_PREFS: StreamDeckPrefs = {
  windowPreset: "5m",
  chartType: "area",
  showBaseline: true,
  showMedian: true,
  anomalyMultiplier: 1.75,
  metricCol: "",
};

const readPrefs = (key: string): StreamDeckPrefs => {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<StreamDeckPrefs>;
    return {
      windowPreset:
        parsed.windowPreset === "1m" ||
        parsed.windowPreset === "5m" ||
        parsed.windowPreset === "15m" ||
        parsed.windowPreset === "1h"
          ? parsed.windowPreset
          : DEFAULT_PREFS.windowPreset,
      chartType: parsed.chartType === "bar" ? "bar" : "area",
      showBaseline:
        typeof parsed.showBaseline === "boolean"
          ? parsed.showBaseline
          : DEFAULT_PREFS.showBaseline,
      showMedian:
        typeof parsed.showMedian === "boolean"
          ? parsed.showMedian
          : DEFAULT_PREFS.showMedian,
      anomalyMultiplier:
        typeof parsed.anomalyMultiplier === "number" &&
        Number.isFinite(parsed.anomalyMultiplier)
          ? parsed.anomalyMultiplier
          : DEFAULT_PREFS.anomalyMultiplier,
      metricCol: typeof parsed.metricCol === "string" ? parsed.metricCol : "",
    };
  } catch {
    return DEFAULT_PREFS;
  }
};

const writePrefs = (key: string, prefs: StreamDeckPrefs): void => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(prefs));
  } catch {
    // ignore storage quota / privacy mode errors
  }
};

const Sparkline: React.FC<{ values: number[] }> = ({ values }) => {
  if (values.length < 2) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * 72;
      const y = 22 - ((v - min) / span) * 18;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg width="72" height="24" viewBox="0 0 72 24" className="shrink-0">
      <polyline
        fill="none"
        stroke="#38BDF8"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
};

export const LiveStudioStreamDeck: React.FC<LiveStudioStreamDeckProps> = ({
  columns,
  rows,
  storageScope = "default",
  tableName = "Dataset",
}) => {
  const prefsKey = `biu_stream_deck_prefs_v1_${storageScope}`;
  const hydratedKeyRef = useRef<string>("");
  const [prefsHydrated, setPrefsHydrated] = useState(false);

  const [windowPreset, setWindowPreset] = useState<WindowPreset>(DEFAULT_PREFS.windowPreset);
  const [chartType, setChartType] = useState<"area" | "bar">(DEFAULT_PREFS.chartType);
  const [showBaseline, setShowBaseline] = useState(DEFAULT_PREFS.showBaseline);
  const [showMedian, setShowMedian] = useState(DEFAULT_PREFS.showMedian);
  const [showBellCurve, setShowBellCurve] = useState(true);
  const [anomalyMultiplier, setAnomalyMultiplier] = useState<number>(DEFAULT_PREFS.anomalyMultiplier);
  const [dismissedAlertKey, setDismissedAlertKey] = useState<string>("");
  const [paused, setPaused] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [events, setEvents] = useState<StreamEvent[]>([]);

  const lastSignatureRef = useRef<string>("");
  const pendingEventsRef = useRef<StreamEvent[]>([]);
  const lastAlertKeyRef = useRef<string>("");

  const windowSize = WINDOW_LIMITS[windowPreset];

  const numericCols = useMemo(
    () =>
      columns.filter((col) =>
        rows.slice(0, 200).some((r) => toNum(r[col]) !== null)
      ),
    [columns, rows]
  );

  const [metricCol, setMetricCol] = useState<string>("");

  useEffect(() => {
    if (hydratedKeyRef.current === prefsKey) return;
    hydratedKeyRef.current = prefsKey;
    const saved = readPrefs(prefsKey);
    setWindowPreset(saved.windowPreset);
    setChartType(saved.chartType);
    setShowBaseline(saved.showBaseline);
    setShowMedian(saved.showMedian);
    setAnomalyMultiplier(saved.anomalyMultiplier);
    if (saved.metricCol) {
      setMetricCol(saved.metricCol);
    }
    setPrefsHydrated(true);
  }, [prefsKey]);

  useEffect(() => {
    if (!prefsHydrated) return;
    if (!metricCol || !columns.includes(metricCol)) {
      setMetricCol(numericCols[0] ?? columns[0] ?? "");
    }
  }, [prefsHydrated, columns, numericCols, metricCol]);

  useEffect(() => {
    if (!prefsHydrated) return;
    writePrefs(prefsKey, {
      windowPreset,
      chartType,
      showBaseline,
      showMedian,
      anomalyMultiplier,
      metricCol,
    });
  }, [prefsHydrated, prefsKey, windowPreset, chartType, showBaseline, showMedian, anomalyMultiplier, metricCol]);

  const { series, baselineAvg, windowMean, windowMedian, anomalyInfo } = useMemo(() => {
    const slice = rows.slice(-windowSize);
    const prevStart = Math.max(0, rows.length - windowSize * 2);
    const prevEnd = Math.max(0, rows.length - windowSize);
    const prevSlice = rows.slice(prevStart, prevEnd);

    const prevValues = prevSlice
      .map((row) => (metricCol ? toNum(row[metricCol]) : 1))
      .filter((n): n is number => n !== null);

    const currentValues = slice.map((row, idx) => {
      const rawVal = metricCol ? toNum(row[metricCol]) : null;
      const labelCol = columns.find((c) => c !== metricCol) ?? columns[0];
      const label = (
        labelCol ? String(row[labelCol] ?? `#${idx + 1}`) : `#${idx + 1}`
      ).slice(0, 18);
      return {
        idx: rows.length - slice.length + idx + 1,
        label,
        value: rawVal ?? 1,
      };
    });

    const baseline =
      prevValues.length > 0
        ? prevValues.reduce((a, b) => a + b, 0) / prevValues.length
        : currentValues.length > 0
          ? currentValues.reduce((acc, pt) => acc + pt.value, 0) / currentValues.length
          : 0;

    const enriched = currentValues.map((pt) => ({
      ...pt,
      baseline: Number(baseline.toFixed(2)),
    }));

    const latest = currentValues[currentValues.length - 1];
    const threshold = baseline * anomalyMultiplier;
    const triggered =
      Boolean(latest) &&
      baseline > 0 &&
      latest.value > threshold &&
      currentValues.length >= 3;

    const ratioPct =
      baseline > 0 && latest ? ((latest.value - baseline) / baseline) * 100 : 0;

    const currentNums = currentValues.map((pt) => pt.value);
    const mean =
      currentNums.length > 0
        ? currentNums.reduce((acc, v) => acc + v, 0) / currentNums.length
        : 0;
    const median = computeMedian(currentNums);

    return {
      series: enriched,
      baselineAvg: baseline,
      windowMean: mean,
      windowMedian: median,
      anomalyInfo: triggered
        ? {
            key: `${storageScope}|${metricCol}|${windowPreset}|${latest.idx}|${latest.value.toFixed(1)}`,
            message: `${metricCol || "Metric"} hit ${latest.value.toLocaleString(undefined, { maximumFractionDigits: 1 })} (+${ratioPct.toFixed(1)}% vs ${windowPreset} baseline ${baseline.toFixed(1)})`,
          }
        : null,
    };
  }, [rows, columns, metricCol, windowSize, windowPreset, anomalyMultiplier, storageScope]);

  const distribution = useMemo(() => {
    const metricVals = rows
      .map((r) => (metricCol ? toNum(r[metricCol]) : null))
      .filter((n): n is number => n !== null);
    return buildDistribution(metricVals, 12);
  }, [rows, metricCol]);

  const [formalNormality, setFormalNormality] = useState<FormalNormality | null>(null);
  const [normalityLoading, setNormalityLoading] = useState(false);

  useEffect(() => {
    if (!metricCol || rows.length < 3) {
      setFormalNormality(null);
      return;
    }

    const controller = new AbortController();
    const values = rows
      .slice(-5000)
      .map((r) => r[metricCol])
      .filter((v): v is string | number => typeof v === "number" || typeof v === "string");

    if (values.length < 3) {
      setFormalNormality(null);
      return;
    }

    const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/$/, "");
    setNormalityLoading(true);

    fetch(`${apiBase}/api/analytics/normality`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ values }),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data: FormalNormality) => {
        setFormalNormality(data);
      })
      .catch((err) => {
        if (err?.name !== "AbortError") {
          setFormalNormality(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setNormalityLoading(false);
      });

    return () => controller.abort();
  }, [metricCol, rows.length, storageScope]);

  const kpis = useMemo(() => {
    const values = series.map((d) => d.value);
    const total = values.reduce((acc, v) => acc + v, 0);
    const avg = values.length ? total / values.length : 0;
    const deltaPct =
      baselineAvg === 0 ? 0 : ((avg - baselineAvg) / Math.abs(baselineAvg)) * 100;

    return [
      {
        label: "Records in Scope",
        value: rows.length.toLocaleString(),
        delta: `Window ${windowPreset} (${windowSize} pts)`,
        spark: values.slice(-12),
      },
      {
        label: metricCol ? `Sum ? ${metricCol}` : "Active Series Sum",
        value: total.toLocaleString(undefined, { maximumFractionDigits: 1 }),
        delta: `${deltaPct >= 0 ? "+" : ""}${deltaPct.toFixed(1)}% vs baseline`,
        spark: values.slice(-12),
      },
      {
        label: "Mean / Median",
        value: `${windowMean.toLocaleString(undefined, { maximumFractionDigits: 1 })} / ${windowMedian.toLocaleString(undefined, { maximumFractionDigits: 1 })}`,
        delta: `Baseline ${baselineAvg.toLocaleString(undefined, { maximumFractionDigits: 1 })} ? Alert > ${anomalyMultiplier.toFixed(2)}x`,
        spark: values.slice(-12),
      },
      {
        label: "Stream Status",
        value: paused ? "PAUSED" : "LIVE",
        delta: unreadCount > 0 ? `${unreadCount} queued` : tableName,
        spark: values.slice(-12),
      },
    ];
  }, [
    series,
    rows.length,
    windowPreset,
    windowSize,
    metricCol,
    baselineAvg,
    windowMean,
    windowMedian,
    anomalyMultiplier,
    paused,
    unreadCount,
    tableName,
  ]);

  useEffect(() => {
    const sig = `${storageScope}|${tableName}|${rows.length}|${metricCol}|${windowPreset}`;
    if (sig === lastSignatureRef.current) return;
    lastSignatureRef.current = sig;

    const now = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    const nextEvent: StreamEvent = {
      id: `${Date.now()}-${events.length}-${Math.random().toString(36).slice(2, 6)}`,
      time: now,
      kind: "DATASET",
      detail: `${tableName}: ${rows.length} rows ? metric=${metricCol || "count"} ? window=${windowPreset}`,
    };

    if (paused) {
      pendingEventsRef.current = [nextEvent, ...pendingEventsRef.current].slice(0, 99);
      setUnreadCount((c) => Math.min(99, c + 1));
    } else {
      setEvents((prev) => [nextEvent, ...prev.slice(0, 19)]);
    }
  }, [paused, storageScope, tableName, rows.length, metricCol, windowPreset, events.length]);

  useEffect(() => {
    if (!anomalyInfo || anomalyInfo.key === lastAlertKeyRef.current) return;
    lastAlertKeyRef.current = anomalyInfo.key;

    const now = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    const alertEvent: StreamEvent = {
      id: `${Date.now()}-alert`,
      time: now,
      kind: "ALERT",
      detail: anomalyInfo.message,
    };

    if (paused) {
      pendingEventsRef.current = [alertEvent, ...pendingEventsRef.current].slice(0, 99);
      setUnreadCount((c) => Math.min(99, c + 1));
    } else {
      setEvents((prev) => [alertEvent, ...prev.slice(0, 19)]);
    }
  }, [anomalyInfo, paused]);

  const handleSnapToLive = () => {
    const queued = pendingEventsRef.current;
    pendingEventsRef.current = [];
    setUnreadCount(0);
    setPaused(false);
    if (queued.length > 0) {
      setEvents((prev) => [...queued, ...prev].slice(0, 20));
    }
  };

  const handleReset = () => {
    setWindowPreset("5m");
    setChartType("area");
    setShowBaseline(true);
    setShowMedian(true);
    try {
      window.localStorage.removeItem(prefsKey);
    } catch {
      // ignore
    }
    setAnomalyMultiplier(1.75);
    setDismissedAlertKey("");
    pendingEventsRef.current = [];
    setUnreadCount(0);
    setPaused(false);
    if (numericCols[0]) setMetricCol(numericCols[0]);

    const now = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    setEvents((prev) => [
      {
        id: `${Date.now()}-reset`,
        time: now,
        kind: "RESET",
        detail: "Restored 5m window, baseline ghost line, alert threshold (1.75x), and live stream.",
      },
      ...prev.slice(0, 19),
    ]);
  };

  const showAlertBanner =
    Boolean(anomalyInfo) && anomalyInfo?.key !== dismissedAlertKey;

  return (
    <section className="space-y-4">
      {showAlertBanner && anomalyInfo && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/60 bg-amber-950/60 px-4 py-2.5 text-xs text-amber-100"
        >
          <div className="flex items-center gap-2">
            <span className="rounded bg-amber-500/20 px-2 py-0.5 font-semibold text-amber-300">
              ANOMALY
            </span>
            <span>{anomalyInfo.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setDismissedAlertKey(anomalyInfo.key)}
            className="rounded border border-amber-400/40 px-2 py-0.5 text-[11px] text-amber-200 hover:bg-amber-900/60"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-slate-700 bg-[#0F2032] p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-400">
                  {kpi.label}
                </p>
                <p className="mt-1 text-2xl font-bold text-white">{kpi.value}</p>
              </div>
              <Sparkline values={kpi.spark} />
            </div>
            <p className="mt-2 text-xs text-emerald-400">{kpi.delta}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-700 bg-[#0F2032] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Sliding Window Trend</h3>
            <p className="text-xs text-slate-400">
              Rolling {windowPreset} window ({windowSize} points) ? baseline {baselineAvg.toFixed(1)} ? mean {windowMean.toFixed(1)} ? median {windowMedian.toFixed(1)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {numericCols.length > 0 && (
              <select
                value={metricCol}
                onChange={(e) => setMetricCol(e.target.value)}
                aria-label="Metric column"
                className="rounded-md border border-slate-600 bg-slate-900 px-2.5 py-1 text-slate-100"
              >
                {numericCols.map((col) => (
                  <option key={col} value={col}>
                    {col}
                  </option>
                ))}
              </select>
            )}

            {(["1m", "5m", "15m", "1h"] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setWindowPreset(preset)}
                className={`rounded-md border px-2.5 py-1 ${
                  windowPreset === preset
                    ? "border-sky-500 bg-sky-600 text-white"
                    : "border-slate-600 bg-slate-900 text-slate-300"
                }`}
              >
                {preset}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setShowBaseline((b) => !b)}
              className={`rounded-md border px-2.5 py-1 ${
                showBaseline
                  ? "border-slate-500 bg-slate-800 text-sky-300"
                  : "border-slate-700 bg-slate-900 text-slate-400"
              }`}
            >
              Ghost Line
            </button>

            <button
              type="button"
              onClick={() => setShowMedian((m) => !m)}
              className={`rounded-md border px-2.5 py-1 ${
                showMedian
                  ? "border-emerald-500/60 bg-emerald-950/60 text-emerald-300"
                  : "border-slate-700 bg-slate-900 text-slate-400"
              }`}
            >
              Median Line
            </button>

            <button
              type="button"
              onClick={() => setChartType((t) => (t === "area" ? "bar" : "area"))}
              className="rounded-md border border-slate-600 bg-slate-900 px-2.5 py-1 text-slate-200 hover:bg-slate-800"
            >
              {chartType === "area" ? "Bar View" : "Area View"}
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="rounded-md border border-slate-600 bg-slate-900 px-2.5 py-1 text-slate-200 hover:bg-slate-800"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="h-72 w-full">
          {series.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              Upload a dataset to populate the sliding window chart.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              {chartType === "area" ? (
                <AreaChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#243B53" />
                  <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} />
                  <Tooltip />
                  {showBaseline && baselineAvg > 0 && (
                    <ReferenceLine
                      y={baselineAvg}
                      stroke="#FACC15" strokeDasharray="4 4"
                    />
                  )}
                  {showMedian && windowMedian > 0 && (
                    <ReferenceLine
                      y={windowMedian}
                      stroke="#4ADE80" strokeDasharray="2 4"
                    />
                  )}
                  {showBaseline && (
                    <Line
                      type="monotone"
                      dataKey="baseline"
                      stroke="#FACC15"
                      strokeWidth={1.5}
                      strokeDasharray="3 3"
                      dot={false}
                      isAnimationActive={false}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#38BDF8"
                    fill="#38BDF8"
                    fillOpacity={0.22}
                    isAnimationActive={false}
                  />
                </AreaChart>
              ) : (
                <BarChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#243B53" />
                  <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} />
                  <Tooltip />
                  {showBaseline && baselineAvg > 0 && (
                    <ReferenceLine
                      y={baselineAvg}
                      stroke="#FACC15" strokeDasharray="4 4"
                    />
                  )}
                  {showMedian && windowMedian > 0 && (
                    <ReferenceLine
                      y={windowMedian}
                      stroke="#4ADE80" strokeDasharray="2 4"
                    />
                  )}
                  <Bar
                    dataKey="value"
                    fill="#34D399"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-700 bg-[#0F2032] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-white">
                Distribution Histogram
              </h3>
              <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-sky-300">
                {distribution.shapeLabel}
              </span>
              {normalityLoading && (
                <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-400">
                  Testing...
                </span>
              )}
              {formalNormality && typeof formalNormality.shapiro_p === "number" && (
                <span className="rounded bg-emerald-950/70 px-2 py-0.5 text-[11px] font-mono text-emerald-300">
                  Shapiro p={formalNormality.shapiro_p.toFixed(3)}
                </span>
              )}
              {formalNormality && typeof formalNormality.ks_norm_p === "number" && (
                <span className="rounded bg-sky-950/70 px-2 py-0.5 text-[11px] font-mono text-sky-300">
                  KS p={formalNormality.ks_norm_p.toFixed(3)}
                </span>
              )}
              {formalNormality && (() => {
                const verdict =
                  formalNormality.declaration
                    ? {
                        label: formalNormality.declaration,
                        reason: formalNormality.declaration_reason || "Server verdict",
                      }
                    : declareNormality(formalNormality);
                const cls =
                  verdict.label === "Normal"
                    ? "bg-emerald-900/70 text-emerald-200 border border-emerald-700/60"
                    : verdict.label === "Non-Normal"
                    ? "bg-rose-950/80 text-rose-300 border border-rose-800/60"
                    : verdict.label === "Borderline"
                    ? "bg-amber-950/80 text-amber-300 border border-amber-800/60"
                    : "bg-slate-800 text-slate-300 border border-slate-700";
                return (
                  <span
                    title={verdict.reason}
                    className={`rounded px-2 py-0.5 text-[11px] font-medium ${cls}`}
                  >
                    {verdict.label}
                  </span>
                );
              })()}
            </div>
            <p className="text-xs text-slate-400">
              {metricCol || "Metric"} ? skew {distribution.skew.toFixed(2)} ? std {distribution.std.toFixed(2)} ? yellow curve = scaled normal fit
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowBellCurve((b) => !b)}
            className={`rounded-md border px-2.5 py-1 text-xs ${
              showBellCurve
                ? "border-yellow-400/60 bg-yellow-950/50 text-yellow-200"
                : "border-slate-700 bg-slate-900 text-slate-400"
            }`}
          >
            Bell Overlay
          </button>
        </div>

        <div className="h-56 w-full">
          {distribution.bins.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              Need at least 2 numeric values in {metricCol || "the selected column"} to plot distribution.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distribution.bins}>
                <CartesianGrid strokeDasharray="3 3" stroke="#243B53" />
                <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} />
                <Tooltip />
                <Bar
                  dataKey="count"
                  fill="#38BDF8"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
                {showBellCurve && (
                  <Line
                    type="monotone"
                    dataKey="normalRef"
                    stroke="#FACC15"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                )}
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-700 bg-[#0F2032] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-white">Live Event Feed</h3>
            {paused && unreadCount > 0 && (
              <button
                type="button"
                onClick={handleSnapToLive}
                className="rounded-full border border-sky-400/60 bg-sky-600/20 px-2.5 py-0.5 text-[11px] font-medium text-sky-200 hover:bg-sky-600/35"
              >
                {unreadCount} new event{unreadCount === 1 ? "" : "s"} ? Snap to live
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (paused) {
                handleSnapToLive();
              } else {
                setPaused(true);
              }
            }}
            className={`rounded-md border px-3 py-1 text-xs ${
              paused
                ? "border-amber-500 bg-amber-950/70 text-amber-200"
                : "border-slate-600 bg-slate-900 text-slate-200 hover:bg-slate-800"
            }`}
          >
            {paused ? "Resume Stream" : "Pause Stream"}
          </button>
        </div>

        <ul className="max-h-60 divide-y divide-slate-800 overflow-y-auto text-xs">
          {events.length === 0 ? (
            <li className="py-3 text-slate-400">Waiting for stream events...</li>
          ) : (
            events.map((ev) => (
              <li
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-slate-400">
                    {ev.time}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      ev.kind === "ALERT"
                        ? "bg-amber-950 text-amber-300"
                        : "bg-sky-950 text-sky-300"
                    }`}
                  >
                    {ev.kind}
                  </span>
                  <span className="text-slate-200">{ev.detail}</span>
                </div>
              </li>
            ))
          )}
        </ul>
      </div>
    </section>
  );
};
