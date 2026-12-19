import type {
  LessonCaptureInput,
  LessonCaptureRecord,
  PolicyReportInput,
  PolicyReportRecord,
} from "@/types/lessonsLearned";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000";

const LESSONS_URL = `${API_BASE}/api/v1/lessons-learned`;
const POLICY_URL = `${LESSONS_URL}/policy-reports`;

async function parseJson<T>(res: Response, fallback: string): Promise<T> {
  if (!res.ok) {
    let detail = fallback;
    try {
      const body = await res.json();
      if (body?.detail) detail = String(body.detail);
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export async function fetchLessons(params?: {
  q?: string;
  severity?: string;
  state?: string;
}): Promise<LessonCaptureRecord[]> {
  const sp = new URLSearchParams();
  if (params?.q?.trim()) sp.set("q", params.q.trim());
  if (params?.severity?.trim()) sp.set("severity", params.severity.trim());
  if (params?.state?.trim()) sp.set("state", params.state.trim());
  const qs = sp.toString();
  const res = await fetch(qs ? `${LESSONS_URL}?${qs}` : LESSONS_URL, {
    cache: "no-store",
  });
  return parseJson<LessonCaptureRecord[]>(res, "Failed to load lessons learned.");
}

export async function createLesson(
  payload: LessonCaptureInput
): Promise<LessonCaptureRecord> {
  const res = await fetch(LESSONS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJson<LessonCaptureRecord>(res, "Failed to save lesson learned.");
}

export async function updateLesson(
  id: number,
  payload: Partial<LessonCaptureInput>
): Promise<LessonCaptureRecord> {
  const res = await fetch(`${LESSONS_URL}/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJson<LessonCaptureRecord>(res, "Failed to update lesson learned.");
}

export async function deleteLesson(id: number): Promise<void> {
  const res = await fetch(`${LESSONS_URL}/${id}`, { method: "DELETE" });
  if (!res.ok) {
    throw new Error("Failed to delete lesson learned.");
  }
}

export async function fetchPolicyReports(): Promise<PolicyReportRecord[]> {
  const res = await fetch(POLICY_URL, { cache: "no-store" });
  return parseJson<PolicyReportRecord[]>(res, "Failed to load policy reports.");
}

export async function createPolicyReport(
  payload: PolicyReportInput
): Promise<PolicyReportRecord> {
  const res = await fetch(POLICY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJson<PolicyReportRecord>(res, "Failed to log policy report.");
}

export async function deletePolicyReport(id: number): Promise<void> {
  const res = await fetch(`${POLICY_URL}/${id}`, { method: "DELETE" });
  if (!res.ok) {
    throw new Error("Failed to delete policy report.");
  }
}