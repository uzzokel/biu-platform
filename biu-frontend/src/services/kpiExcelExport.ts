import * as XLSX from "xlsx";
import { DepartmentKPI } from "@/types/department";

export function exportDepartmentKpisToExcel(
  rows: DepartmentKPI[],
  filename = "department_kpis_export.xlsx"
) {
  const formatted = rows.map((row) => ({
    ID: row.id,
    Department: row.department_name,
    "Area of Focus": row.area_of_focus,
    Objective: row.objective,
    "KPI Title": row.kpi_title,
    "Baseline": row.baseline_value ?? 0,
    Target: row.target_value,
    Achieved: row.achieved_value,
    "Achievement Rate (%)": row.achievement_rate,
    "Reporting Period": row.reporting_period,
    Narrative: row.narrative ?? "",
  }));

  const worksheet = XLSX.utils.json_to_sheet(formatted);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Department KPIs");
  XLSX.writeFile(workbook, filename);
}