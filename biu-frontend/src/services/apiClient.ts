import { DepartmentKPI, DepartmentKPICreateInput } from "@/types/department";
import {
  OdkFormCreateInput,
  OdkFormDefinition,
  OdkSubmission,
  OdkSubmissionFilter,
} from "@/types/fieldOdk";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(
      errorBody || `Request failed with status ${response.status}`
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export function getDepartmentKpis(): Promise<DepartmentKPI[]> {
  return request<DepartmentKPI[]>("/api/v1/departments/kpis");
}

export function createDepartmentKpi(
  payload: DepartmentKPICreateInput
): Promise<DepartmentKPI> {
  return request<DepartmentKPI>("/api/v1/departments/kpis", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function deleteDepartmentKpi(id: number): Promise<void> {
  return request<void>(`/api/v1/departments/kpis/${id}`, {
    method: "DELETE",
  });
}

export function getKpiTemplateUrl(): string {
  return `${API_BASE_URL}/api/v1/departments/kpis/template`;
}

export async function uploadDepartmentKpisExcel(
  file: File
): Promise<DepartmentKPI[]> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/api/v1/departments/kpis/upload`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    if (errorData?.detail?.row_errors && Array.isArray(errorData.detail.row_errors)) {
      throw new Error(errorData.detail.row_errors.join(" | "));
    }
    throw new Error(
      typeof errorData?.detail === "string"
        ? errorData.detail
        : `Upload failed with status ${response.status}`
    );
  }

  return response.json() as Promise<DepartmentKPI[]>;
}

// --- Field ODK Telemetry ---

export function getOdkOpenRosaBaseUrl(): string {
  return `${API_BASE_URL}/api/v1/field-odk/openrosa`;
}

export function getOdkForms(): Promise<OdkFormDefinition[]> {
  return request<OdkFormDefinition[]>("/api/v1/field-odk/forms");
}

export function registerOdkForm(
  payload: OdkFormCreateInput
): Promise<OdkFormDefinition> {
  return request<OdkFormDefinition>("/api/v1/field-odk/forms", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getOdkSubmissions(
  filters?: Partial<OdkSubmissionFilter>
): Promise<OdkSubmission[]> {
  const params = new URLSearchParams();
  if (filters?.formId?.trim()) {
    params.set("form_id", filters.formId.trim());
  }
  if (filters?.reportingPeriod?.trim()) {
    params.set("reporting_period", filters.reportingPeriod.trim());
  }
  const query = params.toString();
  return request<OdkSubmission[]>(
    `/api/v1/field-odk/submissions${query ? `?${query}` : ""}`
  );
}

export function deleteOdkSubmission(id: number): Promise<void> {
  return request<void>(`/api/v1/field-odk/submissions/${id}`, {
    method: "DELETE",
  });
}