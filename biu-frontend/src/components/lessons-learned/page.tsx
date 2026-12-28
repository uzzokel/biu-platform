"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import {
  createLesson,
  createPolicyReport,
  deleteLesson,
  fetchLessons,
  fetchPolicyReports,
  updateLesson,
} from "@/services/lessonsLearnedApi";
import type {
  LessonCaptureInput,
  LessonCaptureRecord,
  PolicyReportInput,
  PolicyReportRecord,
  PolicyReportStatus,
  SeverityLevel,
} from "@/types/lessonsLearned";
import {
  exportLessonsRegisterPdf,
  exportPolicyReportsPdf,
} from "@/utils/lessonsPdfExport";
import { useAuth } from "@/components/auth/AuthProvider";
import { getCapabilities, normalizeRole } from "@/lib/rbac";

type ActiveModuleTab = "capture" | "policy";

const MODULE_LINKS = [
  { href: "/", label: "Overview" },
  { href: "/awpb", label: "AWPB" },
  { href: "/parastatals", label: "Parastatals" },
  { href: "/beneficiaries", label: "Beneficiaries" },
  { href: "/field-odk", label: "Field ODK" },
  { href: "/lessons-learned", label: "Lessons Learned" },
] as const;

const DRAFT_LESSON_CODE = "LL-QT12026-NEW";
const DRAFT_POLICY_CODE = "POL-QT12026-NEW";

function makeCode(prefix: string, period = "Qt1-2026"): string {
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
  return `${prefix}-${clean}-${suffix}`;
}

function createEmptyLessonForm(): LessonCaptureInput {
  return {
    reference_code: DRAFT_LESSON_CODE,
    observed_issues: "",
    root_causes: "",
    takeaways: "",
    observation_method: "",
    reporting_officer_id: "",
    state: "",
    lga: "",
    cluster: "",
    location: "",
    gps: "",
    business_name: "",
    reporting_period: "Qt1-2026",
    key_result_areas: "",
    what_worked: "",
    what_did_not_work: "",
    assumed_consequences: "",
    severity: "medium",
    recommended_action: "",
    responsible_party: "",
    action_period: "Qt2-2026",
    expected_outcome: "",
  };
}

function buildSuggestedSteps(lesson: LessonCaptureRecord): string {
  const urgency =
    lesson.severity === "high"
      ? "1. Convene an immediate technical review within 5 working days and freeze affected disbursements/rollouts."
      : lesson.severity === "medium"
        ? "1. Schedule a cross-unit verification review within 2 weeks with the reporting officer."
        : "1. Log into the quarterly M&E learning clinic for routine SOP refinement.";

  return [
    urgency,
    `2. Address root cause (${lesson.root_causes || "pending diagnostic"}) across ${lesson.cluster || "the cluster"} in ${lesson.state || "target state"}.`,
    `3. Execute recommended action: ${lesson.recommended_action || "define corrective protocol"}.`,
    `4. Assign accountability to ${lesson.responsible_party || "Program Lead"} with milestones tracked through ${lesson.action_period || "next quarter"}.`,
    `5. Verify attainment of expected outcome: ${lesson.expected_outcome || "measurable field compliance"}.`,
  ].join("\n");
}

function createPolicyDraftFromLesson(lesson: LessonCaptureRecord): PolicyReportInput {
  return {
    report_code: makeCode("POL", lesson.reporting_period),
    lesson_id: lesson.id,
    lesson_reference_code: lesson.reference_code,
    policy_title: `Policy Brief: ${lesson.key_result_areas || lesson.cluster || "Field Operations"} (${lesson.state || "HQ"})`,
    executive_summary: `Field insights from ${lesson.reference_code} (${lesson.reporting_period}) highlight: ${lesson.observed_issues}`,
    evidence_and_severity: `Severity: ${lesson.severity.toUpperCase()}. Unintended outcome: ${lesson.what_did_not_work}. Assumed consequences: ${lesson.assumed_consequences}`,
    suggested_resolution_steps: buildSuggestedSteps(lesson),
    policy_implications: `Requires standardizing ${lesson.observation_method || "field verification"} and updating guidelines for ${lesson.responsible_party || "implementing partners"}.`,
    resource_and_timeline: `Target window: ${lesson.action_period || "Next Quarter"}; Lead: ${lesson.responsible_party || "Policy & M&E Unit"}.`,
    sponsoring_authority: "BIU Directorate / Policy Committee",
    status: "draft",
  };
}

