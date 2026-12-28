"use client";

import { useRbac } from "@/hooks/useRbac";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ModuleNav } from "@/components/shared/ModuleNav";
import {
  createAdvisoryRequest,
  createCommunityPost,
  createCommunityThread,
  deleteAdvisoryRequest,
  deleteCommunityPost,
  uploadCommunityPostImage,
  listAdvisoryRequests,
  listCommunityPosts,
  listCommunityThreads,
  promoteAdvisoryToForum,
  reactToCommunityPost,
  replyToCommunityPost,
  sendThreadMessage,
  submitAdvisoryHumanReview,
} from "@/lib/advisoryApi";
import type {
  AdvisoryCategory,
  AdvisoryRequest,
  AdvisoryStatus,
  CommunityPost,
  CommunityThread,
  DeliveryChannel,
  PostType,
  ThreadType,
} from "@/types/advisory";

const REQUESTS_PER_PAGE = 8;
const POSTS_PER_PAGE = 6;

function makeRefCode() {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = Math.floor(100 + Math.random() * 900);
  return `ADV-${stamp}-${rand}`;
}

export default function AdvisoryPage() {
  const { canDelete } = useRbac();
  const [activeTab, setActiveTab] = useState<"desk" | "community">("desk");

  // Frame One state
  const [requests, setRequests] = useState<AdvisoryRequest[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [selectedRequest, setSelectedRequest] = useState<AdvisoryRequest | null>(
    null
  );

  const [refCode, setRefCode] = useState("ADV-PENDING");
  const [officerId, setOfficerId] = useState("OFF-KAN-009");
  const [stateName, setStateName] = useState("Kano");
  const [lga, setLga] = useState("Nassarawa");
  const [location, setLocation] = useState("Dakata Market");
  const [clientOrAgency, setClientOrAgency] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [deliveryChannel, setDeliveryChannel] = useState<DeliveryChannel>("table");
  const [category, setCategory] = useState<AdvisoryCategory>("pricing");
  const [question, setQuestion] = useState("");
  const [deliverableSummary, setDeliverableSummary] = useState("");

  // Human review drawer state
  const [reviewerId, setReviewerId] = useState("AGT-HQ-001");
  const [humanResponse, setHumanResponse] = useState("");
  const [reviewStatus, setReviewStatus] =
    useState<AdvisoryStatus>("human_verified");
  const [resendDelivery, setResendDelivery] = useState(true);

  // Frame Two state
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [postTypeFilter, setPostTypeFilter] = useState("");
  const [composerType, setComposerType] = useState<PostType>("insight");
  const [composerBody, setComposerBody] = useState("");
  const [productTitle, setProductTitle] = useState("");
  const [productPriceNote, setProductPriceNote] = useState("");
  const [tags, setTags] = useState("");
  const [attachPhoto, setAttachPhoto] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});

  // Threads / Chats
  const [threads, setThreads] = useState<CommunityThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<number | null>(null);
  const [newThreadTitle, setNewThreadTitle] = useState("");
  const [newThreadType, setNewThreadType] = useState<ThreadType>("group");
  const [chatInput, setChatInput] = useState("");

  // Shared UI status
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deletingPostId, setDeletingPostId] = useState<number | null>(null);
  const [requestPage, setRequestPage] = useState(1);
  const [postPage, setPostPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadDesk = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listAdvisoryRequests({
        status: statusFilter || undefined,
        category: categoryFilter || undefined,
      });
      setRequests(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load requests.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter]);

  const loadCommunity = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [postData, threadData] = await Promise.all([
        listCommunityPosts({ post_type: postTypeFilter || undefined }),
        listCommunityThreads(),
      ]);
      setPosts(postData);
      setThreads(threadData);
      setActiveThreadId((prev) =>
        prev === null && threadData.length > 0 ? threadData[0].id : prev
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load community.");
    } finally {
      setLoading(false);
    }
  }, [postTypeFilter]);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      setLoading(true);
      setError(null);
      if (activeTab === "desk") {
        const data = await listAdvisoryRequests({
          status: statusFilter || undefined,
          category: categoryFilter || undefined,
        }).catch((err) => {
          if (!cancelled) {
            setError(err instanceof Error ? err.message : "Failed to load requests.");
          }
          return null;
        });
        if (!cancelled && data) setRequests(data);
      } else {
        const res = await Promise.all([
          listCommunityPosts({ post_type: postTypeFilter || undefined }),
          listCommunityThreads(),
        ]).catch((err) => {
          if (!cancelled) {
            setError(err instanceof Error ? err.message : "Failed to load community.");
          }
          return null;
        });
        if (!cancelled && res) {
          const [postData, threadData] = res;
          setPosts(postData);
          setThreads(threadData);
          setActiveThreadId((prev) =>
            prev === null && threadData.length > 0 ? threadData[0].id : prev
          );
        }
      }
      if (!cancelled) setLoading(false);
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [activeTab, statusFilter, categoryFilter, postTypeFilter]);

  const kpis = useMemo(() => {
    const total = requests.length;
    const pendingHuman = requests.filter(
      (r) => r.status === "pending_human" || r.status === "ai_answered"
    ).length;
    const verified = requests.filter(
      (r) => r.status === "human_verified"
    ).length;
    const emailed = requests.filter((r) => r.delivery_status === "sent").length;
    return { total, pendingHuman, verified, emailed };
  }, [requests]);

  async function handleCreateRequest(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    setError(null);

    if (
      (deliveryChannel === "email" || deliveryChannel === "both") &&
      !contactEmail.trim() &&
      !contactPhone.trim()
    ) {
      setError(
        "Enter an email or phone number when delivery is set to Email or Both."
      );
      return;
    }

    setBusy(true);
    try {
      const created = await createAdvisoryRequest({
        reference_code: refCode.trim(),
        officer_id: officerId.trim(),
        state: stateName.trim(),
        lga: lga.trim(),
        location: location.trim(),
        client_or_agency: clientOrAgency.trim(),
        contact_email: contactEmail.trim(),
        contact_phone: contactPhone.trim(),
        delivery_channel: deliveryChannel,
        category,
        question: question.trim(),
        deliverable_summary: deliverableSummary.trim(),
      });
      setRequests((prev) => [created, ...prev]);
      setSelectedRequest(created);
      setHumanResponse(created.human_response || "");
      setQuestion("");
      setDeliverableSummary("");
      setRefCode(makeRefCode());
      setRequestPage(1);
      setNotice("Request logged and Tier-1 AI draft generated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit request.");
    } finally {
      setBusy(false);
    }
  }

  function openReviewDrawer(req: AdvisoryRequest) {
    setSelectedRequest(req);
    setHumanResponse(req.human_response || "");
    setReviewStatus("human_verified");
  }

  async function handleSaveHumanReview(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRequest) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await submitAdvisoryHumanReview(selectedRequest.id, {
        human_reviewer_id: reviewerId.trim(),
        human_response: humanResponse.trim(),
        deliverable_summary: selectedRequest.deliverable_summary,
        status: reviewStatus,
        resend_delivery: resendDelivery,
      });
      setRequests((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setSelectedRequest(updated);
      setNotice("Tier-2 human response saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save review.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePromoteToForum(req: AdvisoryRequest) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const post = await promoteAdvisoryToForum(req.id);
      setRequests((prev) =>
        prev.map((item) =>
          item.id === req.id ? { ...item, promoted_post_id: post.id } : item
        )
      );
      setPosts((prev) => [post, ...prev]);
      setPostPage(1);
      setNotice(`Shared ${req.reference_code} to Community Forum.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to share to forum.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteRequest(req: AdvisoryRequest) {
    if (!canDelete) return;
    const confirmed = window.confirm(
      `Delete advisory request "${req.reference_code}"? This cannot be undone.`
    );
    if (!confirmed) return;

    setDeletingId(req.id);
    setError(null);
    setNotice(null);
    try {
      await deleteAdvisoryRequest(req.id);
      setRequests((prev) => {
        const next = prev.filter((item) => item.id !== req.id);
        const maxPage = Math.max(1, Math.ceil(next.length / REQUESTS_PER_PAGE));
        setRequestPage((p) => Math.min(p, maxPage));
        return next;
      });
      if (selectedRequest?.id === req.id) {
        setSelectedRequest(null);
      }
      setNotice(`Deleted ${req.reference_code}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete request.");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleDeletePost(post: CommunityPost) {
    if (!canDelete) return;
    const label = post.product_title || post.body.slice(0, 40) || `#${post.id}`;
    const confirmed = window.confirm(
      `Delete community post "${label}"? This cannot be undone.`
    );
    if (!confirmed) return;

    setDeletingPostId(post.id);
    setError(null);
    setNotice(null);
    try {
      await deleteCommunityPost(post.id);
      setPosts((prev) => {
        const next = prev.filter((item) => item.id !== post.id);
        const maxPage = Math.max(1, Math.ceil(next.length / POSTS_PER_PAGE));
        setPostPage((p) => Math.min(p, maxPage));
        return next;
      });
      void loadDesk();
      setNotice(`Deleted post "${label}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete post.");
    } finally {
      setDeletingPostId(null);
    }
  }

  async function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    if (!composerBody.trim()) return;
    setBusy(true);
    setError(null);
    try {
      let mediaUrls: string[] = [];
      if (attachPhoto && photoFile) {
        const uploadedUrl = await uploadCommunityPostImage(photoFile);
        mediaUrls = [uploadedUrl];
      }
      const created = await createCommunityPost({
        author_officer_id: officerId.trim(),
        author_state: stateName.trim(),
        author_location: location.trim(),
        post_type: composerType,
        body: composerBody.trim(),
        product_title:
          composerType === "product_showcase" ? productTitle.trim() : "",
        product_price_note:
          composerType === "product_showcase" ? productPriceNote.trim() : "",
        tags: tags.trim(),
              media_urls: mediaUrls,
      });
      setPosts((prev) => [created, ...prev]);
      setComposerBody("");
      setProductTitle("");
      setProductPriceNote("");
      setTags("");
      setAttachPhoto(false);
      setPhotoFile(null);
      setPhotoPreviewUrl(null);
      setPostPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish post.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReact(postId: number, reactionType: "like" | "repost") {
    try {
      const updated = await reactToCommunityPost(
        postId,
        officerId.trim() || "OFF-KAN-009",
        reactionType
      );
      setPosts((prev) => prev.map((p) => (p.id === postId ? updated : p)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reaction failed.");
    }
  }

  async function handleReply(postId: number) {
    const draft = (replyDrafts[postId] || "").trim();
    if (!draft) return;
    try {
      const reply = await replyToCommunityPost(
        postId,
        officerId.trim() || "OFF-KAN-009",
        draft
      );
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                replies_count: p.replies_count + 1,
                replies: [...p.replies, reply],
              }
            : p
        )
      );
      setReplyDrafts((prev) => ({ ...prev, [postId]: "" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send reply.");
    }
  }

  async function handleCreateThread(e: React.FormEvent) {
    e.preventDefault();
    if (!newThreadTitle.trim()) return;
    try {
      const created = await createCommunityThread({
        title: newThreadTitle.trim(),
        thread_type: newThreadType,
        participants_csv: officerId.trim(),
      });
      setThreads((prev) => [created, ...prev]);
      setActiveThreadId(created.id);
      setNewThreadTitle("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create chat.");
    }
  }

  async function handleSendChat(e: React.FormEvent) {
    e.preventDefault();
    if (!activeThreadId || !chatInput.trim()) return;
    try {
      const msg = await sendThreadMessage(
        activeThreadId,
        officerId.trim() || "OFF-KAN-009",
        chatInput.trim()
      );
      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThreadId
            ? { ...t, messages: [...t.messages, msg] }
            : t
        )
      );
      setChatInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message.");
    }
  }

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) || null,
    [threads, activeThreadId]
  );

  const requestTotalPages = Math.max(
    1,
    Math.ceil(requests.length / REQUESTS_PER_PAGE)
  );
  const safeRequestPage = Math.min(requestPage, requestTotalPages);
  const paginatedRequests = requests.slice(
    (safeRequestPage - 1) * REQUESTS_PER_PAGE,
    safeRequestPage * REQUESTS_PER_PAGE
  );

  const postTotalPages = Math.max(1, Math.ceil(posts.length / POSTS_PER_PAGE));
  const safePostPage = Math.min(postPage, postTotalPages);
  const paginatedPosts = posts.slice(
    (safePostPage - 1) * POSTS_PER_PAGE,
    safePostPage * POSTS_PER_PAGE
  );

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-s30">Advisory Services</h1>
          <p className="text-sm text-p60-muted">
            Two-tier AI & human technical desk plus field officer community
            forum.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <ModuleNav />
          <div className="flex rounded-lg border border-s30-border bg-s30-soft p-1">
            <button
              type="button"
              onClick={() => setActiveTab("desk")}
              className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
                activeTab === "desk"
                  ? "bg-s30 text-white"
                  : "text-s30 hover:bg-white/60"
              }`}
            >
              Advisory Desk (Frame 1)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("community")}
              className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
                activeTab === "community"
                  ? "bg-s30 text-white"
                  : "text-s30 hover:bg-white/60"
              }`}
            >
              Community & Chats (Frame 2)
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {activeTab === "desk" ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-s30-border bg-white p-4">
              <div className="text-xs text-p60-muted">Total Requests</div>
              <div className="text-2xl font-bold text-s30">{kpis.total}</div>
            </div>
            <div className="rounded-xl border border-s30-border bg-white p-4">
              <div className="text-xs text-p60-muted">Awaiting Human</div>
              <div className="text-2xl font-bold text-amber-700">
                {kpis.pendingHuman}
              </div>
            </div>
            <div className="rounded-xl border border-s30-border bg-white p-4">
              <div className="text-xs text-p60-muted">Human Verified</div>
              <div className="text-2xl font-bold text-emerald-700">
                {kpis.verified}
              </div>
            </div>
            <div className="rounded-xl border border-s30-border bg-white p-4">
              <div className="text-xs text-p60-muted">Dispatched</div>
              <div className="text-2xl font-bold text-s30">{kpis.emailed}</div>
            </div>
          </div>

          <form
            onSubmit={handleCreateRequest}
            className="grid grid-cols-1 gap-4 rounded-xl border border-s30-border bg-white p-4 sm:grid-cols-3"
          >
            <h2 className="col-span-full text-base font-bold text-s30">
              Submit Advisory Request (Tier-1 AI Drafts Immediately)
            </h2>

            <input
              required
              value={refCode}
              onChange={(e) => setRefCode(e.target.value)}
              placeholder="Reference Code"
              className="rounded-lg border border-s30-border px-3 py-2 text-sm"
            />
            <input
              required
              value={officerId}
              onChange={(e) => setOfficerId(e.target.value)}
              placeholder="Officer ID (e.g. OFF-KAN-009)"
              className="rounded-lg border border-s30-border px-3 py-2 text-sm"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as AdvisoryCategory)}
              className="rounded-lg border border-s30-border px-3 py-2 text-sm"
            >
              <option value="pricing">Pricing & Market Rates</option>
              <option value="outlets">Outlet Locations</option>
              <option value="registration">Registration Procedures</option>
              <option value="technical_assistance">
                Technical Assistance
              </option>
            </select>

            <input
              required
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              placeholder="State"
              className="rounded-lg border border-s30-border px-3 py-2 text-sm"
            />
            <input
              required
              value={lga}
              onChange={(e) => setLga(e.target.value)}
              placeholder="LGA"
              className="rounded-lg border border-s30-border px-3 py-2 text-sm"
            />
            <input
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location / Market"
              className="rounded-lg border border-s30-border px-3 py-2 text-sm"
            />

            <input
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="Contact Email (for email delivery)"
              className="rounded-lg border border-s30-border px-3 py-2 text-sm"
            />
            <input
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="Phone / WhatsApp"
              className="rounded-lg border border-s30-border px-3 py-2 text-sm"
            />
            <select
              value={deliveryChannel}
              onChange={(e) =>
                setDeliveryChannel(e.target.value as DeliveryChannel)
              }
              className="rounded-lg border border-s30-border px-3 py-2 text-sm"
            >
              <option value="table">Display in Table Only</option>
              <option value="email">Send to Email / Contact</option>
              <option value="both">Table + Email / Contact</option>
            </select>

            <input
              value={clientOrAgency}
              onChange={(e) => setClientOrAgency(e.target.value)}
              placeholder="Client / Agency Context (optional)"
              className="rounded-lg border border-s30-border px-3 py-2 text-sm sm:col-span-2"
            />
            <input
              value={deliverableSummary}
              onChange={(e) => setDeliverableSummary(e.target.value)}
              placeholder="Expected Deliverable (optional)"
              className="rounded-lg border border-s30-border px-3 py-2 text-sm"
            />

            <textarea
              required
              rows={3}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about prices, outlet locations, registration steps, or technical assistance..."
              className="col-span-full rounded-lg border border-s30-border px-3 py-2 text-sm"
            />

            <div className="col-span-full flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-s30 px-4 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
              >
                {busy ? "Submitting..." : "Submit Request"}
              </button>
            </div>
          </form>

          <div className="flex flex-wrap gap-3">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setRequestPage(1);
              }}
              className="rounded-lg border border-s30-border bg-white px-3 py-1.5 text-sm"
            >
              <option value="">All Statuses</option>
              <option value="pending_human">Pending Human</option>
              <option value="human_verified">Human Verified</option>
              <option value="closed">Closed</option>
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setRequestPage(1);
              }}
              className="rounded-lg border border-s30-border bg-white px-3 py-1.5 text-sm"
            >
              <option value="">All Categories</option>
              <option value="pricing">Pricing</option>
              <option value="outlets">Outlets</option>
              <option value="registration">Registration</option>
              <option value="technical_assistance">Technical Assistance</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-s30-border bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-s30-border bg-s30-soft text-xs uppercase text-p60-muted">
                <tr>
                  <th className="px-4 py-3">Officer & Profile</th>
                  <th className="px-4 py-3">Category & Question</th>
                  <th className="px-4 py-3">Delivery</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-s30-border">
                {loading ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-6 text-center text-p60-muted"
                    >
                      Loading advisory requests...
                    </td>
                  </tr>
                ) : requests.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-6 text-center text-p60-muted"
                    >
                      No advisory requests yet.
                    </td>
                  </tr>
                ) : (
                  paginatedRequests.map((req) => (
                    <tr key={req.id} className="align-top">
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-semibold text-s30">
                          {req.officer_id}
                        </div>
                        <div className="text-xs text-p60-muted">
                          {req.state}, {req.lga} — {req.location}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-semibold uppercase text-p60-muted">
                          {req.reference_code} ·{" "}
                          {req.category.replace("_", " ")}
                        </div>
                        <div className="mt-1 text-s30">{req.question}</div>
                        {req.human_response && (
                          <div className="mt-1 text-xs text-emerald-800">
                            Verified: {req.human_response}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div>{req.delivery_channel}</div>
                        <div className="text-p60-muted">
                          {req.delivery_status}
                          {req.contact_email ? ` · ${req.contact_email}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {req.status}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => openReviewDrawer(req)}
                            className="rounded-md border border-s30-border px-2.5 py-1 text-xs font-semibold text-s30 hover:bg-s30-soft"
                          >
                            Review
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(req.promoted_post_id) || busy}
                            onClick={() => handlePromoteToForum(req)}
                            className="rounded-md bg-s30-soft px-2.5 py-1 text-xs font-semibold text-s30 hover:bg-s30 hover:text-white disabled:opacity-50"
                          >
                            {req.promoted_post_id ? "Shared" : "Share"}
                          </button>
                          {canDelete && (
<button
                            type="button"
                            disabled={deletingId === req.id || busy}
                            onClick={() => handleDeleteRequest(req)}
                            className="rounded-md px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                          >
                            {deletingId === req.id ? "Deleting..." : "Delete"}
                          </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            <div className="px-4 pb-3">
              <PaginationControls
                page={safeRequestPage}
                totalPages={requestTotalPages}
                totalItems={requests.length}
                onPrev={() => setRequestPage((p) => Math.max(1, p - 1))}
                onNext={() =>
                  setRequestPage((p) => Math.min(requestTotalPages, p + 1))
                }
              />
            </div>
          </div>

          {selectedRequest && (
            <form
              onSubmit={handleSaveHumanReview}
              className="space-y-4 rounded-xl border border-s30-border bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-s30">
                    Tier-2 Human Review — {selectedRequest.reference_code}
                  </h3>
                  <p className="text-xs text-p60-muted">
                    {selectedRequest.officer_id} · {selectedRequest.state},{" "}
                    {selectedRequest.location}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRequest(null)}
                  className="text-sm text-p60-muted hover:text-s30"
                >
                  Close
                </button>
              </div>

              <div className="rounded-lg bg-s30-soft p-3 text-xs whitespace-pre-wrap text-s30">
                {selectedRequest.ai_response || "No AI draft recorded."}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  required
                  value={reviewerId}
                  onChange={(e) => setReviewerId(e.target.value)}
                  placeholder="Human Reviewer ID"
                  className="rounded-lg border border-s30-border px-3 py-2 text-sm"
                />
                <select
                  value={reviewStatus}
                  onChange={(e) =>
                    setReviewStatus(e.target.value as AdvisoryStatus)
                  }
                  className="rounded-lg border border-s30-border px-3 py-2 text-sm"
                >
                  <option value="human_verified">Human Verified</option>
                  <option value="pending_human">Keep Pending Human</option>
                  <option value="closed">Closed</option>
                </select>
                <label className="flex items-center gap-2 text-sm text-s30">
                  <input
                    type="checkbox"
                    checked={resendDelivery}
                    onChange={(e) => setResendDelivery(e.target.checked)}
                  />
                  Dispatch final email/contact
                </label>
              </div>

              <textarea
                required
                rows={4}
                value={humanResponse}
                onChange={(e) => setHumanResponse(e.target.value)}
                placeholder="Write verified human guidance, outlet details, or fee confirmation..."
                className="w-full rounded-lg border border-s30-border px-3 py-2 text-sm"
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-s30 px-4 py-2 text-sm font-semibold text-white"
                >
                  Save Human Response
                </button>
              </div>
            </form>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <form
              onSubmit={handleCreatePost}
              className="space-y-3 rounded-xl border border-s30-border bg-white p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-s30">
                  Post to Community Feed
                </span>
                <select
                  value={composerType}
                  onChange={(e) => setComposerType(e.target.value as PostType)}
                  className="rounded-lg border border-s30-border px-2.5 py-1 text-xs"
                >
                  <option value="insight">Field Insight</option>
                  <option value="question">Question</option>
                  <option value="product_showcase">Product Showcase</option>
                </select>
              </div>

              {composerType === "product_showcase" && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    value={productTitle}
                    onChange={(e) => setProductTitle(e.target.value)}
                    placeholder="Product / Input Title"
                    className="rounded-lg border border-s30-border px-3 py-2 text-sm"
                  />
                  <input
                    value={productPriceNote}
                    onChange={(e) => setProductPriceNote(e.target.value)}
                    placeholder="Price / Unit Note (e.g. ₦45,000/bag)"
                    className="rounded-lg border border-s30-border px-3 py-2 text-sm"
                  />
                </div>
              )}

              <textarea
                required
                rows={3}
                value={composerBody}
                onChange={(e) => setComposerBody(e.target.value)}
                placeholder="Share market notes, verified guidance, or showcase an input..."
                className="w-full rounded-lg border border-s30-border px-3 py-2 text-sm"
              />
              <div className="space-y-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-s30">
                  <input
                    type="checkbox"
                    checked={attachPhoto}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setAttachPhoto(checked);
                      if (!checked) {
                        setPhotoFile(null);
                        setPhotoPreviewUrl(null);
                      }
                    }}
                  />
                  Attach picture (optional)
                </label>

                {attachPhoto && (
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        setPhotoFile(f);
                        setPhotoPreviewUrl(f ? URL.createObjectURL(f) : null);
                      }}
                      className="text-xs text-s30"
                    />
                    {photoPreviewUrl && (
                      <img
                        src={photoPreviewUrl}
                        alt="Upload preview"
                        className="h-16 w-16 rounded-lg border border-s30-border object-cover"
                      />
                    )}
                  </div>
                )}
              </div>


              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="Tags (comma separated)"
                  className="rounded-lg border border-s30-border px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-s30 px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Publish
                </button>
              </div>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                value={postTypeFilter}
                onChange={(e) => {
                  setPostTypeFilter(e.target.value);
                  setPostPage(1);
                }}
                className="rounded-lg border border-s30-border bg-white px-3 py-1.5 text-sm"
              >
                <option value="">All Post Types</option>
                <option value="insight">Insights</option>
                <option value="question">Questions</option>
                <option value="product_showcase">Product Showcases</option>
              </select>
              <button
                type="button"
                onClick={() => void loadCommunity()}
                className="rounded-lg border border-s30-border bg-white px-3 py-1.5 text-xs font-semibold text-s30 hover:bg-s30-soft"
              >
                Refresh Feed
              </button>
            </div>

            {loading ? (
              <div className="rounded-xl border border-s30-border bg-white p-6 text-center text-sm text-p60-muted">
                Loading community posts...
              </div>
            ) : posts.length === 0 ? (
              <div className="rounded-xl border border-s30-border bg-white p-6 text-center text-sm text-p60-muted">
                No community posts yet.
              </div>
            ) : (
              <div className="space-y-3">
                {paginatedPosts.map((post) => (
                  <article
                    key={post.id}
                    className="space-y-3 rounded-xl border border-s30-border bg-white p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-s30">
                          {post.author_officer_id} · {post.author_state}
                          {post.author_location ? ` (${post.author_location})` : ""}
                        </div>
                        <div className="text-[11px] uppercase text-p60-muted">
                          {post.post_type.replace("_", " ")}
                          {post.product_title ? ` · ${post.product_title}` : ""}
                          {post.product_price_note
                            ? ` · ${post.product_price_note}`
                            : ""}
                        </div>
                      </div>
                      {canDelete && (
<button
                        type="button"
                        disabled={deletingPostId === post.id || busy}
                        onClick={() => handleDeletePost(post)}
                        className="rounded-md px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                      >
                        {deletingPostId === post.id ? "Deleting..." : "Delete"}
                      </button>
                      )}
                    </div>

                    <p className="whitespace-pre-wrap text-sm text-s30">
                      {post.body}
                    </p>

                    {post.media_urls && post.media_urls.length > 0 && (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {post.media_urls.map((url, idx) => (
                          <img
                            key={`${post.id}-img-${idx}`}
                            src={url.startsWith("http") ? url : `http://127.0.0.1:8000${url}`}
                            alt={`Post attachment ${idx + 1}`}
                            className="max-h-60 w-full rounded-lg border border-s30-border object-cover"
                          />
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 border-t border-s30-border pt-2 text-xs">
                      <button
                        type="button"
                        onClick={() => void handleReact(post.id, "like")}
                        className="rounded-md border border-s30-border px-2.5 py-1 hover:bg-s30-soft"
                      >
                        Like ({post.likes_count})
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReact(post.id, "repost")}
                        className="rounded-md border border-s30-border px-2.5 py-1 hover:bg-s30-soft"
                      >
                        Repost ({post.reposts_count})
                      </button>
                      <span className="text-p60-muted">
                        Replies ({post.replies_count})
                      </span>
                    </div>

                    {post.replies.length > 0 && (
                      <div className="space-y-1.5 rounded-lg bg-s30-soft p-3 text-xs">
                        {post.replies.map((reply) => (
                          <div key={reply.id}>
                            <span className="font-semibold text-s30">
                              {reply.author_officer_id}:
                            </span>{" "}
                            <span>{reply.body}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <input
                        value={replyDrafts[post.id] || ""}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [post.id]: e.target.value,
                          }))
                        }
                        placeholder="Write a reply..."
                        className="flex-1 rounded-lg border border-s30-border px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleReply(post.id)}
                        className="rounded-lg bg-s30 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Reply
                      </button>
                    </div>
                  </article>
                ))}

                <div className="rounded-xl border border-s30-border bg-white px-4 pb-3">
                  <PaginationControls
                    page={safePostPage}
                    totalPages={postTotalPages}
                    totalItems={posts.length}
                    onPrev={() => setPostPage((p) => Math.max(1, p - 1))}
                    onNext={() =>
                      setPostPage((p) => Math.min(postTotalPages, p + 1))
                    }
                  />
                </div>
              </div>
            )}
          </div>

          <aside className="space-y-4 rounded-xl border border-s30-border bg-white p-4">
            <h2 className="text-sm font-bold text-s30">Officer Chats</h2>
            <form onSubmit={handleCreateThread} className="space-y-2">
              <input
                value={newThreadTitle}
                onChange={(e) => setNewThreadTitle(e.target.value)}
                placeholder="New thread title..."
                className="w-full rounded-lg border border-s30-border px-3 py-1.5 text-xs"
              />
              <div className="flex gap-2">
                <select
                  value={newThreadType}
                  onChange={(e) =>
                    setNewThreadType(e.target.value as ThreadType)
                  }
                  className="rounded-lg border border-s30-border px-2 py-1.5 text-xs"
                >
                  <option value="group">Group</option>
                  <option value="direct">Direct</option>
                </select>
                <button
                  type="submit"
                  className="flex-1 rounded-lg bg-s30 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Create Thread
                </button>
              </div>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {threads.map((thread) => (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => setActiveThreadId(thread.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                    activeThreadId === thread.id
                      ? "bg-s30 text-white"
                      : "bg-s30-soft text-s30"
                  }`}
                >
                  {thread.title}
                </button>
              ))}
            </div>

            {activeThread ? (
              <div className="space-y-3">
                <div className="max-h-64 space-y-2 overflow-y-auto rounded-lg bg-s30-soft p-3 text-xs">
                  {activeThread.messages.length === 0 ? (
                    <div className="text-p60-muted">No messages yet.</div>
                  ) : (
                    activeThread.messages.map((msg) => (
                      <div key={msg.id}>
                        <span className="font-semibold text-s30">
                          {msg.sender_officer_id}:
                        </span>{" "}
                        <span>{msg.body}</span>
                      </div>
                    ))
                  )}
                </div>
                <form onSubmit={handleSendChat} className="flex gap-2">
                  <input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Send message..."
                    className="flex-1 rounded-lg border border-s30-border px-3 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-s30 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Send
                  </button>
                </form>
              </div>
            ) : (
              <div className="text-xs text-p60-muted">
                Select or create a thread to chat.
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

function PaginationControls({
  page,
  totalPages,
  totalItems,
  onPrev,
  onNext,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  onPrev: () => void;
  onNext: () => void;
}) {
  if (totalItems === 0) return null;
  return (
    <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3 text-xs text-slate-600">
      <span>
        Page {page} of {totalPages} ({totalItems} total)
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={onPrev}
          className="rounded-md border border-slate-300 px-2.5 py-1 font-medium hover:bg-slate-50 disabled:opacity-40"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={onNext}
          className="rounded-md border border-slate-300 px-2.5 py-1 font-medium hover:bg-slate-50 disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}