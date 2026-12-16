import * as XLSX from "xlsx";
import { OdkSubmission } from "@/types/fieldOdk";

export function exportOdkSubmissionsToExcel(
  rows: OdkSubmission[],
  filename = "field_odk_submissions_export.xlsx"
) {
  const questionKeys = Array.from(
    new Set(rows.flatMap((row) => Object.keys(row.survey_answers ?? {})))
  );

  const formatted = rows.map((row) => {
    const baseRow: Record<string, string | number> = {
      ID: row.id,
      "Instance ID": row.instance_id,
      "Survey ID": row.form_id,
      "Survey Title": row.survey_title,
      Version: row.form_version,
      "Survey Period": row.reporting_period,
      Enumerator: row.enumerator_id ?? "",
      Location: row.location_label ?? "",
      "Submitted At": row.submitted_at,
    };

    for (const key of questionKeys) {
      const val = row.survey_answers?.[key];
      baseRow[key] =
        val === null || val === undefined
          ? ""
          : typeof val === "object"
          ? JSON.stringify(val)
          : String(val);
    }

    return baseRow;
  });

  const worksheet = XLSX.utils.json_to_sheet(formatted);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "ODK Submissions");
  XLSX.writeFile(workbook, filename);
}