import type {
  AwppbAnalysisResponse,
  AwppbFilters,
  AwppbPerformanceEntry,
  AwppbPerformanceRow,
  AwppbPerformanceUpsertInput,
  AwppbWorkplanCreateInput,
  AwppbWorkplanItem,
  AwppbWorkplanUpdateInput,
} from "@/types/awpb";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

function toSearchParams(filters?: AwppbFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (!filters) return params;
  if (filters.state_hq?.trim()) params.set("state_hq", filters.state_hq.trim());
  if (filters.component_department?.trim()) {
    params.set("component_department", filters.component_department.trim());
  }
  if (filters.category?.trim()) params.set("category", filters.category.trim());
  if (filters.period?.trim()) params.set("period", filters.period.trim());
  if (filters.q?.trim()) params.set("q", filters.q.trim());
  return params;
}

async function parseJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) detail = String(data.detail);
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

function getAuthHeaders(): HeadersInit {
  if (typeof window === "undefined") return {};
  const token =
    window.localStorage.getItem("biu_auth_token") || window.localStorage.getItem("biu_token") ||
    window.localStorage.getItem("access_token") ||
    window.localStorage.getItem("token") ||
    window.sessionStorage.getItem("biu_auth_token") || window.sessionStorage.getItem("biu_token") ||
    window.sessionStorage.getItem("access_token") ||
    "";
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function downloadBinaryExport(
  url: string,
  mimeType: string,
  fallbackFilename: string
): Promise<void> {
  const res = await fetch(url, { headers: getAuthHeaders() });
  if (!res.ok) {
    throw new Error(`Export failed (${res.status})`);
  }
  const buffer = await res.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const blob = new Blob([bytes], { type: mimeType });

  const disposition = res.headers.get("content-disposition") || "";
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const filename = match?.[1] || fallbackFilename;

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}

export function fetchWorkplanItems(
  filters?: AwppbFilters
): Promise<AwppbWorkplanItem[]> {
  const qs = toSearchParams(filters).toString();
  return fetch(`${API_BASE}/api/v1/awpb/items${qs ? `?${qs}` : ""}`).then(
    parseJson<AwppbWorkplanItem[]>
  );
}

export function createWorkplanItem(
  payload: AwppbWorkplanCreateInput
): Promise<AwppbWorkplanItem> {
  return fetch(`${API_BASE}/api/v1/awpb/items`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).then(parseJson<AwppbWorkplanItem>);
}

export function updateWorkplanItem(
  itemId: number,
  payload: AwppbWorkplanUpdateInput
): Promise<AwppbWorkplanItem> {
  return fetch(`${API_BASE}/api/v1/awpb/items/${itemId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).then(parseJson<AwppbWorkplanItem>);
}

export function deleteWorkplanItem(itemId: number): Promise<void> {
  return fetch(`${API_BASE}/api/v1/awpb/items/${itemId}`, {
    method: "DELETE",
  }).then(async (res) => {
    if (!res.ok) throw new Error(`Delete failed (${res.status})`);
  });
}

export function fetchPerformanceRows(
  filters?: AwppbFilters
): Promise<AwppbPerformanceRow[]> {
  const qs = toSearchParams(filters).toString();
  return fetch(`${API_BASE}/api/v1/awpb/performance${qs ? `?${qs}` : ""}`).then(
    parseJson<AwppbPerformanceRow[]>
  );
}

export function upsertPerformanceEntry(
  workplanItemId: number,
  payload: AwppbPerformanceUpsertInput
): Promise<AwppbPerformanceEntry> {
  return fetch(`${API_BASE}/api/v1/awpb/performance/${workplanItemId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).then(parseJson<AwppbPerformanceEntry>);
}

export function fetchAwppbAnalysis(
  filters?: AwppbFilters
): Promise<AwppbAnalysisResponse> {
  const qs = toSearchParams(filters).toString();
  return fetch(`${API_BASE}/api/v1/awpb/analysis${qs ? `?${qs}` : ""}`).then(
    parseJson<AwppbAnalysisResponse>
  );
}

export function exportAwppbExcel(filters?: AwppbFilters): Promise<void> {
  const qs = toSearchParams(filters).toString();
  return downloadBinaryExport(
    `${API_BASE}/api/v1/awpb/items/export-excel${qs ? `?${qs}` : ""}`,
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "awpb-budget-construction.xlsx"
  );
}

export function exportAwppbConstructionPdf(
  filters?: AwppbFilters
): Promise<void> {
  const qs = toSearchParams(filters).toString();
  return downloadBinaryExport(
    `${API_BASE}/api/v1/awpb/items/export-pdf${qs ? `?${qs}` : ""}`,
    "application/pdf",
    "awpb-budget-construction.pdf"
  );
}

export function exportAwppbPerformancePdf(
  filters?: AwppbFilters
): Promise<void> {
  const qs = toSearchParams(filters).toString();
  return downloadBinaryExport(
    `${API_BASE}/api/v1/awpb/performance/export-pdf${qs ? `?${qs}` : ""}`,
    "application/pdf",
    "awpb-budget-performance.pdf"
  );
}