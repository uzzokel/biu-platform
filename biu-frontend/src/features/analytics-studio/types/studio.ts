export type Scope = "departments" | "parastatals" | "odk";
export type ColumnType = "numeric" | "date" | "categorical" | "boolean" | "text";

export type ChartType =
  | "card"
  | "indicator"
  | "gauge"
  | "pie"
  | "donut"
  | "line"
  | "bar"
  | "histogram"
  | "area"
  | "yoy_dual_line"
  | "categorical"
  | "table";

export type AggregationType = "sum" | "avg" | "mean" | "median" | "latest" | "count";

export type SlotBand = "kpi" | "chart" | "categorical" | "yearly" | "yoy" | "table";

export interface MetricBinding {
  mode: "column" | "static";
  column?: string;
  value?: number;
  aggregation?: AggregationType;
}

export interface RadialIndicatorSpec {
  achieved: MetricBinding;
  baseline?: MetricBinding;
  target: MetricBinding;
  scaleMin?: number;
  scaleMax?: number;
  targetBandWidth?: number;
  unit?: string;
  thresholds?: {
    watchPct: number;
    onTrackPct: number;
  };
}

export interface PieSpec {
  categoryColumn: string;
  valueColumn?: string;
  aggregation?: "sum" | "count";
  topN?: number;
  showLegend?: boolean;
}

export interface YoYSeriesSpec {
  id: string;
  label: string;
  sourceColumn: string;
  lagOffset: 0 | 1;
  strokeStyle: "solid" | "dashed";
}

export interface StudioHeaderMeta {
  title?: string | null;
  subtitle?: string | null;
  imageUrl?: string | null;
}

export interface StudioSlot {
  slotId: string;
  band: SlotBand;
  chartType: ChartType;
  title: string;
  column?: string | null;
  columns?: string[];
  xColumn?: string | null;
  yColumn?: string | null;
  yAxisLabel?: string | null;
  aggregation?: AggregationType | null;
  unit?: string | null;
  caption?: string | null;
  cachedValue?: number | string | null;
  bins?: number | null;
  series?: YoYSeriesSpec[];
  referenceLine?: { y: number; label?: string };
  indicator?: RadialIndicatorSpec;
  pie?: PieSpec;
}

export interface ColumnProfile {
  name: string;
  type: ColumnType;
}

export interface QuartoArtifactMeta {
  available: boolean;
  artifactUrl?: string;
  builtFromVersion?: number;
  builtAt?: string;
  status: "idle" | "queued" | "building" | "ready" | "failed";
}

export interface StudioState {
  scope: Scope;
  mode: "studio" | "quarto";
  activeDatasetId: string | null;
  datasetVersion: number;
  filename?: string | null;
  rowCount?: number;
  columns: ColumnProfile[];
  rows: Record<string, unknown>[];
  previewRows?: Record<string, unknown>[];
  slots: StudioSlot[];
  header?: StudioHeaderMeta;
  quartoMode?: boolean;
  quarto: QuartoArtifactMeta;
}

export const ALLOWED_CHARTS_BY_TYPE: Record<ColumnType, ChartType[]> = {
  numeric: [
    "card",
    "indicator",
    "gauge",
    "line",
    "bar",
    "histogram",
    "area",
    "yoy_dual_line",
    "table",
  ],
  date: ["line", "area", "yoy_dual_line", "table"],
  categorical: ["pie", "donut", "bar", "categorical", "card", "table"],
  boolean: ["pie", "donut", "card", "bar", "categorical", "table"],
  text: ["table"],
};

export const INSTITUTIONAL_SLATE = {
  canvas: "#F6F8FB",
  sidebar: "#EEF2F7",
  card: "#FFFFFF",
  border: "#DCE3EC",
  navy: "#16324F",
  teal: "#0F766E",
  amber: "#C27803",
  text: "#0F172A",
  muted: "#475569",
} as const;
export type StudioSlotConfig = StudioSlot;
export type KpiMetric = "mean" | "median" | "sum";
