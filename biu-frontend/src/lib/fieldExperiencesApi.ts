import type {
  FieldExperience,
  FieldExperienceFilters,
  FieldExperienceMedia,
  FieldExperiencePayload,
} from "@/types/fieldExperience";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "") ||
  "http://127.0.0.1:8000";

export function resolveMediaUrl(filePath: string): string {
  if (!filePath) return "";
  if (filePath.startsWith("http://") || filePath.startsWith("https://")) {
    return filePath;
  }
  const normalized = filePath.startsWith("/") ? filePath : `/${filePath}`;
  return `${API_BASE}${normalized}`;
}

async function parseError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.detail === "string") return data.detail;
    return JSON.stringify(data);
  } catch {
    return `${res.status} ${res.statusText}`;
  }
}

export async function listFieldExperiences(
  filters: FieldExperienceFilters = {}
): Promise<FieldExperience[]> {
  const params = new URLSearchParams();
  if (filters.search?.trim()) params.set("search", filters.search.trim());
  if (filters.adoption_level) params.set("adoption_level", filters.adoption_level);
  if (filters.verification_status) {
    params.set("verification_status", filters.verification_status);
  }
  if (filters.state?.trim()) params.set("state", filters.state.trim());

  const qs = params.toString();
  const res = await fetch(
    `${API_BASE}/api/v1/field-experiences${qs ? `?${qs}` : ""}`,
    { cache: "no-store" }
  );
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function createFieldExperience(
  payload: FieldExperiencePayload
): Promise<FieldExperience> {
  const res = await fetch(`${API_BASE}/api/v1/field-experiences`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function updateFieldExperience(
  id: number,
  payload: Partial<FieldExperiencePayload>
): Promise<FieldExperience> {
  const res = await fetch(`${API_BASE}/api/v1/field-experiences/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function deleteFieldExperience(id: number): Promise<void> {
  const res = await fetch(`${API_BASE}/api/v1/field-experiences/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error(await parseError(res));
}

export async function uploadFieldExperienceMedia(
  id: number,
  files: File[],
  caption = ""
): Promise<FieldExperienceMedia[]> {
  const formData = new FormData();
  for (const file of files) {
    formData.append("files", file);
  }
  formData.append("caption", caption);

  const res = await fetch(`${API_BASE}/api/v1/field-experiences/${id}/media`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function deleteFieldExperienceMedia(
  experienceId: number,
  mediaId: number
): Promise<void> {
  const res = await fetch(
    `${API_BASE}/api/v1/field-experiences/${experienceId}/media/${mediaId}`,
    { method: "DELETE" }
  );
  if (!res.ok) throw new Error(await parseError(res));
}