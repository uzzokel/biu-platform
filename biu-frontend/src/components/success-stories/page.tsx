"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ModuleNav } from "@/components/shared/ModuleNav";
import {
  createSuccessStory,
  deleteSuccessStory,
  deleteSuccessStoryPhoto,
  fetchSuccessStories,
  resolveUploadUrl,
  updateSuccessStory,
  uploadSuccessStoryPhotos,
} from "@/services/successStoriesApi";
import type {
  ReplicabilityLevel,
  SuccessStoryInput,
  SuccessStoryRecord,
  VerificationStatus,
} from "@/types/successStories";
import {
  buildMapsUrl,
  exportSuccessStoriesPdf,
} from "@/utils/successStoriesPdfExport";
import { useAuth } from "@/components/auth/AuthProvider";
import { getCapabilities, normalizeRole } from "@/lib/rbac";

const DRAFT_STORY_CODE = "SS-QT42026-NEW";

function makeStoryCode(period = "Qt4-2026"): string {
  const clean = period.replace(/[^a-zA-Z0-9]/g, "").toUpperCase() || "2026";
  const bytes = new Uint8Array(4);
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.getRandomValues === "function"
  ) {
    crypto.getRandomValues(bytes);
  }
  const suffix = Array.from(bytes, (b) => (b % 36).toString(36))
    .join("")
    .padEnd(5, "0")
    .slice(0, 5)
    .toUpperCase();
  return `SS-${clean}-${suffix}`;
}

function createEmptyStoryForm(): SuccessStoryInput {
  return {
    reference_code: DRAFT_STORY_CODE,
    reporting_officer_id: "",
    state: "",
    lga: "",
    cluster: "",
    location: "",
    gps: "",
    business_name: "",
    reporting_period: "Qt4-2026",
    key_result_areas: "",
    story_title: "",
    original_expected_outcome: "",
    unexpected_positive_outcome: "",
    catalyst: "",
    beneficiaries_reach: "",
    value_added: "",
    replicability: "high",
    verification_status: "draft",
  };
}

