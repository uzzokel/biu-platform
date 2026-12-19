export type ReplicabilityLevel = "low" | "medium" | "high";
export type VerificationStatus = "draft" | "verified" | "published";

export interface SuccessStoryPhotoRecord {
  id: number;
  story_id: number;
  file_path: string;
  caption: string;
  uploaded_at: string;
}

export interface SuccessStoryInput {
  reference_code: string;
  reporting_officer_id: string;
  state: string;
  lga: string;
  cluster: string;
  location: string;
  gps: string;
  business_name: string;
  reporting_period: string;
  key_result_areas: string;
  story_title: string;
  original_expected_outcome: string;
  unexpected_positive_outcome: string;
  catalyst: string;
  beneficiaries_reach: string;
  value_added: string;
  replicability: ReplicabilityLevel;
  verification_status: VerificationStatus;
}

export interface SuccessStoryRecord extends SuccessStoryInput {
  id: number;
  created_at: string;
  photos: SuccessStoryPhotoRecord[];
}