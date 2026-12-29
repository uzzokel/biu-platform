import {
  BeneficiaryCreateInput,
  BeneficiaryRecord,
  ParastatalLookupResult,
} from "@/types/beneficiary";
import {
  DepartmentKPI,
  DepartmentKPICreateInput,
  DepartmentSummaryResponse,
} from "@/types/department";
import {
  OdkFormCreateInput,
  OdkFormDefinition,
  OdkSubmission,
  OdkSubmissionFilter,
} from "@/types/fieldOdk";
import {
  ParastatalRecord,
  ParastatalRecordCreateInput,
} from "@/types/parastatal";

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

export interface DepartmentKpiFilters {
  departmentName?: string;
  reportingPeriod?: string;
}

export function getDepartmentKpis(
  filters?: DepartmentKpiFilters
): Promise<DepartmentKPI[]> {
  const params = new URLSearchParams();
  if (filters?.departmentName?.trim()) {
    params.set("department_name", filters.departmentName.trim());
  }
  if (filters?.reportingPeriod?.trim()) {
    params.set("reporting_period", filters.reportingPeriod.trim());
  }
  const query = params.toString();
  return request<DepartmentKPI[]>(
    `/api/v1/departments/kpis${query ? `?${query}` : ""}`
  );
}

export function getDepartmentSummary(
  departmentName?: string
): Promise<DepartmentSummaryResponse> {
  const trimmed = departmentName?.trim();
  const query =
    trimmed && trimmed.toLowerCase() !== "all departments" && trimmed.toLowerCase() !== "all"
      ? `?department_name=${encodeURIComponent(trimmed)}`
      : "";
  return request<DepartmentSummaryResponse>(`/api/v1/departments/summary${query}`);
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

export interface ParastatalRecordFilters {
  parastatal?: string;
  state?: string;
  sector?: string;
  year?: string;
  search?: string;
}

export function getParastatalRecords(
  filters?: ParastatalRecordFilters
): Promise<ParastatalRecord[]> {
  const params = new URLSearchParams();
  if (filters?.parastatal?.trim()) {
    params.set("parastatal", filters.parastatal.trim());
  }
  if (filters?.state?.trim() && filters.state !== "ALL") {
    params.set("state", filters.state.trim());
  }
  if (filters?.sector?.trim() && filters.sector !== "ALL") {
    params.set("sector", filters.sector.trim());
  }
  if (filters?.year?.trim() && filters.year !== "ALL") {
    params.set("year", filters.year.trim());
  }
  if (filters?.search?.trim()) {
    params.set("search", filters.search.trim());
  }
  const query = params.toString();
  return request<ParastatalRecord[]>(
    `/api/v1/parastatals/records${query ? `?${query}` : ""}`
  );
}

export function createParastatalRecord(
  payload: ParastatalRecordCreateInput
): Promise<ParastatalRecord> {
  return request<ParastatalRecord>("/api/v1/parastatals/records", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function deleteParastatalRecord(id: number): Promise<void> {
  return request<void>(`/api/v1/parastatals/records/${id}`, {
    method: "DELETE",
  });
}

function getBearerHeaders(): HeadersInit {
  if (typeof window === "undefined") return {};
  const token =
    window.localStorage.getItem("biu_auth_token") ||
    window.localStorage.getItem("biu_token") ||
    window.localStorage.getItem("access_token") ||
    window.localStorage.getItem("token") ||
    window.sessionStorage.getItem("biu_auth_token") ||
    window.sessionStorage.getItem("biu_token") ||
    window.sessionStorage.getItem("access_token") ||
    "";
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function downloadAuthedFile(url: string, fallbackFilename: string): Promise<void> {
  const res = await fetch(url, { headers: getBearerHeaders() });
  if (!res.ok) {
    let detail = "";
    try {
      const data = await res.json();
      detail = data?.detail ? `: ${data.detail}` : "";
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(`Export failed (${res.status})${detail}`);
  }
  const blob = await res.blob();
  const disposition = res.headers.get("content-disposition") || "";
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const filename = match?.[1] || fallbackFilename;
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(objectUrl);
}

export function getParastatalTemplateUrl(parastatalCode: string): string {
  return `${API_BASE_URL}/api/v1/parastatals/records/template?parastatal=${encodeURIComponent(
    parastatalCode
  )}`;
}

export function getParastatalExportUrl(parastatalCode: string): string {
  return `${API_BASE_URL}/api/v1/parastatals/export-excel?parastatal=${encodeURIComponent(
    parastatalCode
  )}`;
}

export function downloadParastatalsExcel(parastatalCode: string): Promise<void> {
  return downloadAuthedFile(
    getParastatalExportUrl(parastatalCode),
    `parastatals-${parastatalCode || "all"}.xlsx`
  );
}

export async function uploadParastatalRecordsExcel(
  file: File
): Promise<ParastatalRecord[]> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(
    `${API_BASE_URL}/api/v1/parastatals/records/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    if (
      errorData?.detail?.row_errors &&
      Array.isArray(errorData.detail.row_errors)
    ) {
      throw new Error(errorData.detail.row_errors.join(" | "));
    }
    throw new Error(
      typeof errorData?.detail === "string"
        ? errorData.detail
        : `Upload failed with status ${response.status}`
    );
  }

  return response.json() as Promise<ParastatalRecord[]>;
}

export interface BeneficiaryFilters {
  search?: string;
  officerId?: string;
  officerState?: string;
  state?: string;
  year?: string;
}

export function lookupParastatalRc(
  rcNumber: string
): Promise<ParastatalLookupResult> {
  const params = new URLSearchParams({ rc: rcNumber.trim() });
  return request<ParastatalLookupResult>(
    `/api/v1/parastatals/lookup-rc?${params.toString()}`
  );
}

export function getBeneficiaryTemplateUrl(): string {
  return `${API_BASE_URL}/api/v1/beneficiaries/records/template`;
}

export function getBeneficiaryExportUrl(filters?: BeneficiaryFilters): string {
  const params = new URLSearchParams();
  if (filters?.search?.trim()) params.set("search", filters.search.trim());
  if (filters?.officerId?.trim())
    params.set("officer_id", filters.officerId.trim());
  if (filters?.officerState && filters.officerState !== "ALL")
    params.set("officer_state", filters.officerState);
  if (filters?.state && filters.state !== "ALL")
    params.set("state", filters.state);
  if (filters?.year && filters.year !== "ALL") params.set("year", filters.year);

  const query = params.toString();
  return `${API_BASE_URL}/api/v1/beneficiaries/export-excel${
    query ? `?${query}` : ""
  }`;
}

export function downloadBeneficiariesExcel(
  filters?: Parameters<typeof getBeneficiaryExportUrl>[0]
): Promise<void> {
  return downloadAuthedFile(
    getBeneficiaryExportUrl(filters),
    "beneficiaries-registry.xlsx"
  );
}

export async function uploadBeneficiariesExcel(
  file: File
): Promise<BeneficiaryRecord[]> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(
    `${API_BASE_URL}/api/v1/beneficiaries/records/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    if (
      errorData?.detail?.row_errors &&
      Array.isArray(errorData.detail.row_errors)
    ) {
      throw new Error(errorData.detail.row_errors.join(" | "));
    }
    throw new Error(
      typeof errorData?.detail === "string"
        ? errorData.detail
        : `Upload failed with status ${response.status}`
    );
  }

  const rows = (await response.json()) as BeneficiaryRecord[];
  return rows.map((r) => ({
    ...r,
    image_url:
      r.image_url && r.image_url.startsWith("/")
        ? `${API_BASE_URL}${r.image_url}`
        : r.image_url,
  }));
}

export async function getBeneficiaries(
  filters?: BeneficiaryFilters
): Promise<BeneficiaryRecord[]> {
  const params = new URLSearchParams();
  if (filters?.search?.trim()) params.set("search", filters.search.trim());
  if (filters?.officerId?.trim())
    params.set("officer_id", filters.officerId.trim());
  if (filters?.officerState && filters.officerState !== "ALL")
    params.set("officer_state", filters.officerState);
  if (filters?.state && filters.state !== "ALL")
    params.set("state", filters.state);
  if (filters?.year && filters.year !== "ALL") params.set("year", filters.year);

  const query = params.toString();
  const rows = await request<BeneficiaryRecord[]>(
    `/api/v1/beneficiaries/records${query ? `?${query}` : ""}`
  );
  return rows.map((r) => ({
    ...r,
    image_url:
      r.image_url && r.image_url.startsWith("/")
        ? `${API_BASE_URL}${r.image_url}`
        : r.image_url,
  }));
}

export async function createBeneficiary(
  payload: BeneficiaryCreateInput
): Promise<BeneficiaryRecord> {
  const formData = new FormData();
  formData.append("beneficiary_business_id", payload.beneficiary_business_id);
  formData.append("name", payload.name);
  formData.append("phone_number", (payload.phone_number || "").trim());
  formData.append("rc_number", payload.rc_number || "");
  formData.append("state", payload.state);
  formData.append("lga", payload.lga);
  formData.append("address", payload.address);
  formData.append("enterprise_type", payload.enterprise_type);
  formData.append("cluster_sector", payload.cluster_sector);
  formData.append("year_of_registration", payload.year_of_registration);
  formData.append("gender", payload.gender);
  if (payload.age != null) formData.append("age", String(payload.age));
  formData.append("education", payload.education);
  formData.append("annual_turnover", String(payload.annual_turnover));
  formData.append("year", payload.year);
  if (payload.gps_latitude != null)
    formData.append("gps_latitude", String(payload.gps_latitude));
  if (payload.gps_longitude != null)
    formData.append("gps_longitude", String(payload.gps_longitude));
  formData.append("registering_officer_id", payload.registering_officer_id);
  formData.append("officer_state", payload.officer_state);
  if (payload.image_file) {
    formData.append("image", payload.image_file);
  }

  const response = await fetch(`${API_BASE_URL}/api/v1/beneficiaries/records`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Failed to save beneficiary (${response.status})`);
  }

  const created = (await response.json()) as BeneficiaryRecord;
  return {
    ...created,
    image_url:
      created.image_url && created.image_url.startsWith("/")
        ? `${API_BASE_URL}${created.image_url}`
        : created.image_url,
  };
}

export function deleteBeneficiary(id: number): Promise<void> {
  return request<void>(`/api/v1/beneficiaries/records/${id}`, {
    method: "DELETE",
  });
}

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