function ReplicabilityBadge({ level }: { level: ReplicabilityLevel }) {
  const styles: Record<ReplicabilityLevel, string> = {
    high: "border-emerald-200 bg-emerald-100 text-emerald-800",
    medium: "border-sky-200 bg-sky-100 text-sky-800",
    low: "border-slate-200 bg-slate-100 text-slate-700",
  };
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase ${styles[level]}`}
    >
      {level}
    </span>
  );
}

export default function SuccessStoriesPage() {
  const { user: __rbacUser } = useAuth();
  const __rbacCaps = getCapabilities(normalizeRole(__rbacUser?.role));
  const canDelete = __rbacCaps.mutations === "all";
  const [stories, setStories] = useState<SuccessStoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [form, setForm] = useState<SuccessStoryInput>(() =>
    createEmptyStoryForm()
  );
  const [editingId, setEditingId] = useState<number | null>(null);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [photoCaption, setPhotoCaption] = useState("");
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [replicabilityFilter, setReplicabilityFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const captureGps = (silent = false) => {
    if (
      typeof navigator === "undefined" ||
      !("geolocation" in navigator)
    ) {
      if (!silent) setError("Geolocation is not supported by this browser.");
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
        setForm((prev) => ({ ...prev, gps: coords }));
        setGpsLoading(false);
        if (!silent) notify("GPS coordinates captured.");
      },
      (err) => {
        setGpsLoading(false);
        if (!silent) {
          setError(
            `Unable to fetch GPS (${err.message}). You can enter coordinates manually.`
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const rows = await fetchSuccessStories();
        if (!active) return;
        setStories(rows);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load success stories from backend."
        );
      } finally {
        if (active) {
          setLoading(false);
          setForm((prev) =>
            prev.reference_code === DRAFT_STORY_CODE
              ? { ...prev, reference_code: makeStoryCode(prev.reporting_period) }
              : prev
          );
        }
      }
    })();

    if (typeof navigator !== "undefined" && "geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!active) return;
          const coords = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
          setForm((prev) => (prev.gps ? prev : { ...prev, gps: coords }));
        },
        () => {
          // Silent on initial load; user can click "Refresh GPS" to inspect errors
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    }

    return () => {
      active = false;
    };
  }, []);

  const filteredStories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stories.filter((item) => {
      if (replicabilityFilter && item.replicability !== replicabilityFilter)
        return false;
      if (statusFilter && item.verification_status !== statusFilter) return false;
      if (!q) return true;
      return [
        item.reference_code,
        item.story_title,
        item.reporting_officer_id,
        item.state,
        item.lga,
        item.cluster,
        item.business_name,
        item.unexpected_positive_outcome,
        item.key_result_areas,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [stories, searchQuery, replicabilityFilter, statusFilter]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: SuccessStoryInput = {
      ...form,
      reference_code:
        form.reference_code.trim() || makeStoryCode(form.reporting_period),
    };

    try {
      setSaving(true);
      setError(null);

      let savedRecord: SuccessStoryRecord;
      if (editingId !== null) {
        savedRecord = await updateSuccessStory(editingId, payload);
        if (pendingFiles.length > 0) {
          const uploaded = await uploadSuccessStoryPhotos(
            savedRecord.id,
            pendingFiles,
            photoCaption
          );
          savedRecord = {
            ...savedRecord,
            photos: [...savedRecord.photos, ...uploaded],
          };
        }
        setStories((prev) =>
          prev.map((row) => (row.id === editingId ? savedRecord : row))
        );
        notify("Success story updated.");
        setEditingId(null);
      } else {
        savedRecord = await createSuccessStory(payload);
        if (pendingFiles.length > 0) {
          const uploaded = await uploadSuccessStoryPhotos(
            savedRecord.id,
            pendingFiles,
            photoCaption
          );
          savedRecord = { ...savedRecord, photos: uploaded };
        }
        setStories((prev) => [savedRecord, ...prev]);
        notify("Success story saved.");
      }

      setPendingFiles([]);
      setPhotoCaption("");
      const next = createEmptyStoryForm();
      next.reference_code = makeStoryCode(next.reporting_period);
      setForm(next);
      captureGps(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save success story."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (record: SuccessStoryRecord) => {
    const { id: _id, created_at: _created, photos: _photos, ...rest } = record;
    setEditingId(record.id);
    setForm(rest);
    setPendingFiles([]);
    setPhotoCaption("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id: number) => {
    if (!canDelete) return;
    try {
      setError(null);
      await deleteSuccessStory(id);
      setStories((prev) => prev.filter((r) => r.id !== id));
      if (editingId === id) {
        setEditingId(null);
        const next = createEmptyStoryForm();
        next.reference_code = makeStoryCode(next.reporting_period);
        setForm(next);
      }
      notify("Success story deleted.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete success story."
      );
    }
  };

  const handleRemovePhoto = async (storyId: number, photoId: number) => {
    try {
      setError(null);
      await deleteSuccessStoryPhoto(storyId, photoId);
      setStories((prev) =>
        prev.map((s) =>
          s.id === storyId
            ? { ...s, photos: s.photos.filter((p) => p.id !== photoId) }
            : s
        )
      );
      notify("Photo removed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove photo.");
    }
  };

  const editingStory =
    editingId !== null ? stories.find((s) => s.id === editingId) : null;
  const activeMapsUrl = buildMapsUrl(form.gps);

  return (
    <div className="mx-auto w-full max-w-7xl min-w-0 space-y-5 px-3 py-4 sm:space-y-6 sm:px-6 sm:py-6">
      <ModuleNav />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Success Stories (Unexpected Positive Outcomes)
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Document unplanned breakthroughs that add credit to the project, with
            auto-captured map pins and photo evidence.
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportSuccessStoriesPdf(filteredStories)}
          className="rounded-lg bg-[#0f3359] px-3 py-2 text-xs font-medium text-white hover:bg-[#0c2947] sm:text-sm"
        >
          Export Stories PDF
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {error}
        </div>
      )}

      {toast && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {toast}
        </div>
      )}

      {loading && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
          Loading persisted success stories...
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {editingId !== null ? "Update Success Story" : "Capture Success Story"}
          </h2>
          {editingId !== null && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setPendingFiles([]);
                setPhotoCaption("");
                const next = createEmptyStoryForm();
                next.reference_code = makeStoryCode(next.reporting_period);
                setForm(next);
              }}
              className="text-xs font-medium text-slate-600 hover:underline"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Reference Code
            </label>
            <input
              value={form.reference_code}
              onChange={(e) =>
                setForm({ ...form, reference_code: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Reporting Officer ID
            </label>
            <input
              required
              placeholder="e.g. OFF-ABJ-014"
              value={form.reporting_officer_id}
              onChange={(e) =>
                setForm({ ...form, reporting_officer_id: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              State
            </label>
            <input
              required
              placeholder="e.g. FCT Abuja"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              LGA
            </label>
            <input
              required
              placeholder="e.g. Bwari"
              value={form.lga}
              onChange={(e) => setForm({ ...form, lga: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Cluster
            </label>
            <input
              required
              placeholder="e.g. North-Central Cluster"
              value={form.cluster}
              onChange={(e) => setForm({ ...form, cluster: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Location
            </label>
            <input
              required
              placeholder="Community / market / hub"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              GPS Coordinates (Auto-Captured & Clickable Map)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                placeholder="e.g. 9.076500, 7.398600"
                value={form.gps}
                onChange={(e) => setForm({ ...form, gps: e.target.value })}
                className="min-w-[190px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
              <button
                type="button"
                disabled={gpsLoading}
                onClick={() => captureGps(false)}
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                {gpsLoading ? "Locating..." : "Refresh GPS"}
              </button>
              {activeMapsUrl && (
                <a
                  href={activeMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  Open Map
                </a>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Business / Beneficiary Name
            </label>
            <input
              placeholder="Optional enterprise or co-op"
              value={form.business_name}
              onChange={(e) =>
                setForm({ ...form, business_name: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Reporting Period
            </label>
            <input
              required
              placeholder="e.g. Qt4-2026"
              value={form.reporting_period}
              onChange={(e) =>
                setForm({ ...form, reporting_period: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Key Result Areas (Sectors)
            </label>
            <input
              required
              placeholder="e.g. SMEs, Agribusiness, Trade"
              value={form.key_result_areas}
              onChange={(e) =>
                setForm({ ...form, key_result_areas: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Beneficiaries / Reach
            </label>
            <input
              required
              placeholder="e.g. 42 women-led SMEs"
              value={form.beneficiaries_reach}
              onChange={(e) =>
                setForm({ ...form, beneficiaries_reach: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Story Headline / Title
            </label>
            <input
              required
              placeholder="Short summary of the breakthrough..."
              value={form.story_title}
              onChange={(e) =>
                setForm({ ...form, story_title: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Replicability Potential
            </label>
            <select
              value={form.replicability}
              onChange={(e) =>
                setForm({
                  ...form,
                  replicability: e.target.value as ReplicabilityLevel,
                })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Verification Status
            </label>
            <select
              value={form.verification_status}
              onChange={(e) =>
                setForm({
                  ...form,
                  verification_status: e.target.value as VerificationStatus,
                })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="draft">Draft</option>
              <option value="verified">Verified</option>
              <option value="published">Published</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Original Expected Outcome
            </label>
            <textarea
              required
              rows={2}
              placeholder="What the project originally planned to achieve..."
              value={form.original_expected_outcome}
              onChange={(e) =>
                setForm({ ...form, original_expected_outcome: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Unexpected Positive Outcome (Value-Add)
            </label>
            <textarea
              required
              rows={2}
              placeholder="The unplanned spin-off benefit or breakthrough..."
              value={form.unexpected_positive_outcome}
              onChange={(e) =>
                setForm({
                  ...form,
                  unexpected_positive_outcome: e.target.value,
                })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Catalyst (How It Happened)
            </label>
            <textarea
              required
              rows={2}
              placeholder="What triggered or enabled this extra success..."
              value={form.catalyst}
              onChange={(e) => setForm({ ...form, catalyst: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Value Added / Credit to Project
            </label>
            <textarea
              required
              rows={2}
              placeholder="Why this strengthens credibility with leadership/donors..."
              value={form.value_added}
              onChange={(e) => setForm({ ...form, value_added: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 space-y-2">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Field Photo Evidence (Multiple JPG/PNG/WEBP)
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                onChange={(e) =>
                  setPendingFiles(Array.from(e.target.files ?? []))
                }
                className="w-full text-xs text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Photo Caption (Optional)
              </label>
              <input
                placeholder="e.g. Beneficiaries inspecting solar dryer unit"
                value={photoCaption}
                onChange={(e) => setPhotoCaption(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
          {pendingFiles.length > 0 && (
            <div className="text-xs text-slate-600">
              Selected for upload: {pendingFiles.map((f) => f.name).join(", ")}
            </div>
          )}
          {editingStory && editingStory.photos.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {editingStory.photos.map((photo) => (
                <div key={photo.id} className="relative">
                  <img
                    src={resolveUploadUrl(photo.file_path)}
                    alt={photo.caption || "Evidence"}
                    className="h-16 w-24 rounded border border-slate-300 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemovePhoto(editingStory.id, photo.id)}
                    className="mt-1 block text-[11px] font-medium text-red-700 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#0f3359] px-4 py-2 text-sm font-medium text-white hover:bg-[#0c2947] disabled:opacity-50"
          >
            {saving
              ? "Saving..."
              : editingId !== null
                ? "Update Success Story"
                : "Save Success Story"}
          </button>
        </div>
      </form>

      <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <input
          placeholder="Search code, title, officer, state, LGA, outcome..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          value={replicabilityFilter}
          onChange={(e) => setReplicabilityFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Replicability</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="verified">Verified</option>
          <option value="published">Published</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-[1120px] w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Ref / Period</th>
              <th className="px-4 py-3">Story & Location (Map)</th>
              <th className="px-4 py-3">Unexpected Positive Outcome</th>
              <th className="px-4 py-3">Reach & Replicability</th>
              <th className="px-4 py-3">Photo Evidence</th>
              <th className="px-4 py-3 text-right">Status & Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredStories.map((story) => {
              const mapsUrl = buildMapsUrl(story.gps);
              return (
                <tr key={story.id} className="align-top hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                    {story.reference_code}
                    <div className="font-sans text-slate-500">
                      {story.reporting_period}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-semibold text-slate-900">
                      {story.story_title}
                    </div>
                    <div className="text-slate-600">
                      {story.reporting_officer_id} · {story.state} / {story.lga}
                    </div>
                    <div className="text-slate-500">
                      {story.cluster} · {story.location}
                      {story.business_name ? ` · ${story.business_name}` : ""}
                    </div>
                    {story.gps && mapsUrl && (
                      <div className="mt-1">
                        <a
                          href={mapsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-[11px] font-semibold text-emerald-700 underline hover:text-emerald-900"
                        >
                          📍 {story.gps} (View Map)
                        </a>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="text-slate-900">
                      {story.unexpected_positive_outcome}
                    </div>
                    <div className="mt-1 text-slate-500">
                      Expected: {story.original_expected_outcome}
                    </div>
                    <div className="mt-1 text-slate-500">
                      Credit: {story.value_added}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs space-y-1">
                    <div className="font-medium text-slate-900">
                      {story.beneficiaries_reach}
                    </div>
                    <ReplicabilityBadge level={story.replicability} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {story.photos.map((photo) => {
                        const url = resolveUploadUrl(photo.file_path);
                        return (
                          <button
                            key={photo.id}
                            type="button"
                            onClick={() => setLightboxUrl(url)}
                            className="overflow-hidden rounded border border-slate-200"
                            title={photo.caption || "View photo"}
                          >
                            <img
                              src={url}
                              alt={photo.caption || "Evidence"}
                              className="h-12 w-16 object-cover"
                            />
                          </button>
                        );
                      })}
                      {story.photos.length === 0 && (
                        <span className="text-xs text-slate-400">No photos</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap text-xs space-y-1">
                    <div className="font-semibold uppercase text-slate-700">
                      {story.verification_status}
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={() => handleEdit(story)}
                        className="mr-2 font-medium text-blue-700 hover:underline"
                      >
                        Edit
                      </button>
                      {canDelete && (
<button
                        type="button"
                        onClick={() => handleDelete(story.id)}
                        className="font-medium text-red-700 hover:underline"
                      >
                        Delete
                      </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {filteredStories.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-8 text-center text-slate-400"
                >
                  {stories.length === 0
                    ? "No success stories logged yet. Use the form above to record an unexpected positive outcome."
                    : "No success stories match the current search or filter criteria."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl rounded-xl bg-white p-3 shadow-xl"
          >
            <img
              src={lightboxUrl}
              alt="Evidence preview"
              className="max-h-[75vh] w-auto rounded-lg object-contain"
            />
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setLightboxUrl(null)}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}