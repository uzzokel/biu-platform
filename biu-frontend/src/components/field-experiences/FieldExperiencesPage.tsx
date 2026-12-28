"use client";

import { useRbac } from "@/hooks/useRbac";
import React, { useEffect, useMemo, useState } from "react";
import { ModuleNav } from "@/components/shared/ModuleNav";
import { exportFieldExperienceCardPdf } from "@/utils/fieldExperiencePdfExport";
import {
  createFieldExperience,
  deleteFieldExperience,
  deleteFieldExperienceMedia,
  listFieldExperiences,
  resolveMediaUrl,
  updateFieldExperience,
  uploadFieldExperienceMedia,
} from "@/lib/fieldExperiencesApi";
import type {
  AdoptionLevel,
  FieldExperience,
  FieldExperienceMedia,
  FieldExperiencePayload,
  VerificationStatus,
} from "@/types/fieldExperience";

const ADOPTION_LABELS: Record<AdoptionLevel, { label: string; badge: string }> = {
  full: { label: "Full Adoption", badge: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  partial: { label: "Partial Adoption", badge: "bg-t10-soft text-t10-hover border-t10/30" },
  early: { label: "Early Uptake", badge: "bg-s30-soft text-s30 border-s30-border" },
  resistance: { label: "Resistance", badge: "bg-rose-100 text-rose-800 border-rose-200" },
};

const STATUS_LABELS: Record<VerificationStatus, string> = {
  draft: "Draft",
  verified: "Verified",
  published: "Published",
};

const EMPTY_FORM: FieldExperiencePayload = {
  reference_code: "",
  reporting_officer_id: "",
  state: "",
  lga: "",
  cluster: "",
  location: "",
  gps: "",
  business_name: "",
  reporting_period: "Qt4-2026",
  visit_date: new Date().toISOString().slice(0, 10),
  activity_or_module: "",
  technology_or_strategy_adopted: "",
  adoption_level: "partial",
  beneficiaries_affected_count: 0,
  reach_breakdown: "",
  observation_summary: "",
  business_impact: "",
  operational_challenges: "",
  follow_up_action: "",
  verification_status: "draft",
};

export default function FieldExperiencesPage() {
  const { canDelete } = useRbac();
  const [items, setItems] = useState<FieldExperience[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [adoptionFilter, setAdoptionFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [stateFilter, setStateFilter] = useState("");

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FieldExperiencePayload>(EMPTY_FORM);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [mediaCaption, setMediaCaption] = useState("");
  const [saving, setSaving] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);

  // Detail & Media Lightbox modal state
  const [activeRecord, setActiveRecord] = useState<FieldExperience | null>(null);
  const [detailFiles, setDetailFiles] = useState<File[]>([]);
  const [detailCaption, setDetailCaption] = useState("");
  const [uploadingDetail, setUploadingDetail] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  async function loadRecords() {
    setLoading(true);
    setError(null);
    try {
      const data = await listFieldExperiences({
        search: debouncedSearch,
        adoption_level: adoptionFilter || undefined,
        verification_status: statusFilter || undefined,
        state: stateFilter || undefined,
      });
      setItems(data);
      setActiveRecord((prev) =>
        prev ? data.find((row) => row.id === prev.id) ?? null : null
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load field experiences.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function run() {
      setLoading(true);
      setError(null);
      try {
        const data = await listFieldExperiences({
          search: debouncedSearch,
          adoption_level: adoptionFilter || undefined,
          verification_status: statusFilter || undefined,
          state: stateFilter || undefined,
        });
        if (cancelled) return;
        setItems(data);
        setActiveRecord((prev) =>
          prev ? data.find((row) => row.id === prev.id) ?? null : null
        );
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Failed to load field experiences."
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, adoptionFilter, statusFilter, stateFilter]);

  const metrics = useMemo(() => {
    const totalVisits = items.length;
    const totalReach = items.reduce(
      (sum, row) => sum + (row.beneficiaries_affected_count || 0),
      0
    );
    const fullOrPartial = items.filter(
      (row) => row.adoption_level === "full" || row.adoption_level === "partial"
    ).length;
    const totalMedia = items.reduce((sum, row) => sum + (row.media?.length || 0), 0);
    return { totalVisits, totalReach, fullOrPartial, totalMedia };
  }, [items]);

  function openCreateModal() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setPendingFiles([]);
    setMediaCaption("");
    setModalOpen(true);
  }

  function openEditModal(record: FieldExperience) {
    setEditingId(record.id);
    setForm({
      reference_code: record.reference_code,
      reporting_officer_id: record.reporting_officer_id,
      state: record.state,
      lga: record.lga,
      cluster: record.cluster,
      location: record.location,
      gps: record.gps,
      business_name: record.business_name,
      reporting_period: record.reporting_period,
      visit_date: record.visit_date,
      activity_or_module: record.activity_or_module,
      technology_or_strategy_adopted: record.technology_or_strategy_adopted,
      adoption_level: record.adoption_level,
      beneficiaries_affected_count: record.beneficiaries_affected_count,
      reach_breakdown: record.reach_breakdown,
      observation_summary: record.observation_summary,
      business_impact: record.business_impact,
      operational_challenges: record.operational_challenges,
      follow_up_action: record.follow_up_action,
      verification_status: record.verification_status,
    });
    setPendingFiles([]);
    setMediaCaption("");
    setModalOpen(true);
  }

  function handleCaptureGps() {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported in this browser.");
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
        setForm((prev) => ({ ...prev, gps: coords }));
        setGpsLoading(false);
      },
      (err) => {
        setError(`GPS capture failed: ${err.message}`);
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const saved = editingId
        ? await updateFieldExperience(editingId, form)
        : await createFieldExperience(form);

      if (pendingFiles.length > 0) {
        await uploadFieldExperienceMedia(saved.id, pendingFiles, mediaCaption);
      }

      setModalOpen(false);
      setNotice(
        editingId
          ? `Updated ${saved.reference_code}.`
          : `Created ${saved.reference_code}.`
      );
      await loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save field experience.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteRecord(record: FieldExperience) {
    if (!canDelete) return;
    if (!window.confirm(`Delete ${record.reference_code} and all attached media?`)) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      await deleteFieldExperience(record.id);
      setNotice(`Deleted ${record.reference_code}.`);
      await loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete record.");
    }
  }

  async function handleDetailUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!activeRecord || detailFiles.length === 0) return;
    setUploadingDetail(true);
    setError(null);
    try {
      await uploadFieldExperienceMedia(activeRecord.id, detailFiles, detailCaption);
      setDetailFiles([]);
      setDetailCaption("");
      setNotice("Media uploaded.");
      await loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Media upload failed.");
    } finally {
      setUploadingDetail(false);
    }
  }

  async function handleDeleteMedia(experienceId: number, mediaId: number) {
    if (!canDelete) return;
    if (!window.confirm("Remove this media attachment?")) return;
    setError(null);
    try {
      await deleteFieldExperienceMedia(experienceId, mediaId);
      setNotice("Media removed.");
      await loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove media.");
    }
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-p60-bg text-p60-ink">
      <main className="mx-auto w-full max-w-7xl min-w-0 space-y-5 px-3 py-4 sm:space-y-6 sm:px-6 sm:py-6">
        <div className="overflow-x-auto pb-1">
          <ModuleNav />
        </div>

        {/* Header Banner */}
        <header className="flex flex-col gap-4 rounded-2xl border border-s30-border bg-p60-surface p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="min-w-0">
            <span className="mb-2 inline-block rounded-full bg-s30-soft px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-s30">
              Field Operations & Adoption
            </span>
            <h1 className="text-xl font-bold tracking-tight text-s30 sm:text-2xl">
              Field Experience
            </h1>
            <p className="mt-1 text-xs text-p60-muted sm:text-sm">
              In-scope site observations, technology & strategy adoption, beneficiary reach, and photo/video evidence.
            </p>
          </div>
         <button
                type="button"
                onClick={() => {
                    console.log("clicked + Log Field Experience");
                    openCreateModal();
                }}
                className="relative z-10 w-full shrink-0 rounded-lg bg-t10 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-t10-hover sm:w-auto"
                >
                + Log Field Experience
                </button>
        </header>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {notice}
          </div>
        )}

        {/* KPI Cards */}
        <section className="grid grid-cols-1 gap-3 xs:grid-cols-2 sm:grid-cols-4 sm:gap-4">
          <MetricCard label="Site Visits" value={metrics.totalVisits} />
          <MetricCard
            label="Beneficiaries Reached"
            value={metrics.totalReach.toLocaleString()}
          />
          <MetricCard label="Full / Partial Uptake" value={metrics.fullOrPartial} />
          <MetricCard label="Photo / Video Files" value={metrics.totalMedia} />
        </section>

        {/* Filters */}
        <section className="grid grid-cols-1 gap-3 rounded-xl border border-s30-border bg-p60-surface p-3.5 shadow-xs sm:grid-cols-2 lg:grid-cols-4 sm:p-4">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ref, tech, business, officer..."
            className="min-w-0 rounded-lg border border-s30-border bg-p60-surface px-3 py-2 text-sm text-p60-ink placeholder:text-p60-muted focus:border-s30 focus:outline-none"
          />
          <input
            type="text"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            placeholder="Filter by state (e.g. Kano)"
            className="min-w-0 rounded-lg border border-s30-border bg-p60-surface px-3 py-2 text-sm text-p60-ink placeholder:text-p60-muted focus:border-s30 focus:outline-none"
          />
          <select
            value={adoptionFilter}
            onChange={(e) => setAdoptionFilter(e.target.value)}
            className="min-w-0 rounded-lg border border-s30-border bg-p60-surface px-3 py-2 text-sm text-p60-ink focus:border-s30 focus:outline-none"
          >
            <option value="">All Adoption Levels</option>
            <option value="full">Full Adoption</option>
            <option value="partial">Partial Adoption</option>
            <option value="early">Early Uptake</option>
            <option value="resistance">Resistance</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-w-0 rounded-lg border border-s30-border bg-p60-surface px-3 py-2 text-sm text-p60-ink focus:border-s30 focus:outline-none"
          >
            <option value="">All Verification Statuses</option>
            <option value="draft">Draft</option>
            <option value="verified">Verified</option>
            <option value="published">Published</option>
          </select>
        </section>

        {/* Data Table */}
        <section className="overflow-hidden rounded-xl border border-s30-border bg-p60-surface shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-s30-border text-left text-sm">
              <thead className="bg-s30-soft/60 text-xs font-semibold uppercase tracking-wide text-s30">
                <tr>
                  <th className="px-4 py-3">Ref / Date</th>
                  <th className="px-4 py-3">Location & Scope</th>
                  <th className="px-4 py-3">Adoption & Reach</th>
                  <th className="px-4 py-3">Impact Summary</th>
                  <th className="px-4 py-3">Media</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-s30-border/60">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-p60-muted">
                      Loading field experiences...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-p60-muted">
                      No field experiences match your current filters.
                    </td>
                  </tr>
                ) : (
                  items.map((row) => {
                    const badge = ADOPTION_LABELS[row.adoption_level];
                    const photos = row.media.filter((m) => m.media_type === "image").length;
                    const videos = row.media.filter((m) => m.media_type === "video").length;
                    return (
                      <tr key={row.id} className="align-top transition hover:bg-s30-soft/35">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-mono text-xs font-semibold text-s30">
                            {row.reference_code}
                          </div>
                          <div className="text-xs text-p60-muted">{row.visit_date}</div>
                          <div className="mt-1 inline-block rounded bg-s30-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase text-s30">
                            {STATUS_LABELS[row.verification_status]}
                          </div>
                        </td>
                        <td className="px-4 py-3 min-w-[200px]">
                          <div className="font-medium text-p60-ink">
                            {row.technology_or_strategy_adopted}
                          </div>
                          <div className="text-xs text-p60-muted">
                            {row.state} · {row.lga} · {row.location}
                          </div>
                          {row.business_name && (
                            <div className="text-xs text-p60-muted">
                              Cohort/Business: {row.business_name}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.badge}`}
                          >
                            {badge.label}
                          </span>
                          <div className="mt-1 text-xs font-semibold text-p60-ink">
                            {row.beneficiaries_affected_count.toLocaleString()} affected
                          </div>
                          {row.reach_breakdown && (
                            <div className="text-xs text-p60-muted">
                              {row.reach_breakdown}
                            </div>
                          )}
                        </td>
                        <td className="max-w-xs min-w-[180px] px-4 py-3">
                          <p className="line-clamp-2 text-xs text-p60-ink/90">
                            {row.business_impact}
                          </p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-p60-muted">
                          {photos} photo{photos === 1 ? "" : "s"}, {videos} video
                          {videos === 1 ? "" : "s"}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap text-xs">
                          <button
                            type="button"
                            onClick={() => setActiveRecord(row)}
                            className="mr-2 rounded px-1.5 py-0.5 font-medium text-s30 hover:bg-s30-soft"
                          >
                            View / Media
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(row)}
                            className="mr-2 rounded px-1.5 py-0.5 font-medium text-p60-ink hover:bg-s30-soft"
                          >
                            Edit
                          </button>
                          {canDelete && (
<button
                            type="button"
                            onClick={() => handleDeleteRecord(row)}
                            className="rounded px-1.5 py-0.5 font-medium text-rose-700 hover:bg-rose-50"
                          >
                            Delete
                          </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-s30/40 backdrop-blur-[1px] sm:items-center sm:p-4">
          <form
            onSubmit={handleSave}
            className="max-h-[92vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-t-2xl border border-s30-border bg-p60-surface p-4 shadow-xl sm:rounded-2xl sm:p-6"
          >
            <div className="flex items-center justify-between border-b border-s30-border pb-3">
              <h2 className="text-lg font-bold text-s30">
                {editingId ? "Edit Field Experience" : "Log Field Experience"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg px-2 py-1 text-sm text-p60-muted hover:bg-s30-soft hover:text-s30"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="Reference Code *" value={form.reference_code} onChange={(v) => setForm({ ...form, reference_code: v })} placeholder="FE-QT42026-KAN01" required />
              <Field label="Officer ID *" value={form.reporting_officer_id} onChange={(v) => setForm({ ...form, reporting_officer_id: v })} placeholder="OFF-KAN-009" required />
              <Field label="Reporting Period *" value={form.reporting_period} onChange={(v) => setForm({ ...form, reporting_period: v })} required />
              <Field label="Visit Date *" type="date" value={form.visit_date} onChange={(v) => setForm({ ...form, visit_date: v })} required />
              <Field label="State *" value={form.state} onChange={(v) => setForm({ ...form, state: v })} required />
              <Field label="LGA *" value={form.lga} onChange={(v) => setForm({ ...form, lga: v })} required />
              <Field label="Cluster *" value={form.cluster} onChange={(v) => setForm({ ...form, cluster: v })} required />
              <Field label="Location / Site *" value={form.location} onChange={(v) => setForm({ ...form, location: v })} required />
              <Field label="Business / Cohort" value={form.business_name} onChange={(v) => setForm({ ...form, business_name: v })} />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-p60-ink">
                  GPS Coordinates
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={form.gps}
                    onChange={(e) => setForm({ ...form, gps: e.target.value })}
                    placeholder="9.076479, 7.398574"
                    className="w-full rounded-lg border border-s30-border bg-p60-surface px-3 py-2 text-sm text-p60-ink focus:border-s30 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCaptureGps}
                    disabled={gpsLoading}
                    className="shrink-0 rounded-lg border border-s30-border bg-s30-soft px-3 py-2 text-xs font-semibold text-s30 transition hover:bg-s30 hover:text-white"
                  >
                    {gpsLoading ? "Locating..." : "Capture GPS"}
                  </button>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-p60-ink">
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
                  className="w-full rounded-lg border border-s30-border bg-p60-surface px-3 py-2 text-sm text-p60-ink focus:border-s30 focus:outline-none"
                >
                  <option value="draft">Draft</option>
                  <option value="verified">Verified</option>
                  <option value="published">Published</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="Activity / Module *" value={form.activity_or_module} onChange={(v) => setForm({ ...form, activity_or_module: v })} required />
              <Field label="Technology / Strategy Adopted *" value={form.technology_or_strategy_adopted} onChange={(v) => setForm({ ...form, technology_or_strategy_adopted: v })} required />
              <div>
                <label className="mb-1 block text-xs font-medium text-p60-ink">
                  Adoption Level
                </label>
                <select
                  value={form.adoption_level}
                  onChange={(e) =>
                    setForm({ ...form, adoption_level: e.target.value as AdoptionLevel })
                  }
                  className="w-full rounded-lg border border-s30-border bg-p60-surface px-3 py-2 text-sm text-p60-ink focus:border-s30 focus:outline-none"
                >
                  <option value="full">Full Adoption</option>
                  <option value="partial">Partial Adoption</option>
                  <option value="early">Early Uptake</option>
                  <option value="resistance">Resistance</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field
                label="Beneficiaries Affected (Count)"
                type="number"
                value={String(form.beneficiaries_affected_count)}
                onChange={(v) =>
                  setForm({
                    ...form,
                    beneficiaries_affected_count: Math.max(0, Number(v) || 0),
                  })
                }
              />
              <Field
                label="Reach Breakdown (e.g. 42 SMEs, 18 women-led)"
                value={form.reach_breakdown}
                onChange={(v) => setForm({ ...form, reach_breakdown: v })}
              />
            </div>

            <TextArea label="Observation Summary *" value={form.observation_summary} onChange={(v) => setForm({ ...form, observation_summary: v })} required />
            <TextArea label="Business Impact *" value={form.business_impact} onChange={(v) => setForm({ ...form, business_impact: v })} required />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextArea label="Operational Challenges" value={form.operational_challenges} onChange={(v) => setForm({ ...form, operational_challenges: v })} />
              <TextArea label="Follow-up Action" value={form.follow_up_action} onChange={(v) => setForm({ ...form, follow_up_action: v })} />
            </div>

            {/* Photos & Videos Uploader */}
            <div className="space-y-2 rounded-xl border border-dashed border-s30-border bg-s30-soft/45 p-4">
              <label className="block text-xs font-semibold text-s30">
                Attach Photos & Videos (Images up to 8 MB, Videos up to 100 MB)
              </label>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,.m4v"
                onChange={(e) => setPendingFiles(Array.from(e.target.files || []))}
                className="block w-full text-xs text-p60-muted"
              />
              <input
                type="text"
                value={mediaCaption}
                onChange={(e) => setMediaCaption(e.target.value)}
                placeholder="Optional caption for attached evidence"
                className="w-full rounded-lg border border-s30-border bg-p60-surface px-3 py-1.5 text-sm text-p60-ink focus:border-s30 focus:outline-none"
              />
              {pendingFiles.length > 0 && (
                <p className="text-xs text-p60-muted">
                  Selected: {pendingFiles.map((f) => f.name).join(", ")}
                </p>
              )}
            </div>

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-s30-border bg-p60-surface px-4 py-2 text-sm font-medium text-p60-ink hover:bg-s30-soft"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-t10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-t10-hover disabled:opacity-60"
              >
                {saving ? "Saving..." : editingId ? "Save Changes" : "Save Record"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Detail & Media Viewer Modal */}
      {activeRecord && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-s30/40 backdrop-blur-[1px] sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-4xl space-y-5 overflow-y-auto rounded-t-2xl border border-s30-border bg-p60-surface p-4 shadow-xl sm:rounded-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4 border-b border-s30-border pb-3">
              <div className="min-w-0">
                <div className="font-mono text-xs text-p60-muted">
                  {activeRecord.reference_code} · {activeRecord.visit_date}
                </div>
                <h2 className="text-lg font-bold text-s30 sm:text-xl">
                  {activeRecord.technology_or_strategy_adopted}
                </h2>
                <p className="text-sm text-p60-muted">
                  {activeRecord.state}, {activeRecord.lga} — {activeRecord.location}
                  {activeRecord.gps ? ` (${activeRecord.gps})` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
  <button
    type="button"
    onClick={() => exportFieldExperienceCardPdf(activeRecord)}
    className="rounded-lg border border-s30-border bg-s30-soft px-3 py-1.5 text-xs font-semibold text-s30 transition hover:bg-s30 hover:text-white"
  >
    Export PDF
  </button>
  <button
                type="button"
                onClick={() => setActiveRecord(null)}
                className="shrink-0 rounded-lg px-2 py-1 text-sm text-p60-muted hover:bg-s30-soft hover:text-s30"
              >
                Close
              </button>
</div>
            </div>

            <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <h3 className="text-xs font-semibold uppercase text-s30">
                  Observation Summary
                </h3>
                <p className="mt-1 text-p60-ink">{activeRecord.observation_summary}</p>
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase text-s30">
                  Business Impact
                </h3>
                <p className="mt-1 text-p60-ink">{activeRecord.business_impact}</p>
              </div>
              {activeRecord.operational_challenges && (
                <div>
                  <h3 className="text-xs font-semibold uppercase text-s30">
                    Operational Challenges
                  </h3>
                  <p className="mt-1 text-p60-ink">
                    {activeRecord.operational_challenges}
                  </p>
                </div>
              )}
              {activeRecord.follow_up_action && (
                <div>
                  <h3 className="text-xs font-semibold uppercase text-s30">
                    Follow-up Action
                  </h3>
                  <p className="mt-1 text-p60-ink">{activeRecord.follow_up_action}</p>
                </div>
              )}
            </div>

            {/* Media Gallery */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-s30">
                Evidence Media ({activeRecord.media.length})
              </h3>
              {activeRecord.media.length === 0 ? (
                <p className="text-xs text-p60-muted">No photos or videos attached yet.</p>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {activeRecord.media.map((media: FieldExperienceMedia) => {
                    const url = resolveMediaUrl(media.file_path);
                    return (
                      <div
                        key={media.id}
                        className="overflow-hidden rounded-xl border border-s30-border bg-p60-bg/50"
                      >
                        {media.media_type === "video" ? (
                          <video
                            src={url}
                            controls
                            preload="metadata"
                            className="h-52 w-full bg-black object-contain sm:h-56"
                          />
                        ) : (
                          <img
                            src={url}
                            alt={media.caption || activeRecord.reference_code}
                            className="h-52 w-full object-cover sm:h-56"
                          />
                        )}
                        <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                          <span className="truncate text-p60-ink">
                            {media.caption || `${media.media_type.toUpperCase()} attachment`}
                          </span>
                          {canDelete && (
<button
                            type="button"
                            onClick={() =>
                              handleDeleteMedia(activeRecord.id, media.id)
                            }
                            className="shrink-0 font-medium text-rose-700 hover:underline"
                          >
                            Remove
                          </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Add more media */}
              <form
                onSubmit={handleDetailUpload}
                className="flex flex-col gap-2 rounded-xl border border-s30-border bg-s30-soft/45 p-3 sm:flex-row sm:items-center"
              >
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,.m4v"
                  onChange={(e) => setDetailFiles(Array.from(e.target.files || []))}
                  className="text-xs text-p60-muted"
                />
                <input
                  type="text"
                  value={detailCaption}
                  onChange={(e) => setDetailCaption(e.target.value)}
                  placeholder="Caption"
                  className="min-w-0 flex-1 rounded-lg border border-s30-border bg-p60-surface px-3 py-1.5 text-sm text-p60-ink focus:border-s30 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={uploadingDetail || detailFiles.length === 0}
                  className="rounded-lg bg-s30 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-s30-hover disabled:opacity-50"
                >
                  {uploadingDetail ? "Uploading..." : "Upload Media"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MetricCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-s30-border bg-p60-surface p-4 shadow-xs">
      <div className="text-xs font-medium text-p60-muted">{label}</div>
      <div className="mt-1 text-xl font-bold text-s30 sm:text-2xl">{value}</div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  required = false,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <div className="min-w-0">
      <label className="mb-1 block text-xs font-medium text-p60-ink">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        className="w-full rounded-lg border border-s30-border bg-p60-surface px-3 py-2 text-sm text-p60-ink focus:border-s30 focus:outline-none"
      />
    </div>
  );
}

function TextArea({
  label,
  value,
  onChange,
  required = false,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  required?: boolean;
}) {
  return (
    <div className="min-w-0">
      <label className="mb-1 block text-xs font-medium text-p60-ink">{label}</label>
      <textarea
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className="w-full rounded-lg border border-s30-border bg-p60-surface px-3 py-2 text-sm text-p60-ink focus:border-s30 focus:outline-none"
      />
    </div>
  );
}