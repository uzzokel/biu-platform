import type { LayoutItem } from "react-grid-layout";

export type StudioWidgetType = "kpi" | "bar" | "line" | "area";
export type StudioAggregation = "sum" | "avg" | "count";

export interface StudioWidget {
  id: string;
  type: StudioWidgetType;
  title: string;
  unit?: string;
  metricColumn?: string;
  categoryColumn?: string;
  aggregation?: StudioAggregation;
}

export interface StudioMeta {
  analysisName: string;
  tableName: string;
}

export interface StudioGridState {
  meta: StudioMeta;
  layout: LayoutItem[];
  widgets: StudioWidget[];
}