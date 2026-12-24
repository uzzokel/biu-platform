import type { OdkAnalyzedFile } from "@/types/odkAnalyzedFile";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "") ||
  "http://127.0.0.1:8000";

const BASE_PATH = `${API_BASE}/api/v1/odk-analytics/analyzed-files`;

async function parseError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.detail === "string") return data.detail;
    return JSON.stringify(data);
  } catch {
    return `${res.status} ${res.statusText}`;
  }
}

export async function listAnalyzedFiles(params?: {
  reportingPeriod?: string;
  search?: string;
}): Promise<OdkAnalyzedFile[]> {
  const qs = new URLSearchParams();
  if (params?.reportingPeriod?.trim()) {
    qs.set("reporting_period", params.reportingPeriod.trim());
  }
  if (params?.search?.trim()) {
    qs.set("search", params.search.trim());
  }
  const url = qs.toString() ? `${BASE_PATH}/?${qs.toString()}` : `${BASE_PATH}/`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function uploadAnalyzedFile(input: {
  file: File;
  reportingPeriod?: string;
  notes?: string;
  uploadedBy?: string;
}): Promise<OdkAnalyzedFile> {
  const formData = new FormData();
  formData.append("file", input.file);
  formData.append("reporting_period", input.reportingPeriod?.trim() || "");
  formData.append("notes", input.notes?.trim() || "");
  formData.append("uploaded_by", input.uploadedBy?.trim() || "");

  const res = await fetch(`${BASE_PATH}/upload`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export function getAnalyzedFileDownloadUrl(fileId: number): string {
  return `${BASE_PATH}/${fileId}/download`;
}

export async function deleteAnalyzedFile(fileId: number): Promise<void> {
  const res = await fetch(`${BASE_PATH}/${fileId}`, { method: "DELETE" });
  if (!res.ok) throw new Error(await parseError(res));
}
