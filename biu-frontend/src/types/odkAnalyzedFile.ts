export interface OdkAnalyzedFile {
  id: number;
  original_filename: string;
  content_type: string;
  file_size: number;
  reporting_period: string;
  notes: string;
  uploaded_by: string;
  uploaded_at: string;
}
