import type {
  SuccessStoryInput,
  SuccessStoryPhotoRecord,
  SuccessStoryRecord,
} from "@/types/successStories";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://127.0.0.1:8000";

const BASE_URL = `${API_BASE}/api/v1/success-stories`;

export function resolveUploadUrl(filePath: string): string {
  if (/^https?:\/\//i.test(filePath)) return filePath;
  return `${API_BASE}${filePath.startsWith("/") ? "" : "/"}${filePath}`;
}

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.detail === "string") return data.detail;
  } catch {
    // ignore non-JSON error bodies
  }
  return `${fallback} (HTTP ${res.status})`;
}

export async function fetchSuccessStories(params?: {
  search?: string;
  replicability?: string;
  verification_status?: string;
}): Promise<SuccessStoryRecord[]> {
  const url = new URL(BASE_URL);
  if (params?.search?.trim()) url.searchParams.set("search", params.search.trim());
  if (params?.replicability)
    url.searchParams.set("replicability", params.replicability);
  if (params?.verification_status)
    url.searchParams.set("verification_status", params.verification_status);

  const res = await fetch(url.toString(), { cache: "no-store" });
  if (!res.ok) {
    throw new Error(await parseError(res, "Failed to load success stories"));
  }
  return res.json();
}

export async function createSuccessStory(
  payload: SuccessStoryInput
): Promise<SuccessStoryRecord> {
  const res = await fetch(BASE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, "Failed to create success story"));
  }
  return res.json();
}

export async function updateSuccessStory(
  id: number,
  payload: Partial<SuccessStoryInput>
): Promise<SuccessStoryRecord> {
  const res = await fetch(`${BASE_URL}/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, "Failed to update success story"));
  }
  return res.json();
}

export async function deleteSuccessStory(id: number): Promise<void> {
  const res = await fetch(`${BASE_URL}/${id}`, { method: "DELETE" });
  if (!res.ok) {
    throw new Error(await parseError(res, "Failed to delete success story"));
  }
}

export async function uploadSuccessStoryPhotos(
  storyId: number,
  files: File[],
  caption = ""
): Promise<SuccessStoryPhotoRecord[]> {
  const formData = new FormData();
  for (const file of files) {
    formData.append("files", file);
  }
  if (caption.trim()) {
    formData.append("caption", caption.trim());
  }

  const res = await fetch(`${BASE_URL}/${storyId}/photos`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    throw new Error(await parseError(res, "Failed to upload story photos"));
  }
  return res.json();
}

export async function deleteSuccessStoryPhoto(
  storyId: number,
  photoId: number
): Promise<void> {
  const res = await fetch(`${BASE_URL}/${storyId}/photos/${photoId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error(await parseError(res, "Failed to delete photo"));
  }
}