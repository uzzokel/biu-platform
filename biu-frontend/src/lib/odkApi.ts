const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000").replace(
  /\/+$/,
  ""
);

export interface OdkSurveyDto {
  id: string;
  form_id: string;
  version: string;
  title: string;
  question_count?: number | null;
  submissions_count?: number | null;
  verified_count?: number | null;
  sector?: string | null;
  context?: string | null;
  objectives?: string | null;
  summary?: string | null;
  executive_analysis?: string | null;
  powerbi_key?: string | null;
  powerbi_notes?: string | null;
  streamlit_key?: string | null;
}

export interface PolicyReportDto {
  id: string;
  survey_id?: string | null;
  scope: string;
  headline: string;
  audience?: string | null;
  key_findings?: string | null;
  recommendations?: string | null;
  risks_and_mitigation?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReportResponseDto {
  id: string;
  report_id: string;
  author: string;
  role: string;
  comment: string;
  created_at: string;
}

export interface ExternalReportDto {
  id: string;
  survey_id?: string | null;
  title: string;
  method: string;
  tool_source: string;
  summary?: string | null;
  storage_key: string;
  file_name: string;
  file_size_kb: number;
  uploaded_at: string;
  responses: ReportResponseDto[];
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`ODK API ${res.status}: ${text}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const odkApi = {
  listSurveys: () => apiFetch<OdkSurveyDto[]>("/api/v1/odk/surveys"),
  createSurvey: (payload: Partial<OdkSurveyDto> & { form_id: string; title: string }) =>
    apiFetch<OdkSurveyDto>("/api/v1/odk/surveys", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateSurvey: (id: string, payload: Partial<OdkSurveyDto>) =>
    apiFetch<OdkSurveyDto>(`/api/v1/odk/surveys/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteSurvey: (id: string) =>
    apiFetch<void>(`/api/v1/odk/surveys/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  getPolicyReport: (scope = "odk", surveyId?: string) => {
    const qs = new URLSearchParams({ scope });
    if (surveyId) qs.set("survey_id", surveyId);
    return apiFetch<PolicyReportDto | null>(`/api/v1/odk/policy-reports?${qs.toString()}`);
  },
  savePolicyReport: (
    payload: Partial<PolicyReportDto> & { headline: string; scope?: string }
  ) =>
    apiFetch<PolicyReportDto>("/api/v1/odk/policy-reports", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  listExternalReports: (surveyId?: string) => {
    const qs = surveyId ? `?survey_id=${encodeURIComponent(surveyId)}` : "";
    return apiFetch<ExternalReportDto[]>(`/api/v1/odk/external-reports${qs}`);
  },
  uploadExternalReport: (formData: FormData) =>
    apiFetch<ExternalReportDto>("/api/v1/odk/external-reports", {
      method: "POST",
      body: formData,
    }),
  downloadUrl: (reportId: string) =>
    `${API_BASE}/api/v1/odk/external-reports/${encodeURIComponent(reportId)}/download`,

  addReportResponse: (
    reportId: string,
    payload: { author: string; role: string; comment: string }
  ) =>
    apiFetch<ReportResponseDto>(
      `/api/v1/odk/external-reports/${encodeURIComponent(reportId)}/responses`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),
};