function SeverityBadge({ severity }: { severity: SeverityLevel }) {
  const styles: Record<SeverityLevel, string> = {
    high: "border-red-200 bg-red-100 text-red-800",
    medium: "border-amber-200 bg-amber-100 text-amber-800",
    low: "border-slate-200 bg-slate-100 text-slate-700",
  };
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase ${styles[severity]}`}
    >
      {severity}
    </span>
  );
}

export default function LessonsLearnedPage() {
  const { user: __rbacUser } = useAuth();
  const __rbacCaps = getCapabilities(normalizeRole(__rbacUser?.role));
  const canDelete = __rbacCaps.mutations === "all";
  const [activeTab, setActiveTab] = useState<ActiveModuleTab>("capture");
  const [lessons, setLessons] = useState<LessonCaptureRecord[]>([]);
  const [policyReports, setPolicyReports] = useState<PolicyReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [lessonForm, setLessonForm] = useState<LessonCaptureInput>(() =>
    createEmptyLessonForm()
  );
  const [editingLessonId, setEditingLessonId] = useState<number | null>(null);

  const [selectedLessonId, setSelectedLessonId] = useState<number | "">("");
  const [policyForm, setPolicyForm] = useState<PolicyReportInput>({
    report_code: DRAFT_POLICY_CODE,
    lesson_id: 0,
    lesson_reference_code: "",
    policy_title: "",
    executive_summary: "",
    evidence_and_severity: "",
    suggested_resolution_steps: "",
    policy_implications: "",
    resource_and_timeline: "",
    sponsoring_authority: "BIU Directorate / Policy Committee",
    status: "draft",
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [severityFilter, setSeverityFilter] = useState<string>("");
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const [lessonRows, reportRows] = await Promise.all([
          fetchLessons(),
          fetchPolicyReports(),
        ]);
        if (!active) return;
        setLessons(lessonRows);
        setPolicyReports(reportRows);
        if (lessonRows.length > 0) {
          setSelectedLessonId((prev) => (prev === "" ? lessonRows[0].id : prev));
        }
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load lessons learned from backend."
        );
      } finally {
        if (active) {
          setLoading(false);
          setLessonForm((prev) =>
            prev.reference_code === DRAFT_LESSON_CODE
              ? { ...prev, reference_code: makeCode("LL", prev.reporting_period) }
              : prev
          );
          setPolicyForm((prev) =>
            prev.report_code === DRAFT_POLICY_CODE
              ? { ...prev, report_code: makeCode("POL", "Qt1-2026") }
              : prev
          );
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const filteredLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return lessons.filter((item) => {
      if (severityFilter && item.severity !== severityFilter) return false;
      if (!q) return true;
      return [
        item.reference_code,
        item.reporting_officer_id,
        item.state,
        item.lga,
        item.cluster,
        item.business_name,
        item.observed_issues,
        item.key_result_areas,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [lessons, searchQuery, severityFilter]);

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    const code =
      lessonForm.reference_code.trim() ||
      makeCode("LL", lessonForm.reporting_period);
    const payload: LessonCaptureInput = {
      ...lessonForm,
      reference_code: code,
    };

    try {
      setSaving(true);
      setError(null);

      if (editingLessonId !== null) {
        const updated = await updateLesson(editingLessonId, payload);
        setLessons((prev) =>
          prev.map((row) => (row.id === editingLessonId ? updated : row))
        );
        setPolicyReports((prev) =>
          prev.map((report) =>
            report.lesson_id === updated.id
              ? { ...report, lesson_reference_code: updated.reference_code }
              : report
          )
        );
        notify("Lesson learned updated in database.");
        setEditingLessonId(null);
      } else {
        const created = await createLesson(payload);
        setLessons((prev) => [created, ...prev]);
        if (selectedLessonId === "") {
          setSelectedLessonId(created.id);
        }
        notify("Lesson learned saved to database.");
      }

      const nextForm = createEmptyLessonForm();
      nextForm.reference_code = makeCode("LL", nextForm.reporting_period);
      setLessonForm(nextForm);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save lesson learned."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEditLesson = (record: LessonCaptureRecord) => {
    const { id: _id, created_at: _created, ...rest } = record;
    setEditingLessonId(record.id);
    setLessonForm(rest);
    setActiveTab("capture");
  };

  const handleDeleteLesson = async (id: number) => {
    if (!canDelete) return;
    try {
      setError(null);
      await deleteLesson(id);
      setLessons((prev) => prev.filter((r) => r.id !== id));
      setPolicyReports((prev) => prev.filter((r) => r.lesson_id !== id));
      if (selectedLessonId === id) {
        setSelectedLessonId("");
      }
      if (editingLessonId === id) {
        setEditingLessonId(null);
        const nextForm = createEmptyLessonForm();
        nextForm.reference_code = makeCode("LL", nextForm.reporting_period);
        setLessonForm(nextForm);
      }
      notify("Lesson removed from database.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete lesson learned."
      );
    }
  };

  const handleStartPolicyFromLesson = (lesson: LessonCaptureRecord) => {
    setSelectedLessonId(lesson.id);
    setPolicyForm(createPolicyDraftFromLesson(lesson));
    setActiveTab("policy");
    notify(`Policy brief drafted from ${lesson.reference_code}.`);
  };

  const handleSelectLessonForPolicy = (idValue: string) => {
    const numericId = Number(idValue);
    if (!numericId) {
      setSelectedLessonId("");
      return;
    }
    setSelectedLessonId(numericId);
    const found = lessons.find((l) => l.id === numericId);
    if (found) {
      setPolicyForm(createPolicyDraftFromLesson(found));
    }
  };

  const handleSavePolicyReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLessonId) return;
    const lesson = lessons.find((l) => l.id === selectedLessonId);
    if (!lesson) return;

    const payload: PolicyReportInput = {
      ...policyForm,
      report_code:
        policyForm.report_code.trim() ||
        makeCode("POL", lesson.reporting_period),
      lesson_id: lesson.id,
      lesson_reference_code: lesson.reference_code,
    };

    try {
      setSaving(true);
      setError(null);
      const created = await createPolicyReport(payload);
      setPolicyReports((prev) => [created, ...prev]);
      notify("Policy report persisted for management review.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to log policy report."
      );
    } finally {
      setSaving(false);
    }
  };

  const textAreaFields: Array<{
    key: keyof LessonCaptureInput;
    label: string;
    placeholder: string;
    required?: boolean;
  }> = [
    {
      key: "observed_issues",
      label: "i. Observed Issues in the Field (Captured Insights)",
      placeholder: "Capture field issues and insights...",
      required: true,
    },
    {
      key: "root_causes",
      label: "ii. Root Causes",
      placeholder: "Underlying causes...",
      required: true,
    },
    {
      key: "takeaways",
      label: "iii. Takeaways",
      placeholder: "Core operational takeaways...",
      required: true,
    },
    {
      key: "observation_method",
      label: "iv. Method of Observation & Stakeholder Engagement",
      placeholder: "KII, FGD, site inspection, partner roundtable...",
      required: true,
    },
    {
      key: "key_result_areas",
      label: "xiii. Key Result Areas (Sectors)",
      placeholder: "SMEs, Agribusiness, Trade, Governance...",
      required: true,
    },
    {
      key: "what_worked",
      label: "xiv. What Worked (What Was Intended)",
      placeholder: "Intended outcomes achieved...",
      required: true,
    },
    {
      key: "what_did_not_work",
      label: "xv. What Did Not Work (What Was Not Intended)",
      placeholder: "Unintended outcomes or gaps...",
      required: true,
    },
    {
      key: "assumed_consequences",
      label: "xvi. Assumed Consequences of Unintended Outcome",
      placeholder: "Projected fiscal, reputational, or delivery impacts...",
      required: true,
    },
    {
      key: "recommended_action",
      label: "xviii. Recommended Action to Be Taken",
      placeholder: "Actionable mitigation or policy adjustment...",
      required: true,
    },
    {
      key: "expected_outcome",
      label: "xxi. Expected Outcome",
      placeholder: "Measurable result after action...",
      required: true,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl min-w-0 space-y-5 px-3 py-4 sm:space-y-6 sm:px-6 sm:py-6">
      <nav
        aria-label="Workspace modules"
        className="flex items-center gap-1.5 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm print:hidden"
      >
        {MODULE_LINKS.map((item) => {
          const isCurrent = item.href === "/lessons-learned";
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium sm:text-sm ${
                isCurrent
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Lessons Learned & Policy Formulation
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Capture 21-point field lessons, export register PDFs, and log
            management policy briefs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => exportLessonsRegisterPdf(filteredLessons)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:text-sm"
          >
            Export Lessons PDF
          </button>
          <button
            type="button"
            onClick={() => exportPolicyReportsPdf(policyReports)}
            className="rounded-lg bg-[#0f3359] px-3 py-2 text-xs font-medium text-white hover:bg-[#0c2947] sm:text-sm"
          >
            Export Policy Briefs PDF
          </button>
        </div>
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
          Loading persisted lessons learned and policy reports...
        </div>
      )}

      <div className="flex gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("capture")}
          className={`rounded-lg px-4 py-2 text-xs font-medium sm:text-sm ${
            activeTab === "capture"
              ? "bg-[#0f3359] text-white"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
          }`}
        >
          1. Capture Lessons Learned ({lessons.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("policy")}
          className={`rounded-lg px-4 py-2 text-xs font-medium sm:text-sm ${
            activeTab === "policy"
              ? "bg-[#0f3359] text-white"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
          }`}
        >
          2. Policy Reports ({policyReports.length})
        </button>
      </div>

      {activeTab === "capture" && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveLesson}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                {editingLessonId !== null
                  ? "Update Captured Lesson"
                  : "Capture Lessons Learned"}
              </h2>
              {editingLessonId !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingLessonId(null);
                    const nextForm = createEmptyLessonForm();
                    nextForm.reference_code = makeCode(
                      "LL",
                      nextForm.reporting_period
                    );
                    setLessonForm(nextForm);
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
                  value={lessonForm.reference_code}
                  onChange={(e) =>
                    setLessonForm({ ...lessonForm, reference_code: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  v. Reporting Officer ID
                </label>
                <input
                  required
                  placeholder="e.g. OFF-ABJ-014"
                  value={lessonForm.reporting_officer_id}
                  onChange={(e) =>
                    setLessonForm({
                      ...lessonForm,
                      reporting_officer_id: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  vi. State
                </label>
                <input
                  required
                  placeholder="e.g. FCT Abuja"
                  value={lessonForm.state}
                  onChange={(e) =>
                    setLessonForm({ ...lessonForm, state: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  vii. LGA
                </label>
                <input
                  required
                  placeholder="e.g. Municipal Area Council"
                  value={lessonForm.lga}
                  onChange={(e) =>
                    setLessonForm({ ...lessonForm, lga: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  viii. Cluster
                </label>
                <input
                  required
                  placeholder="e.g. North-Central Cluster"
                  value={lessonForm.cluster}
                  onChange={(e) =>
                    setLessonForm({ ...lessonForm, cluster: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  ix. Location
                </label>
                <input
                  required
                  placeholder="Community / ward / site"
                  value={lessonForm.location}
                  onChange={(e) =>
                    setLessonForm({ ...lessonForm, location: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  x. GPS
                </label>
                <input
                  placeholder="e.g. 9.0765, 7.3986"
                  value={lessonForm.gps}
                  onChange={(e) =>
                    setLessonForm({ ...lessonForm, gps: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  xi. Name of Business (if available)
                </label>
                <input
                  placeholder="Optional enterprise name"
                  value={lessonForm.business_name}
                  onChange={(e) =>
                    setLessonForm({
                      ...lessonForm,
                      business_name: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  xii. Reporting Period
                </label>
                <input
                  required
                  placeholder="e.g. Qt1-2026"
                  value={lessonForm.reporting_period}
                  onChange={(e) =>
                    setLessonForm({
                      ...lessonForm,
                      reporting_period: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  xvii. Severity (Negative Effect)
                </label>
                <select
                  value={lessonForm.severity}
                  onChange={(e) =>
                    setLessonForm({
                      ...lessonForm,
                      severity: e.target.value as SeverityLevel,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  xix. Whose Responsibility to Take Action
                </label>
                <input
                  required
                  placeholder="Unit / Officer / Parastatal"
                  value={lessonForm.responsible_party}
                  onChange={(e) =>
                    setLessonForm({
                      ...lessonForm,
                      responsible_party: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  xx. Period of Action
                </label>
                <input
                  required
                  placeholder="e.g. Qt2-2026"
                  value={lessonForm.action_period}
                  onChange={(e) =>
                    setLessonForm({
                      ...lessonForm,
                      action_period: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {textAreaFields.map((field) => (
                <div key={field.key}>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {field.label}
                  </label>
                  <textarea
                    rows={2}
                    required={field.required}
                    placeholder={field.placeholder}
                    value={lessonForm[field.key]}
                    onChange={(e) =>
                      setLessonForm({
                        ...lessonForm,
                        [field.key]: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#0f3359] px-4 py-2 text-sm font-medium text-white hover:bg-[#0c2947] disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : editingLessonId !== null
                    ? "Update Lesson Record"
                    : "Save Lesson to Table"}
              </button>
            </div>
          </form>

          <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <input
              placeholder="Search code, officer, state, LGA, business, issue..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">All Severities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-[1160px] w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Ref / Period</th>
                  <th className="px-4 py-3">Officer / Geography</th>
                  <th className="px-4 py-3">Sectors & Business</th>
                  <th className="px-4 py-3">Observed Issues & Root Cause</th>
                  <th className="px-4 py-3">Outcomes & Consequences</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Action & Owner</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLessons.map((item) => (
                  <tr key={item.id} className="align-top hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                      {item.reference_code}
                      <div className="font-sans text-slate-500">
                        {item.reporting_period}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-semibold text-slate-900">
                        {item.reporting_officer_id}
                      </div>
                      <div>
                        {item.state} / {item.lga}
                      </div>
                      <div className="text-slate-500">
                        {item.cluster} · {item.location}
                      </div>
                      {item.gps && (
                        <div className="font-mono text-[11px] text-slate-400">
                          {item.gps}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium text-slate-900">
                        {item.key_result_areas}
                      </div>
                      <div className="text-slate-500">
                        {item.business_name || "—"}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="text-slate-900">{item.observed_issues}</div>
                      <div className="mt-1 text-slate-500">
                        Root: {item.root_causes}
                      </div>
                      <div className="mt-1 text-slate-500">
                        Takeaway: {item.takeaways}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="text-emerald-800">
                        Worked: {item.what_worked}
                      </div>
                      <div className="mt-1 text-red-800">
                        Did not work: {item.what_did_not_work}
                      </div>
                      <div className="mt-1 text-slate-500">
                        Consequence: {item.assumed_consequences}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <SeverityBadge severity={item.severity} />
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium text-slate-900">
                        {item.recommended_action}
                      </div>
                      <div className="text-slate-500">
                        {item.responsible_party} ({item.action_period})
                      </div>
                      <div className="text-slate-500">
                        Expected: {item.expected_outcome}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-y-1">
                      <div>
                        <button
                          type="button"
                          onClick={() => handleStartPolicyFromLesson(item)}
                          className="text-xs font-semibold text-teal-700 hover:underline"
                        >
                          Draft Policy Report
                        </button>
                      </div>
                      <div>
                        <button
                          type="button"
                          onClick={() => handleEditLesson(item)}
                          className="mr-2 text-xs font-medium text-blue-700 hover:underline"
                        >
                          Edit
                        </button>
                        {canDelete && (
<button
                          type="button"
                          onClick={() => handleDeleteLesson(item.id)}
                          className="text-xs font-medium text-red-700 hover:underline"
                        >
                          Delete
                        </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredLessons.length === 0 && (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-8 text-center text-slate-400"
                    >
                      No captured lessons learned yet. Use the form above to add
                      one.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "policy" && (
        <div className="space-y-6">
          <form
            onSubmit={handleSavePolicyReport}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Executive Policy Brief & Resolution Log
                </h2>
                <p className="text-xs text-slate-500">
                  Framed for management information and policy formulation:
                  Context → Evidence & Severity → Resolution Steps → Governance
                  Impact.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Linked Lesson Learned
                </label>
                <select
                  required
                  value={selectedLessonId}
                  onChange={(e) => handleSelectLessonForPolicy(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Select captured lesson...</option>
                  {lessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.reference_code} — {l.state} ({l.severity})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Policy Report Code
                </label>
                <input
                  value={policyForm.report_code}
                  onChange={(e) =>
                    setPolicyForm({ ...policyForm, report_code: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Sponsoring Authority
                </label>
                <input
                  value={policyForm.sponsoring_authority}
                  onChange={(e) =>
                    setPolicyForm({
                      ...policyForm,
                      sponsoring_authority: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Approval Status
                </label>
                <select
                  value={policyForm.status}
                  onChange={(e) =>
                    setPolicyForm({
                      ...policyForm,
                      status: e.target.value as PolicyReportStatus,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="draft">Draft</option>
                  <option value="under_review">Under Review</option>
                  <option value="approved">Approved</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Policy Title / Headline
              </label>
              <input
                required
                value={policyForm.policy_title}
                onChange={(e) =>
                  setPolicyForm({ ...policyForm, policy_title: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Executive Summary & Context
                </label>
                <textarea
                  required
                  rows={3}
                  value={policyForm.executive_summary}
                  onChange={(e) =>
                    setPolicyForm({
                      ...policyForm,
                      executive_summary: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Evidence, Severity & Risk Assessment
                </label>
                <textarea
                  required
                  rows={3}
                  value={policyForm.evidence_and_severity}
                  onChange={(e) =>
                    setPolicyForm({
                      ...policyForm,
                      evidence_and_severity: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Suggested Resolution Steps (Auto-Drafted, Editable)
                </label>
                <textarea
                  required
                  rows={5}
                  value={policyForm.suggested_resolution_steps}
                  onChange={(e) =>
                    setPolicyForm({
                      ...policyForm,
                      suggested_resolution_steps: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Policy & Governance Implications
                </label>
                <textarea
                  required
                  rows={2}
                  value={policyForm.policy_implications}
                  onChange={(e) =>
                    setPolicyForm({
                      ...policyForm,
                      policy_implications: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Resource & Timeline Estimate
                </label>
                <textarea
                  required
                  rows={2}
                  value={policyForm.resource_and_timeline}
                  onChange={(e) =>
                    setPolicyForm({
                      ...policyForm,
                      resource_and_timeline: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!selectedLessonId || saving}
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Log Policy Report"}
              </button>
            </div>
          </form>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-[920px] w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Report Code</th>
                  <th className="px-4 py-3">Linked Lesson</th>
                  <th className="px-4 py-3">Policy Brief</th>
                  <th className="px-4 py-3">Suggested Resolution Steps</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {policyReports.map((report) => (
                  <tr key={report.id} className="align-top hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                      {report.report_code}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                      {report.lesson_reference_code}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-semibold text-slate-900">
                        {report.policy_title}
                      </div>
                      <div className="mt-1 text-slate-600">
                        {report.executive_summary}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-pre-line text-slate-700">
                      {report.suggested_resolution_steps}
                    </td>
                    <td className="px-4 py-3 text-xs uppercase font-semibold text-slate-700 whitespace-nowrap">
                      {report.status.replace("_", " ")}
                    </td>
                  </tr>
                ))}
                {policyReports.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-slate-400"
                    >
                      No policy reports logged yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}