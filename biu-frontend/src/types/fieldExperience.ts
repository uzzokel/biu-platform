export type AdoptionLevel = "full" | "partial" | "early" | "resistance";
export type VerificationStatus = "draft" | "verified" | "published";
export type MediaType = "image" | "video";

export interface FieldExperienceMedia {
  id: number;
  experience_id: number;
  media_type: MediaType;
  file_path: string;
  caption: string;
  uploaded_at: string;
}

export interface FieldExperience {
  id: number;
  reference_code: string;
  reporting_officer_id: string;
  state: string;
  lga: string;
  cluster: string;
  location: string;
  gps: string;
  business_name: string;
  reporting_period: string;
  visit_date: string; // YYYY-MM-DD

  activity_or_module: string;
  technology_or_strategy_adopted: string;
  adoption_level: AdoptionLevel;
  beneficiaries_affected_count: number;
  reach_breakdown: string;

  observation_summary: string;
  business_impact: string;
  operational_challenges: string;
  follow_up_action: string;
  verification_status: VerificationStatus;

  created_at: string;
  media: FieldExperienceMedia[];
}

export interface FieldExperiencePayload {
  reference_code: string;
  reporting_officer_id: string;
  state: string;
  lga: string;
  cluster: string;
  location: string;
  gps: string;
  business_name: string;
  reporting_period: string;
  visit_date: string;

  activity_or_module: string;
  technology_or_strategy_adopted: string;
  adoption_level: AdoptionLevel;
  beneficiaries_affected_count: number;
  reach_breakdown: string;

  observation_summary: string;
  business_impact: string;
  operational_challenges: string;
  follow_up_action: string;
  verification_status: VerificationStatus;
}

export interface FieldExperienceFilters {
  search?: string;
  adoption_level?: string;
  verification_status?: string;
  state?: string;
}