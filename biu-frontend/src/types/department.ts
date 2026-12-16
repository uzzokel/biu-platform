export interface DepartmentKPI {
  id: number;
  department_name: string;
  area_of_focus: string;
  objective: string;
  kpi_title: string;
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
  kpi_title: string;
  target_value: number;
  achieved_value: number;
  reporting_period: string;
  narrative: string;
}