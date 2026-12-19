export type SeverityLevel = "low" | "medium" | "high";
export type PolicyReportStatus = "draft" | "under_review" | "approved";

export interface LessonCaptureRecord {
  id: number;
  reference_code: string;
  observed_issues: string;
  root_causes: string;
  takeaways: string;
  observation_method: string;
  reporting_officer_id: string;
  state: string;
  lga: string;
  cluster: string;
  location: string;
  gps: string;
  business_name: string;
  reporting_period: string;
  key_result_areas: string;
  what_worked: string;
  what_did_not_work: string;
  assumed_consequences: string;
  severity: SeverityLevel;
  recommended_action: string;
  responsible_party: string;
  action_period: string;
  expected_outcome: string;
  created_at: string;
}

export type LessonCaptureInput = Omit<LessonCaptureRecord, "id" | "created_at">;

export interface PolicyReportRecord {
  id: number;
  report_code: string;
  lesson_id: number;
  lesson_reference_code: string;
  policy_title: string;
  executive_summary: string;
  evidence_and_severity: string;
  suggested_resolution_steps: string;
  policy_implications: string;
  resource_and_timeline: string;
  sponsoring_authority: string;
  status: PolicyReportStatus;
  created_at: string;
}

export type PolicyReportInput = Omit<PolicyReportRecord, "id" | "created_at">;