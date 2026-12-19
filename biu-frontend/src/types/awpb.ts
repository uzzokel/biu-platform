export type RagStatus = "red" | "amber" | "green" | "overrun";

export interface AwppbPerformanceEntry {
  id: number;
  workplan_item_id: number;
  amount_disbursed: number | string;
  pct_achieved: number | string;
  rag_status: RagStatus;
  observations?: string | null;
  corrective_action?: string | null;
  updated_at?: string | null;
}

export interface AwppbWorkplanItem {
  id: number;
  activity_code?: string | null;
  component_department: string;
  category: string;
  state_hq: string;
  currency: string;
  description: string;
  unit_cost: number | string;
  quantity: number | string;
  total_cost: number | string;
  period: string;
  responsible_officer: string;
  output?: string | null;
  remarks?: string | null;
  performance?: AwppbPerformanceEntry | null;
}

export interface AwppbWorkplanCreateInput {
  activity_code?: string;
  component_department: string;
  category: string;
  state_hq: string;
  currency: string;
  description: string;
  unit_cost: number;
  quantity: number;
  total_cost?: number;
  period: string;
  responsible_officer: string;
  output?: string | null;
  remarks?: string | null;
}

export type AwppbWorkplanUpdateInput = Partial<AwppbWorkplanCreateInput>;

export interface AwppbPerformanceRow {
  workplan_item_id: number;
  activity_code?: string | null;
  component_department: string;
  category: string;
  state_hq: string;
  currency: string;
  description: string;
  period: string;
  responsible_officer: string;
  total_cost: number | string;
  amount_disbursed: number | string;
  pct_achieved: number | string;
  rag_status: RagStatus;
  observations?: string | null;
  corrective_action?: string | null;
  updated_at?: string | null;
}

export interface AwppbPerformanceUpsertInput {
  amount_disbursed: number;
  observations?: string;
  corrective_action?: string;
}

export interface AwppbAnalysisBucket {
  label: string;
  total_budget: number | string;
  total_disbursed: number | string;
  pct_achieved: number | string;
  rag_status: RagStatus;
  item_count: number;
}

export interface AwppbAnalysisResponse {
  summary_total_budget: number | string;
  summary_total_disbursed: number | string;
  summary_pct_achieved: number | string;
  by_department: AwppbAnalysisBucket[];
  by_category: AwppbAnalysisBucket[];
  by_state_hq: AwppbAnalysisBucket[];
}

export interface AwppbFilters {
  state_hq?: string;
  component_department?: string;
  category?: string;
  period?: string;
  q?: string;
}