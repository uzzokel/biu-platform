export type AdvisoryCategory =
  | "pricing"
  | "outlets"
  | "registration"
  | "technical_assistance";

export type DeliveryChannel = "table" | "email" | "both";
export type DeliveryStatus = "pending" | "sent" | "failed";
export type AdvisoryStatus =
  | "ai_answered"
  | "pending_human"
  | "human_verified"
  | "closed";

export type PostType = "question" | "insight" | "product_showcase";
export type ReactionType = "like" | "repost";
export type ThreadType = "group" | "direct";

export interface AdvisoryRequest {
  id: number;
  reference_code: string;
  officer_id: string;
  state: string;
  lga: string;
  location: string;
  client_or_agency: string;
  contact_email: string;
  contact_phone: string;
  delivery_channel: DeliveryChannel;
  delivery_status: DeliveryStatus;
  category: AdvisoryCategory;
  question: string;
  deliverable_summary: string;
  status: AdvisoryStatus;
  ai_response: string;
  ai_confidence: string;
  ai_answered_at: string | null;
  human_response: string;
  human_reviewer_id: string;
  human_reviewed_at: string | null;
  promoted_post_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface AdvisoryRequestCreate {
  reference_code: string;
  officer_id: string;
  state: string;
  lga: string;
  location: string;
  client_or_agency?: string;
  contact_email?: string;
  contact_phone?: string;
  delivery_channel: DeliveryChannel;
  category: AdvisoryCategory;
  question: string;
  deliverable_summary?: string;
}

export interface AdvisoryHumanReviewPayload {
  human_reviewer_id: string;
  human_response: string;
  deliverable_summary?: string;
  status: AdvisoryStatus;
  resend_delivery?: boolean;
}

export interface CommunityReply {
  id: number;
  post_id: number;
  author_officer_id: string;
  body: string;
  created_at: string;
}

export interface CommunityPost {
  id: number;
  author_officer_id: string;
  author_state: string;
  author_location: string;
  post_type: PostType;
  body: string;
  product_title: string;
  product_price_note: string;
  tags: string;
  media_urls: string[];
  repost_of_id: number | null;
  likes_count: number;
  reposts_count: number;
  replies_count: number;
  is_pinned: boolean;
  created_at: string;
  replies: CommunityReply[];
}

export interface CommunityPostCreate {
  author_officer_id: string;
  author_state?: string;
  author_location?: string;
  post_type: PostType;
  body: string;
  product_title?: string;
  product_price_note?: string;
  tags?: string;
  media_urls?: string[];
  repost_of_id?: number | null;
}

export interface CommunityMessage {
  id: number;
  thread_id: number;
  sender_officer_id: string;
  body: string;
  created_at: string;
}

export interface CommunityThread {
  id: number;
  title: string;
  thread_type: ThreadType;
  participants_csv: string;
  created_at: string;
  messages: CommunityMessage[];
}