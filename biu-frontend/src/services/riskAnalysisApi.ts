import type { RiskEntryInput, RiskEntryRecord } from "@/types/riskAnalysis";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://127.0.0.1:8000";

const BASE_URL = `${API_BASE}/api/v1/risk-analysis`;

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.detail === "string") return data.detail;
  } catch {
    // ignore non-JSON error bodies
  }
  return `${fallback} (HTTP ${res.status})`;
}

function serializePayload(payload: Partial<RiskEntryInput>) {
  return {
    ...payload,
    review_date: payload.review_date?.trim() ? payload.review_date.trim() : null,
    third_party_owner: payload.third_party_owner?.trim() ?? "",
    location: payload.location?.trim() ?? "",
  };
}

export async function fetchRiskEntries(params?: {
  search?: string;
  severity?: string;
  status?: string;
  mitigation_strategy?: string;
}): Promise<RiskEntryRecord[]> {
  const url = new URL(BASE_URL);
  if (params?.search?.trim()) url.searchParams.set("search", params.search.trim());
  if (params?.severity) url.searchParams.set("severity", params.severity);
  if (params?.status) url.searchParams.set("status", params.status);
  if (params?.mitigation_strategy) {
    url.searchParams.set("mitigation_strategy", params.mitigation_strategy);
  }

  const res = await fetch(url.toString(), { cache: "no-store" });
  if (!res.ok) {
    throw new Error(await parseError(res, "Failed to load risk entries"));
  }
  return res.json();
}

export async function createRiskEntry(
  payload: RiskEntryInput
): Promise<RiskEntryRecord> {
  const res = await fetch(BASE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(serializePayload(payload)),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, "Failed to create risk entry"));
  }
  return res.json();
}

export async function updateRiskEntry(
  id: number,
  payload: Partial<RiskEntryInput>
): Promise<RiskEntryRecord> {
  const res = await fetch(`${BASE_URL}/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(serializePayload(payload)),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, "Failed to update risk entry"));
  }
  return res.json();
}

export async function deleteRiskEntry(id: number): Promise<void> {
  const res = await fetch(`${BASE_URL}/${id}`, { method: "DELETE" });
  if (!res.ok) {
    throw new Error(await parseError(res, "Failed to delete risk entry"));
  }
}