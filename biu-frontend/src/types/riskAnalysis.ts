export type RiskCategory =
  | "operational"
  | "financial"
  | "compliance"
  | "security"
  | "technical"
  | "reputational";

export type MitigationStrategy =
  | "mitigate"
  | "manage"
  | "transfer"
  | "accept"
  | "avoid";

export type RiskSeverity = "green" | "amber" | "red";
export type RiskStatus = "open" | "in_progress" | "monitoring" | "closed";

export interface RiskEntryInput {
  risk_code: string;
  reporting_officer_id: string;
  state: string;
  lga: string;
  cluster: string;
  location: string;
  reporting_period: string;
  key_result_areas: string;

  risk_title: string;
  risk_description: string;
  category: RiskCategory;

  probability: number;
  impact: number;

  mitigation_strategy: MitigationStrategy;
  third_party_owner: string;
  mitigation_actions: string;

  risk_owner: string;
  review_date: string; // "" when unset, YYYY-MM-DD when set
  status: RiskStatus;

  residual_probability: number | null;
  residual_impact: number | null;
}

export interface RiskEntryRecord
  extends Omit<RiskEntryInput, "review_date"> {
  id: number;
  review_date: string | null;
  risk_score: number;
  severity: RiskSeverity;
  residual_score: number | null;
  residual_severity: RiskSeverity | null;
  created_at: string;
  updated_at: string;
}