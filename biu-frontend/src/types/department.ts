export interface DepartmentKPI {
  id: number;
  department_name: string;
  area_of_focus: string;
  objective: string;
  kpi_title: string;  baseline_value: number;

  target_value: number;
  achieved_value: number;
  achievement_rate: number;
  reporting_period: string;
  narrative: string;
  created_at: string;
}

export interface DepartmentKPICreateInput {
  department_name: string;
  area_of_focus: string;
  objective: string;
  kpi_title: string;  baseline_value: number;

  target_value: number;
  achieved_value: number;
  reporting_period: string;
  narrative: string;
}
export interface DepartmentKpiYoYPoint {
  year: string;
  reporting_period: string;
  baseline_value: number;
  target_value: number;
  achieved_value: number;
  achievement_rate: number;
  target_rate: number;
}

export interface DepartmentKpiYoYSeries {
  kpi_title: string;
  area_of_focus: string;
  objective: string;
  latest_year: string;
  latest_period: string;
  latest_rate: number;
  yoy_delta_pct: number | null;
  points: DepartmentKpiYoYPoint[];
}

export interface DepartmentSummaryResponse {
  department_name: string;
  total_records: number;
  total_kpis: number;
  avg_achievement_rate: number;
  on_target_count: number;
  latest_period: string | null;
  available_departments: string[];
  kpi_series: DepartmentKpiYoYSeries[];
}
