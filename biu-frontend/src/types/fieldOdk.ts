export interface OdkFormDefinition {
  id: number;
  form_id: string;
  title: string;
  version: string;
  default_period: string | null;
  md5_hash: string;
  created_at: string;
}

export interface OdkFormCreateInput {
  form_id?: string | null;
  title: string;
  version: string;
  default_period?: string | null;
  xml_content: string;
}

export interface OdkSubmission {
  id: number;
  instance_id: string;
  form_id: string;
  survey_title: string;
  form_version: string;
  reporting_period: string;
  enumerator_id: string | null;
  location_label: string | null;
  survey_answers: Record<string, unknown>;
  submitted_at: string;
}

export interface OdkSubmissionFilter {
  formId: string;
  reportingPeriod: string;
}