import type {
  AdvisoryHumanReviewPayload,
  AdvisoryRequest,
  AdvisoryRequestCreate,
  CommunityMessage,
  CommunityPost,
  CommunityPostCreate,
  CommunityReply,
  CommunityThread,
  ReactionType,
  ThreadType,
} from "@/types/advisory";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
  "http://127.0.0.1:8000";

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(detail || `Request failed (${res.status})`);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

export function listAdvisoryRequests(filters?: {
  status?: string;
  category?: string;
  state?: string;
  officer_id?: string;
}): Promise<AdvisoryRequest[]> {
  const params = new URLSearchParams();
  if (filters?.status) params.set("status", filters.status);
  if (filters?.category) params.set("category", filters.category);
  if (filters?.state) params.set("state", filters.state);
  if (filters?.officer_id) params.set("officer_id", filters.officer_id);
  const qs = params.toString();
  return requestJson<AdvisoryRequest[]>(
    `/api/v1/advisory/requests${qs ? `?${qs}` : ""}`
  );
}

export function createAdvisoryRequest(
  payload: AdvisoryRequestCreate
): Promise<AdvisoryRequest> {
  return requestJson<AdvisoryRequest>("/api/v1/advisory/requests", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function submitAdvisoryHumanReview(
  requestId: number,
  payload: AdvisoryHumanReviewPayload
): Promise<AdvisoryRequest> {
  return requestJson<AdvisoryRequest>(
    `/api/v1/advisory/requests/${requestId}/human-review`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

export function promoteAdvisoryToForum(
  requestId: number
): Promise<CommunityPost> {
  return requestJson<CommunityPost>(
    `/api/v1/advisory/requests/${requestId}/promote-to-forum`,
    { method: "POST" }
  );
}

export function deleteAdvisoryRequest(requestId: number): Promise<void> {
  return requestJson<void>(`/api/v1/advisory/requests/${requestId}`, {
    method: "DELETE",
  });
}

export function listCommunityPosts(filters?: {
  post_type?: string;
  state?: string;
}): Promise<CommunityPost[]> {
  const params = new URLSearchParams();
  if (filters?.post_type) params.set("post_type", filters.post_type);
  if (filters?.state) params.set("state", filters.state);
  const qs = params.toString();
  return requestJson<CommunityPost[]>(
    `/api/v1/advisory/community/posts${qs ? `?${qs}` : ""}`
  );
}

export async function uploadCommunityPostImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${API_BASE}/api/v1/advisory/community/uploads`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(detail || `Image upload failed (${res.status})`);
  }

  const data = (await res.json()) as { url: string };
  return data.url.startsWith("http") ? data.url : `${API_BASE}${data.url}`;
}

export function createCommunityPost(
  payload: CommunityPostCreate
): Promise<CommunityPost> {
  return requestJson<CommunityPost>("/api/v1/advisory/community/posts", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function reactToCommunityPost(
  postId: number,
  officer_id: string,
  reaction_type: ReactionType
): Promise<CommunityPost> {
  return requestJson<CommunityPost>(
    `/api/v1/advisory/community/posts/${postId}/react`,
    {
      method: "POST",
      body: JSON.stringify({ officer_id, reaction_type }),
    }
  );
}

export function deleteCommunityPost(postId: number): Promise<void> {
  return requestJson<void>(`/api/v1/advisory/community/posts/${postId}`, {
    method: "DELETE",
  });
}

export function replyToCommunityPost(
  postId: number,
  author_officer_id: string,
  body: string
): Promise<CommunityReply> {
  return requestJson<CommunityReply>(
    `/api/v1/advisory/community/posts/${postId}/replies`,
    {
      method: "POST",
      body: JSON.stringify({ author_officer_id, body }),
    }
  );
}

export function listCommunityThreads(): Promise<CommunityThread[]> {
  return requestJson<CommunityThread[]>("/api/v1/advisory/community/threads");
}

export function createCommunityThread(payload: {
  title: string;
  thread_type: ThreadType;
  participants_csv?: string;
}): Promise<CommunityThread> {
  return requestJson<CommunityThread>("/api/v1/advisory/community/threads", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function sendThreadMessage(
  threadId: number,
  sender_officer_id: string,
  body: string
): Promise<CommunityMessage> {
  return requestJson<CommunityMessage>(
    `/api/v1/advisory/community/threads/${threadId}/messages`,
    {
      method: "POST",
      body: JSON.stringify({ sender_officer_id, body }),
    }
  );
}