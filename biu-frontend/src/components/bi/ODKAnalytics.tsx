"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PowerBIEmbed from "@/components/bi/PowerBIEmbed";
import StreamlitEmbed from "@/components/bi/StreamlitEmbed";
import { POWERBI_REPORTS } from "@/lib/powerbiConfig";
import { STREAMLIT_APPS } from "@/lib/streamlitConfig";
import { odkApi, type ExternalReportDto, type OdkSurveyDto, type PolicyReportDto } from "@/lib/odkApi";
import DepartmentsAnalyticsPanel from "@/components/bi/DepartmentsAnalyticsPanel";

type ScopeMode = "odk" | "departments" | "parastatals";

export interface OdkSurveyRecord {
  id: string;
  title: string;
  formId: string;
  formVersion: string;
  questionCount?: number;
  submissionsCount?: number;
  verifiedCount?: number;
  sector: string;
  context: string;
  objectives: string;
  summary: string;
  executiveAnalysis: string;
  powerBiKey: string;
  powerBiNotes: string;
  streamlitKey: string;
  createdAt: string;
}

export interface ReaderResponse {
  id: string;
  author: string;
  role: string;
  comment: string;
  createdAt: string;
}

export interface ExternalReportItem {
  id: string;
  title: string;
  method: string;
  toolSource: string;
  summary: string;
  fileName: string;
  fileSizeKb: number;
  previewUrl?: string;
  isImage?: boolean;
  uploadedAt: string;
  responses: ReaderResponse[];
}

const STORAGE_SURVEYS = "tiiu_odk_surveys_v3";
const STORAGE_REPORTS = "tiiu_external_reports_v3";
const STORAGE_POLICY_REPORT = "tiiu_odk_policy_report_v3";

type SyncStatus = "synced" | "syncing" | "offline";

function mapSurveyDto(d: OdkSurveyDto): OdkSurveyRecord {
  return {
    id: d.id,
    title: d.title,
    formId: d.form_id,
    formVersion: d.version,
    questionCount: d.question_count ?? undefined,
    submissionsCount: d.submissions_count ?? undefined,
    verifiedCount: d.verified_count ?? undefined,
    sector: d.sector ?? "",
    context: d.context ?? "",
    objectives: d.objectives ?? "",
    summary: d.summary ?? "",
    executiveAnalysis: d.executive_analysis ?? "",
    powerBiKey: d.powerbi_key ?? "odk",
    powerBiNotes: d.powerbi_notes ?? "",
    streamlitKey: d.streamlit_key ?? "odk",
    createdAt: new Date().toISOString().slice(0, 10),
  };
}

function mapReportDto(d: ExternalReportDto): ExternalReportItem {
  return {
    id: d.id,
    title: d.title,
    method: d.method,
    toolSource: d.tool_source,
    summary: d.summary ?? "",
    fileName: d.file_name,
    fileSizeKb: d.file_size_kb,
    previewUrl: odkApi.downloadUrl(d.id),
    isImage: /.(png|jpe?g|gif|webp)$/i.test(d.file_name),
    uploadedAt: (d.uploaded_at || "").slice(0, 10),
    responses: (d.responses || []).map((r) => ({
      id: r.id,
      author: r.author,
      role: r.role,
      comment: r.comment,
      createdAt: (r.created_at || "").slice(0, 10),
    })),
  };
}

function toSurveyPatch(rec: Partial<OdkSurveyRecord>) {
  const out: Record<string, unknown> = {};
  if ("formId" in rec) out.form_id = rec.formId;
  if ("formVersion" in rec) out.version = rec.formVersion;
  if ("title" in rec) out.title = rec.title;
  if ("questionCount" in rec) out.question_count = rec.questionCount ?? null;
  if ("submissionsCount" in rec) out.submissions_count = rec.submissionsCount ?? null;
  if ("verifiedCount" in rec) out.verified_count = rec.verifiedCount ?? null;
  if ("sector" in rec) out.sector = rec.sector;
  if ("context" in rec) out.context = rec.context;
  if ("objectives" in rec) out.objectives = rec.objectives;
  if ("summary" in rec) out.summary = rec.summary;
  if ("executiveAnalysis" in rec) out.executive_analysis = rec.executiveAnalysis;
  if ("powerBiKey" in rec) out.powerbi_key = rec.powerBiKey;
  if ("powerBiNotes" in rec) out.powerbi_notes = rec.powerBiNotes;
  if ("streamlitKey" in rec) out.streamlit_key = rec.streamlitKey;
  return out;
}

const METHODOLOGIES = [
  "MPI (Multidimensional Poverty Index)",
  "Income Distributions",
  "Time Series Analysis",
  "Survival Analysis",
  "GLMs (Generalized Linear Models)",
  "GMMs (Generalized Method of Moments)",
  "Multivariate Analysis",
  "Excel / R / Python Brief",
  "Others",
];

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function loadInitialSurveys(): OdkSurveyRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const saved = window.localStorage.getItem(STORAGE_SURVEYS);
    return saved ? (JSON.parse(saved) as OdkSurveyRecord[]) : [];
  } catch {
    return [];
  }
}

function loadInitialReports(): ExternalReportItem[] {
  if (typeof window === "undefined") return [];
  try {
    const saved = window.localStorage.getItem(STORAGE_REPORTS);
    return saved ? (JSON.parse(saved) as ExternalReportItem[]) : [];
  } catch {
    return [];
  }
}

function escapeHtml(value: string): string {
  const amp = String.fromCharCode(38);
  return value
    .replace(/&/g, `${amp}amp;`)
    .replace(/</g, `${amp}lt;`)
    .replace(/>/g, `${amp}gt;`)
    .replace(/"/g, `${amp}quot;`);
}
export default function ODKAnalytics({
  unitTitle = "FMITI Trade and Investment Intelligence Unit (TIIU)",
  onBackToWorkspace,
}: {
  unitTitle?: string;
  onBackToWorkspace?: () => void;
}) {
  const [scope, setScope] = useState<ScopeMode>("odk");
  const [showMandates, setShowMandates] = useState(false);
  const [engineTab, setEngineTab] = useState<"powerbi" | "streamlit">("powerbi");
  const [exportingPdf, setExportingPdf] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("syncing");
  const [policyReportId, setPolicyReportId] = useState<string | undefined>(undefined);
  const [policyReport, setPolicyReport] = useState(() => {
    if (typeof window === "undefined") {
      return {
        headline: "",
        audience: "Honourable Minister / Permanent Secretary",
        keyFindings: "",
        recommendations: "",
        risksAndMitigation: "",
      };
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_POLICY_REPORT);
      return raw
        ? JSON.parse(raw)
        : {
            headline: "",
            audience: "Honourable Minister / Permanent Secretary",
            keyFindings: "",
            recommendations: "",
            risksAndMitigation: "",
          };
    } catch {
      return {
        headline: "",
        audience: "Honourable Minister / Permanent Secretary",
        keyFindings: "",
        recommendations: "",
        risksAndMitigation: "",
      };
    }
  });
  const [fallbackNotes, setFallbackNotes] = useState({
    summary: "",
    executiveAnalysis: "",
    powerBiNotes: "",
  });

  const [surveys, setSurveys] = useState<OdkSurveyRecord[]>(loadInitialSurveys);
  const [selectedSurveyId, setSelectedSurveyId] = useState<string>(
    () => loadInitialSurveys()[0]?.id || ""
  );
  const [previousSurveyId, setPreviousSurveyId] = useState<string>("");
  const [showAddSurvey, setShowAddSurvey] = useState<boolean>(false);

  const [draftSurvey, setDraftSurvey] = useState({
    title: "",
    formId: "",
    formVersion: "v1",
    questionCount: "",
    submissionsCount: "",
    verifiedCount: "",
    sector: "",
    context: "",
    objectives: "",
    summary: "",
    executiveAnalysis: "",
    powerBiKey: Object.keys(POWERBI_REPORTS)[0] || "odk",
    powerBiNotes: "",
    streamlitKey: Object.keys(STREAMLIT_APPS)[0] || "odk",
  });

  const [reports, setReports] = useState<ExternalReportItem[]>(loadInitialReports);
  const [reportDraft, setReportDraft] = useState({
    title: "",
    method: METHODOLOGIES[0],
    customMethod: "",
    toolSource: "R / Excel / PDF",
    summary: "",
  });
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<
    Record<string, { author: string; role: string; comment: string }>
  >({});

  useEffect(() => {
    let active = true;
    (async () => {
      setSyncStatus("syncing");
      try {
        const [srvRows, repRows, pol] = await Promise.all([
          odkApi.listSurveys(),
          odkApi.listExternalReports("odk").catch(() => odkApi.listExternalReports()),
          odkApi.getPolicyReport("odk").catch(() => null),
        ]);
        if (!active) return;
        const mappedSurveys = srvRows.map(mapSurveyDto);
        const mappedReports = repRows.map(mapReportDto);
        setSurveys(mappedSurveys);
        if (mappedSurveys.length) {
          setSelectedSurveyId((prev) => prev || mappedSurveys[0].id);
        }
        setReports(mappedReports);
        try {
          window.localStorage.setItem(STORAGE_SURVEYS, JSON.stringify(mappedSurveys));
          window.localStorage.setItem(STORAGE_REPORTS, JSON.stringify(mappedReports));
        } catch {}
        if (pol) {
          setPolicyReportId(pol.id);
          const nextPol = {
            headline: pol.headline || "",
            audience: pol.audience || "Honourable Minister / Permanent Secretary",
            keyFindings: pol.key_findings || "",
            recommendations: pol.recommendations || "",
            risksAndMitigation: pol.risks_and_mitigation || "",
          };
          setPolicyReport(nextPol);
          try {
            window.localStorage.setItem(STORAGE_POLICY_REPORT, JSON.stringify(nextPol));
          } catch {}
        }
        setSyncStatus("synced");
      } catch {
        if (!active) return;
        setSyncStatus("offline");
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_SURVEYS, JSON.stringify(surveys));
    } catch {
      // Ignore storage errors
    }
  }, [surveys]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_REPORTS, JSON.stringify(reports));
    } catch {
      // Ignore storage errors
    }
  }, [reports]);

  const activeSurvey = useMemo(
    () => surveys.find((s) => s.id === selectedSurveyId) || null,
    [surveys, selectedSurveyId]
  );

  const previousSurvey = useMemo(
    () => surveys.find((s) => s.id === previousSurveyId) || null,
    [surveys, previousSurveyId]
  );

  async function updateActiveSurveyField<K extends keyof OdkSurveyRecord>(
    key: K,
    value: OdkSurveyRecord[K]
  ) {
    if (!activeSurvey) return;
    const targetId = activeSurvey.id;
    setSurveys((prev) =>
      prev.map((item) => (item.id === targetId ? { ...item, [key]: value } : item))
    );
    setSyncStatus("syncing");
    try {
      const updated = await odkApi.updateSurvey(
        targetId,
        toSurveyPatch({ [key]: value } as Partial<OdkSurveyRecord>)
      );
      const mapped = mapSurveyDto(updated);
      setSurveys((prev) => prev.map((item) => (item.id === targetId ? mapped : item)));
      setSyncStatus("synced");
    } catch {
      setSyncStatus("offline");
    }
  }

  async function handleAddSurvey(e: React.FormEvent) {
    e.preventDefault();
    if (!draftSurvey.title.trim()) return;
    if (activeSurvey) setPreviousSurveyId(activeSurvey.id);

    const record: OdkSurveyRecord = {
      id: createId("srv"),
      title: draftSurvey.title.trim(),
      formId: draftSurvey.formId.trim() || "odk_form",
      formVersion: draftSurvey.formVersion.trim() || "v1",
      questionCount: draftSurvey.questionCount ? Number(draftSurvey.questionCount) : undefined,
      submissionsCount: draftSurvey.submissionsCount ? Number(draftSurvey.submissionsCount) : undefined,
      verifiedCount: draftSurvey.verifiedCount ? Number(draftSurvey.verifiedCount) : undefined,
      sector: draftSurvey.sector.trim(),
      context: draftSurvey.context.trim(),
      objectives: draftSurvey.objectives.trim(),
      summary: draftSurvey.summary.trim(),
      executiveAnalysis: draftSurvey.executiveAnalysis.trim(),
      powerBiKey: draftSurvey.powerBiKey || "odk",
      powerBiNotes: draftSurvey.powerBiNotes.trim(),
      streamlitKey: draftSurvey.streamlitKey || "odk",
      createdAt: new Date().toISOString().slice(0, 10),
    };

    setSyncStatus("syncing");
    try {
      const created = await odkApi.createSurvey({
        id: record.id,
        form_id: record.formId,
        version: record.formVersion,
        title: record.title,
        question_count: record.questionCount ?? null,
        submissions_count: record.submissionsCount ?? null,
        verified_count: record.verifiedCount ?? null,
        sector: record.sector,
        context: record.context,
        objectives: record.objectives,
        summary: record.summary,
        executive_analysis: record.executiveAnalysis,
        powerbi_key: record.powerBiKey,
        powerbi_notes: record.powerBiNotes,
        streamlit_key: record.streamlitKey,
      });
      const mapped = mapSurveyDto(created);
      setSurveys((prev) => [mapped, ...prev.filter((r) => r.id !== record.id)]);
      setSelectedSurveyId(mapped.id);
      setSyncStatus("synced");
    } catch {
      setSurveys((prev) => [record, ...prev]);
      setSelectedSurveyId(record.id);
      setSyncStatus("offline");
    }
    setScope("odk");
    setEngineTab("powerbi");
    setDraftSurvey({
      title: "",
      formId: "",
      formVersion: "v1",
      questionCount: "",
      submissionsCount: "",
      verifiedCount: "",
      sector: "",
      context: "",
      objectives: "",
      summary: "",
      executiveAnalysis: "",
      powerBiKey: Object.keys(POWERBI_REPORTS)[0] || "odk",
      powerBiNotes: "",
      streamlitKey: Object.keys(STREAMLIT_APPS)[0] || "odk",
    });
    setShowAddSurvey(false);
  }

  async function handleDeleteSurvey(id: string) {
    setSyncStatus("syncing");
    try {
      await odkApi.deleteSurvey(id);
      setSyncStatus("synced");
    } catch {
      setSyncStatus("offline");
    }
    setSurveys((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (selectedSurveyId === id) setSelectedSurveyId(next[0]?.id || "");
      if (previousSurveyId === id) setPreviousSurveyId("");
      return next;
    });
  }

  async function handleExportPdf(survey: OdkSurveyRecord) {
    setExportingPdf(true);
    try {
      const jspdfMod = await import("jspdf");
      const { jsPDF } = jspdfMod;
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 44;
      const maxWidth = pageWidth - margin * 2;
      let y = 52;

      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageWidth, 88, "F");
      doc.setTextColor(52, 211, 153);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.text("FEDERAL REPUBLIC OF NIGERIA · FMITI (TIIU)", margin, 32);

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(15);
      doc.text(survey.title || "ODK Field Survey Report", margin, 56);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(203, 213, 225);
      doc.text(
        `Form ID: ${survey.formId}  |  Version: ${survey.formVersion}  |  Date: ${survey.createdAt}`,
        margin,
        74
      );

      y = 116;
      doc.setTextColor(15, 23, 42);

      const metaLine = [
        survey.sector ? `Sector: ${survey.sector}` : null,
        survey.questionCount !== undefined ? `Questions: ${survey.questionCount}` : null,
        `Submissions: ${survey.submissionsCount ?? 0}`,
        `Verified: ${survey.verifiedCount ?? 0}`,
        `Active Engine: ${engineTab.toUpperCase()}`,
      ]
        .filter(Boolean)
        .join("   |   ");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.text(metaLine, margin, y);
      y += 22;

      const sections: Array<[string, string]> = [
        ["ODK Survey Summary", survey.summary || "—"],
        ["Executive Analysis", survey.executiveAnalysis || "—"],
        ["Objectives & Economic Importance", survey.objectives || "—"],
        ["Context & Coverage", survey.context || "—"],
        ["Power BI / Telemetry Notes", survey.powerBiNotes || "—"],
      ];

      for (const [heading, body] of sections) {
        if (y > 740) {
          doc.addPage();
          y = 52;
        }
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10.5);
        doc.setTextColor(15, 23, 42);
        doc.text(heading.toUpperCase(), margin, y);
        y += 6;
        doc.setDrawColor(203, 213, 225);
        doc.line(margin, y, pageWidth - margin, y);
        y += 16;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.setTextColor(51, 65, 85);
        const lines = doc.splitTextToSize(body, maxWidth);
        for (const line of lines) {
          if (y > 770) {
            doc.addPage();
            y = 52;
          }
          doc.text(line, margin, y);
          y += 15;
        }
        y += 12;
      }

      const safeName = (survey.formId || survey.title || "odk-survey-report")
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, "-");
      doc.save(`${safeName}-${survey.createdAt}.pdf`);
    } catch {
      const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>${escapeHtml(survey.title)} — PDF Report</title>
<style>body{font-family:system-ui,sans-serif;max-width:820px;margin:40px auto;color:#0f172a;line-height:1.55}
h1{border-bottom:2px solid #0f172a;padding-bottom:8px}h2{margin-top:22px;font-size:13px;text-transform:uppercase;color:#334155}</style>
</head><body>
<p><strong>${escapeHtml(unitTitle)}</strong> · ODK Policy Report</p>
<h1>${escapeHtml(survey.title)}</h1>
<p><strong>Form ID:</strong> ${escapeHtml(survey.formId)} | <strong>Version:</strong> ${escapeHtml(survey.formVersion)} | <strong>Date:</strong> ${escapeHtml(survey.createdAt)}</p>
<h2>Summary</h2><p>${escapeHtml(survey.summary || "—")}</p>
<h2>Executive Analysis</h2><p>${escapeHtml(survey.executiveAnalysis || "—")}</p>
<h2>Objectives</h2><p>${escapeHtml(survey.objectives || "—")}</p>
<h2>Context</h2><p>${escapeHtml(survey.context || "—")}</p>
<h2>Power BI Notes</h2><p>${escapeHtml(survey.powerBiNotes || "—")}</p>
</body></html>`;
      const blob = new Blob([html], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const win = window.open(url, "_blank", "noopener,noreferrer");
      if (win) win.onload = () => win.print();
      window.setTimeout(() => URL.revokeObjectURL(url), 15000);
    } finally {
      setExportingPdf(false);
    }
  }

  function handlePrintReport(survey: OdkSurveyRecord | null) {
    const title = survey?.title || "ODK Field Survey Report";
    const formId = survey?.formId || "odk_form";
    const formVersion = survey?.formVersion || "v1";
    const dateStr = survey?.createdAt || new Date().toISOString().slice(0, 10);
    const amp = String.fromCharCode(38);
    const esc = (v: string) =>
      v
        .replace(/&/g, `${amp}amp;`)
        .replace(/</g, `${amp}lt;`)
        .replace(/>/g, `${amp}gt;`)
        .replace(/"/g, `${amp}quot;`);

    const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>${esc(title)} — Print Report</title>
<style>body{font-family:system-ui,sans-serif;max-width:820px;margin:40px auto;color:#0f172a;line-height:1.55}
h1{border-bottom:2px solid #0f172a;padding-bottom:8px}h2{margin-top:22px;font-size:13px;text-transform:uppercase;color:#334155}</style>
</head><body>
<p><strong>${esc(unitTitle)}</strong> · ODK Policy Report</p>
<h1>${esc(title)}</h1>
<p><strong>Form ID:</strong> ${esc(formId)} | <strong>Version:</strong> ${esc(formVersion)} | <strong>Date:</strong> ${esc(dateStr)}</p>
<h2>Summary</h2><p>${esc(survey?.summary || "—")}</p>
<h2>Executive Analysis</h2><p>${esc(survey?.executiveAnalysis || "—")}</p>
<h2>Objectives</h2><p>${esc(survey?.objectives || "—")}</p>
<h2>Context</h2><p>${esc(survey?.context || "—")}</p>
<h2>Power BI Notes</h2><p>${esc(survey?.powerBiNotes || "—")}</p>
</body></html>`;

    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, "_blank", "noopener,noreferrer");
    if (win) win.onload = () => win.print();
    window.setTimeout(() => URL.revokeObjectURL(url), 15000);
  }

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_POLICY_REPORT, JSON.stringify(policyReport));
    } catch {
      // Ignore storage errors
    }
  }, [policyReport]);

  async function persistPolicyReport(nextReport = policyReport) {
    try {
      window.localStorage.setItem(STORAGE_POLICY_REPORT, JSON.stringify(nextReport));
    } catch {}
    setSyncStatus("syncing");
    try {
      const saved: PolicyReportDto = await odkApi.savePolicyReport({
        id: policyReportId,
        scope,
        survey_id: activeSurvey?.id ?? null,
        headline: nextReport.headline || "Untitled Policy Brief",
        audience: nextReport.audience,
        key_findings: nextReport.keyFindings,
        recommendations: nextReport.recommendations,
        risks_and_mitigation: nextReport.risksAndMitigation,
      });
      setPolicyReportId(saved.id);
      setSyncStatus("synced");
    } catch {
      setSyncStatus("offline");
    }
  }

  function handleGeneratePolicyReport() {
    const baseTitle = activeSurvey?.title || "ODK Field Telemetry Survey";
    const summaryText = activeSurvey?.summary || fallbackNotes.summary || "";
    const execText =
      activeSurvey?.executiveAnalysis || fallbackNotes.executiveAnalysis || "";
    const engineLabel =
      engineTab === "powerbi"
        ? `Power BI (${activeSurvey?.powerBiKey || "odk"})`
        : `Streamlit (${activeSurvey?.streamlitKey || "odk"})`;

    setPolicyReport((prev: typeof policyReport) => ({
      ...prev,
      headline: prev.headline || `Policy Brief: ${baseTitle}`,
      keyFindings: [
        summaryText && `Survey Summary: ${summaryText}`,
        execText && `Executive Analysis: ${execText}`,
        `Visual Engine Reviewed: ${engineLabel}.`,
      ]
        .filter(Boolean)
        .join("\n\n"),
      recommendations:
        prev.recommendations ||
        "1. Prioritize verified field clusters for targeted industrial/trade intervention.\n2. Standardize ODK validation checks ahead of the next quarterly cycle.\n3. Align agency execution milestones with FMITI core mandates.",
    }));
  }

  async function handleExportEngineAndPolicyPdf() {
    setExportingPdf(true);
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 44;
      const maxWidth = pageWidth - margin * 2;
      let y = 52;

      const title = activeSurvey?.title || "ODK Field Telemetry Report";
      const engineKey =
        engineTab === "powerbi"
          ? activeSurvey?.powerBiKey || Object.keys(POWERBI_REPORTS)[0] || "odk"
          : activeSurvey?.streamlitKey || Object.keys(STREAMLIT_APPS)[0] || "odk";

      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageWidth, 86, "F");
      doc.setTextColor(52, 211, 153);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.text("FEDERAL REPUBLIC OF NIGERIA · FMITI (TIIU)", margin, 30);
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(14);
      doc.text(policyReport.headline || title, margin, 54);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(203, 213, 225);
      doc.text(
        `Engine: ${engineTab.toUpperCase()} (${engineKey})  |  Audience: ${policyReport.audience}`,
        margin,
        72
      );

      y = 114;
      const blocks: Array<[string, string]> = [
        [
          "Analysis Summary",
          activeSurvey?.summary || fallbackNotes.summary || "—",
        ],
        [
          "Executive Analysis",
          activeSurvey?.executiveAnalysis || fallbackNotes.executiveAnalysis || "—",
        ],
        [
          "Engine Notes (Power BI / Streamlit)",
          activeSurvey?.powerBiNotes || fallbackNotes.powerBiNotes || "—",
        ],
        ["Policy Key Findings", policyReport.keyFindings || "—"],
        ["Policy Recommendations", policyReport.recommendations || "—"],
        ["Risks & Mitigation", policyReport.risksAndMitigation || "—"],
      ];

      for (const [heading, body] of blocks) {
        if (y > 740) {
          doc.addPage();
          y = 52;
        }
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
        doc.text(heading.toUpperCase(), margin, y);
        y += 14;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        doc.setTextColor(51, 65, 85);
        const lines = doc.splitTextToSize(body, maxWidth);
        for (const line of lines) {
          if (y > 770) {
            doc.addPage();
            y = 52;
          }
          doc.text(line, margin, y);
          y += 14;
        }
        y += 10;
      }

      const safe = (activeSurvey?.formId || "odk-policy-report")
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, "-");
      doc.save(`${safe}-${engineTab}-policy-report.pdf`);
    } catch {
      handlePrintReport(activeSurvey);
    } finally {
      setExportingPdf(false);
    }
  }

  function buildExternalReportsHtml(items: ExternalReportItem[], headingTitle: string): string {
    const amp = String.fromCharCode(38);
    const esc = (v: string) =>
      v
        .replace(/&/g, `${amp}amp;`)
        .replace(/</g, `${amp}lt;`)
        .replace(/>/g, `${amp}gt;`)
        .replace(/"/g, `${amp}quot;`);

    const cards = items
      .map((rep, idx) => {
        const responsesHtml =
          rep.responses.length > 0
            ? `<ul>${rep.responses
                .map(
                  (rsp) =>
                    `<li><strong>${esc(rsp.author)}</strong> (${esc(rsp.role)} · ${esc(
                      rsp.createdAt
                    )}): ${esc(rsp.comment)}</li>`
                )
                .join("")}</ul>`
            : "<p><em>No reader responses recorded.</em></p>";

        return `<section style="border:1px solid #cbd5e1;border-radius:10px;padding:16px;margin-bottom:18px;">
          <p style="font-size:12px;color:#047857;font-weight:700;margin:0 0 4px;">${
            idx + 1
          }. ${esc(rep.method)}</p>
          <h2 style="margin:0 0 6px;font-size:18px;color:#0f172a;">${esc(rep.title)}</h2>
          <p style="font-size:12px;color:#475569;margin:0 0 10px;">
            Source: ${esc(rep.toolSource)} · File: ${esc(rep.fileName)} (${
          rep.fileSizeKb
        } KB) · Uploaded: ${esc(rep.uploadedAt)}
          </p>
          <p style="font-size:14px;color:#1e293b;margin:0 0 12px;">${esc(
            rep.summary || "—"
          )}</p>
          <h3 style="font-size:13px;text-transform:uppercase;color:#334155;margin:0 0 6px;">Reader Feedback (${
            rep.responses.length
          })</h3>
          ${responsesHtml}
        </section>`;
      })
      .join("");

    return `<!doctype html>
<html><head><meta charset="utf-8"><title>${esc(headingTitle)}</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;max-width:860px;margin:36px auto;color:#0f172a;line-height:1.55}
header{border-bottom:2px solid #0f172a;padding-bottom:12px;margin-bottom:22px}
ul{padding-left:20px;margin:6px 0}li{margin-bottom:6px;font-size:13px}</style>
</head><body>
<header>
  <p style="font-size:11px;font-weight:700;letter-spacing:0.08em;color:#047857;margin:0;">${esc(
    unitTitle
  )}</p>
  <h1 style="margin:4px 0 0;font-size:22px;">${esc(headingTitle)}</h1>
</header>
${cards || "<p>No external analytical reports available.</p>"}
</body></html>`;
  }

  function handlePrintExternalReports(items: ExternalReportItem[], headingTitle: string) {
    const html = buildExternalReportsHtml(items, headingTitle);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, "_blank", "noopener,noreferrer");
    if (win) win.onload = () => win.print();
    window.setTimeout(() => URL.revokeObjectURL(url), 15000);
  }

  async function handleExportExternalReportPdf(
    items: ExternalReportItem[],
    fileSlug: string,
    docTitle: string
  ) {
    setExportingPdf(true);
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 44;
      const maxWidth = pageWidth - margin * 2;
      let y = 52;

      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageWidth, 82, "F");
      doc.setTextColor(52, 211, 153);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.text("FEDERAL REPUBLIC OF NIGERIA · FMITI (TIIU)", margin, 30);
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(13.5);
      doc.text(docTitle, margin, 54);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(203, 213, 225);
      doc.text(`Reports Included: ${items.length}`, margin, 70);

      y = 110;
      if (items.length === 0) {
        doc.setTextColor(51, 65, 85);
        doc.setFontSize(10);
        doc.text("No external analytical reports available.", margin, y);
      }

      items.forEach((rep, index) => {
        if (y > 700) {
          doc.addPage();
          y = 52;
        }
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.text(`${index + 1}. ${rep.title} (${rep.method})`, margin, y);
        y += 15;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(71, 85, 105);
        const metaLines = doc.splitTextToSize(
          `Source: ${rep.toolSource} | File: ${rep.fileName} (${rep.fileSizeKb} KB) | Uploaded: ${rep.uploadedAt}`,
          maxWidth
        );
        for (const line of metaLines) {
          doc.text(line, margin, y);
          y += 13;
        }

        doc.setFontSize(9.5);
        doc.setTextColor(30, 41, 59);
        const summaryLines = doc.splitTextToSize(
          `Summary: ${rep.summary || "—"}`,
          maxWidth
        );
        for (const line of summaryLines) {
          if (y > 770) {
            doc.addPage();
            y = 52;
          }
          doc.text(line, margin, y);
          y += 14;
        }

        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text(`Reader Feedback (${rep.responses.length}):`, margin, y + 4);
        y += 18;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(51, 65, 85);
        if (rep.responses.length === 0) {
          doc.text("No reader responses recorded.", margin + 8, y);
          y += 16;
        } else {
          for (const rsp of rep.responses) {
            const rspLines = doc.splitTextToSize(
              `- ${rsp.author} (${rsp.role}, ${rsp.createdAt}): ${rsp.comment}`,
              maxWidth - 8
            );
            for (const line of rspLines) {
              if (y > 770) {
                doc.addPage();
                y = 52;
              }
              doc.text(line, margin + 8, y);
              y += 13;
            }
          }
        }
        y += 14;
      });

      const safe = fileSlug.toLowerCase().replace(/[^a-z0-9-_]+/g, "-");
      doc.save(`${safe}.pdf`);
    } catch {
      handlePrintExternalReports(items, docTitle);
    } finally {
      setExportingPdf(false);
    }
  }

  async function handleDeleteReport(reportId: string) {
    setSyncStatus("syncing");
    try {
      const api = odkApi as unknown as {
        deleteExternalReport?: (id: string) => Promise<void>;
      };
      if (typeof api.deleteExternalReport === "function") {
        await api.deleteExternalReport(reportId);
      }
      setSyncStatus("synced");
    } catch {
      setSyncStatus("offline");
    }
    setReports((prev) => {
      const next = prev.filter((item) => item.id !== reportId);
      try {
        window.localStorage.setItem(STORAGE_REPORTS, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }
  async function handleUploadReport(e: React.FormEvent) {
    e.preventDefault();
    if (!reportDraft.title.trim() || !reportFile) return;

    const resolvedMethod =
      reportDraft.method === "Others"
        ? reportDraft.customMethod.trim() || "Others (Custom)"
        : reportDraft.method;
    const isImage = reportFile.type.startsWith("image/");

    const fd = new FormData();
    fd.append("title", reportDraft.title.trim());
    fd.append("method", resolvedMethod);
    fd.append("tool_source", reportDraft.toolSource.trim() || "Analytical Suite");
    fd.append("summary", reportDraft.summary.trim());
    if (activeSurvey?.id) fd.append("survey_id", activeSurvey.id);
    fd.append("file", reportFile);

    setSyncStatus("syncing");
    try {
      const created = await odkApi.uploadExternalReport(fd);
      setReports((prev) => [mapReportDto(created), ...prev]);
      setSyncStatus("synced");
    } catch {
      const fallback: ExternalReportItem = {
        id: createId("rep"),
        title: reportDraft.title.trim(),
        method: resolvedMethod,
        toolSource: reportDraft.toolSource.trim() || "Analytical Suite",
        summary: reportDraft.summary.trim(),
        fileName: reportFile.name,
        fileSizeKb: Math.max(1, Math.round(reportFile.size / 1024)),
        isImage,
        uploadedAt: new Date().toISOString().slice(0, 10),
        responses: [],
      };
      setReports((prev) => [fallback, ...prev]);
      setSyncStatus("offline");
    }
    setReportDraft({
      title: "",
      method: METHODOLOGIES[0],
      customMethod: "",
      toolSource: "R / Excel / PDF",
      summary: "",
    });
    setReportFile(null);
  }

  async function handleAddResponse(reportId: string, e: React.FormEvent) {
    e.preventDefault();
    const draft = replyDrafts[reportId] || { author: "", role: "", comment: "" };
    if (!draft.comment.trim()) return;

    const payload = {
      author: draft.author.trim() || "Policy Reviewer",
      role: draft.role.trim() || "TIIU Analyst",
      comment: draft.comment.trim(),
    };

    setSyncStatus("syncing");
    try {
      const created = await odkApi.addReportResponse(reportId, payload);
      const entry: ReaderResponse = {
        id: created.id,
        author: created.author,
        role: created.role,
        comment: created.comment,
        createdAt: (created.created_at || "").slice(0, 10),
      };
      setReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, responses: [...r.responses, entry] } : r))
      );
      setSyncStatus("synced");
    } catch {
      const entry: ReaderResponse = {
        id: createId("rsp"),
        ...payload,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, responses: [...r.responses, entry] } : r))
      );
      setSyncStatus("offline");
    }
    setReplyDrafts((prev) => ({
      ...prev,
      [reportId]: { author: "", role: "", comment: "" },
    }));
  }

  return (
    <div
      className="min-h-screen text-slate-100"
      style={{ backgroundColor: "var(--p-60-ink, #0f172a)" }}
    >
      <header className="border-b border-slate-800 bg-slate-950/90">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div className="flex items-center gap-4">
            <img
              src="/national-emblem-symbol_141130-4720.jpg"
              alt="Coat of Arms of Nigeria"
              className="h-14 w-14 rounded-lg border border-slate-700 bg-slate-900 object-contain p-1"
            />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-emerald-400">
                Federal Republic of Nigeria
              </p>
              <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                {unitTitle}
              </h1>
              <p className="text-xs text-slate-400">
                Dedicated Analytics Views · ODK Field Surveys · Departments · Parastatals
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {syncStatus === "offline" && (
              <span className="rounded-full border border-amber-500/50 bg-amber-950/70 px-3 py-1 text-[11px] font-semibold text-amber-200">
                Draft / offline
              </span>
            )}
            {previousSurvey && previousSurvey.id !== activeSurvey?.id && (
              <button
                type="button"
                onClick={() => {
                  setSelectedSurveyId(previousSurvey.id);
                  setScope("odk");
                }}
                className="rounded-xl border border-amber-600/60 bg-amber-950/60 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-900/70"
              >
                ↺ Revert to {previousSurvey.title}
              </button>
            )}
            {onBackToWorkspace ? (
              <button
                type="button"
                onClick={onBackToWorkspace}
                className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800"
              >
                ← 10-Module Workspace
              </button>
            ) : (
              <Link
                href="/"
                className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800"
              >
                ← 10-Module Workspace
              </Link>
            )}
          </div>
        </div>

        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 px-6 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setScope("odk")}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                scope === "odk"
                  ? "bg-emerald-600 text-white"
                  : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              ODK Field Surveys
            </button>
            <button
              type="button"
              onClick={() => setScope("departments")}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                scope === "departments"
                  ? "bg-slate-100 text-slate-950"
                  : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              Departments
            </button>
            <button
              type="button"
              onClick={() => setScope("parastatals")}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                scope === "parastatals"
                  ? "bg-slate-100 text-slate-950"
                  : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              Parastatals
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowMandates((v) => !v)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800"
          >
            {showMandates ? "Hide FMITI Mandates" : "FMITI Mandates"}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-6 py-8">
        {showMandates && (
          <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-emerald-400">
                  Federal Ministry of Industry, Trade and Investment
                </p>
                <h2 className="text-base font-bold text-white">
                  FMITI Six Core Mandates
                </h2>
              </div>
              <span className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-[11px] text-slate-300">
                Abuja HQ · 16 Agencies · 6 Pillars
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
                <p className="font-mono text-[11px] text-emerald-400">01</p>
                <h3 className="mt-1 text-xs font-bold text-white">
                  Industrial Development & Beneficiation
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  Local manufacturing, raw-material processing, industrial clusters, and sector councils (sugar, automotive) to reduce import dependency.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
                <p className="font-mono text-[11px] text-emerald-400">02</p>
                <h3 className="mt-1 text-xs font-bold text-white">
                  Trade Facilitation, Export & Commodity Markets
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  Domestic and external trade policy, non-oil exports, EEG, AfCFTA integration, and commodities exchange development.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
                <p className="font-mono text-[11px] text-emerald-400">03</p>
                <h3 className="mt-1 text-xs font-bold text-white">
                  Investment Attraction, Retention & Free Zones
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  Investor facilitation, Ease-of-Doing-Business reforms, aftercare, and export/oil-and-gas Free Zone oversight.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
                <p className="font-mono text-[11px] text-emerald-400">04</p>
                <h3 className="mt-1 text-xs font-bold text-white">
                  MSME Support, Cooperatives & Development Finance
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  Enterprise incubation, cooperative development, market intelligence, and access to industrial/MSME financing.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
                <p className="font-mono text-[11px] text-emerald-400">05</p>
                <h3 className="mt-1 text-xs font-bold text-white">
                  Standards, Compliance, Legal & IP Oversight
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  Corporate registration, product standards, financial reporting compliance, commercial law/IP registry, and consumer protection.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
                <p className="font-mono text-[11px] text-emerald-400">06</p>
                <h3 className="mt-1 text-xs font-bold text-white">
                  Industrial Training & Trade Infrastructure
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  Technical/vocational workforce training alongside stewardship of national trade fair and exhibition complexes.
                </p>
              </div>
            </div>
          </section>
        )}

        {scope === "odk" && (
          <>
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-900/70 bg-slate-900/95 px-5 py-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold uppercase tracking-wide text-emerald-400">
                  ODK Field Telemetry UI
                </span>
                <span className="rounded-md border border-slate-800 bg-slate-950 px-2.5 py-1 font-mono text-slate-200">
                  WASH Survey · ID: yes_no · v1
                </span>
                <span className="rounded-md border border-slate-800 bg-slate-950 px-2.5 py-1 font-mono text-slate-200">
                  facility_telemetry_2026 · 2026-Q4 · 36 questions
                </span>
                <Link
                  href="/field-odk"
                  className="rounded-md border border-emerald-700 bg-emerald-950/70 px-2.5 py-1 font-semibold text-emerald-300 hover:bg-emerald-900/70"
                >
                  Open Pipeline ↗
                </Link>
              </div>

              <button
                type="button"
                onClick={() => setShowAddSurvey((v) => !v)}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                {showAddSurvey ? "Close ODK Form" : "+ Add ODK Survey"}
              </button>
            </section>

            {showAddSurvey && (
              <section className="rounded-2xl border border-emerald-700/70 bg-slate-900 p-6">
                <h2 className="text-base font-bold text-white">
                  Register New ODK Field Survey
                </h2>
                <form
                  onSubmit={handleAddSurvey}
                  className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3"
                >
                  <input
                    required
                    placeholder="Survey Title"
                    value={draftSurvey.title}
                    onChange={(e) =>
                      setDraftSurvey({ ...draftSurvey, title: e.target.value })
                    }
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    placeholder="ODK Form ID (e.g. facility_telemetry_2026)"
                    value={draftSurvey.formId}
                    onChange={(e) =>
                      setDraftSurvey({ ...draftSurvey, formId: e.target.value })
                    }
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    placeholder="Version (e.g. v1, 2026-Q4)"
                    value={draftSurvey.formVersion}
                    onChange={(e) =>
                      setDraftSurvey({ ...draftSurvey, formVersion: e.target.value })
                    }
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="number"
                    placeholder="Questions (e.g. 36)"
                    value={draftSurvey.questionCount}
                    onChange={(e) =>
                      setDraftSurvey({ ...draftSurvey, questionCount: e.target.value })
                    }
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="number"
                    placeholder="Submissions"
                    value={draftSurvey.submissionsCount}
                    onChange={(e) =>
                      setDraftSurvey({ ...draftSurvey, submissionsCount: e.target.value })
                    }
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="number"
                    placeholder="Verified Submissions"
                    value={draftSurvey.verifiedCount}
                    onChange={(e) =>
                      setDraftSurvey({ ...draftSurvey, verifiedCount: e.target.value })
                    }
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <textarea
                    rows={3}
                    placeholder="ODK Summary (directly inputted)"
                    value={draftSurvey.summary}
                    onChange={(e) =>
                      setDraftSurvey({ ...draftSurvey, summary: e.target.value })
                    }
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white md:col-span-2"
                  />
                  <textarea
                    rows={3}
                    placeholder="Executive Analysis (directly inputted)"
                    value={draftSurvey.executiveAnalysis}
                    onChange={(e) =>
                      setDraftSurvey({
                        ...draftSurvey,
                        executiveAnalysis: e.target.value,
                      })
                    }
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <select
                    value={draftSurvey.powerBiKey}
                    onChange={(e) =>
                      setDraftSurvey({ ...draftSurvey, powerBiKey: e.target.value })
                    }
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    {Object.entries(POWERBI_REPORTS).map(([k, cfg]) => (
                      <option key={k} value={k}>
                        Power BI: {cfg.label || k}
                      </option>
                    ))}
                  </select>
                  <select
                    value={draftSurvey.streamlitKey}
                    onChange={(e) =>
                      setDraftSurvey({ ...draftSurvey, streamlitKey: e.target.value })
                    }
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    {Object.entries(STREAMLIT_APPS).map(([k, cfg]) => (
                      <option key={k} value={k}>
                        Streamlit: {cfg.title}
                      </option>
                    ))}
                  </select>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      Save & Switch to Survey
                    </button>
                  </div>
                </form>
              </section>
            )}

            {activeSurvey && (
              <section
                key={activeSurvey.id}
                className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-[11px] text-emerald-400">
                      Form ID: {activeSurvey.formId} · {activeSurvey.formVersion}
                      {activeSurvey.questionCount
                        ? ` · ${activeSurvey.questionCount} questions`
                        : ""}
                    </p>
                    <h2 className="text-lg font-bold text-white">{activeSurvey.title}</h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5">
                      Submissions: {activeSurvey.submissionsCount ?? 0}
                    </span>
                    <span className="rounded-lg border border-emerald-800 bg-emerald-950/70 px-3 py-1.5 text-emerald-300">
                      Verified: {activeSurvey.verifiedCount ?? 0}
                    </span>
                    <button
                      type="button"
                      disabled={exportingPdf}
                      onClick={() => handleExportPdf(activeSurvey)}
                      className="rounded-lg border border-emerald-700 bg-emerald-950/80 px-3 py-1.5 font-semibold text-emerald-200 hover:bg-emerald-900/70 disabled:opacity-60"
                    >
                      {exportingPdf ? "Exporting PDF..." : "Export Report (PDF)"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSurvey(activeSurvey.id)}
                      className="rounded-lg border border-rose-800/70 bg-rose-950/50 px-3 py-1.5 text-rose-200 hover:bg-rose-900/60"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {surveys.length > 1 && (
                  <div className="flex flex-wrap gap-2">
                    {surveys.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedSurveyId(s.id)}
                        className={`rounded-lg border px-3 py-1 text-xs font-semibold ${
                          s.id === activeSurvey.id
                            ? "border-emerald-500 bg-emerald-950 text-white"
                            : "border-slate-700 bg-slate-950 text-slate-300"
                        }`}
                      >
                        {s.title}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                    <label className="block text-[11px] font-bold uppercase text-slate-400">
                      ODK Survey Summary
                    </label>
                    <textarea
                      rows={3}
                      value={activeSurvey.summary}
                      onChange={(e) => updateActiveSurveyField("summary", e.target.value)}
                      placeholder="Enter ODK summary..."
                      className="mt-2 w-full rounded-lg border border-slate-800 bg-slate-900 p-2.5 text-xs text-slate-100"
                    />
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                    <label className="block text-[11px] font-bold uppercase text-slate-400">
                      Executive Analysis
                    </label>
                    <textarea
                      rows={3}
                      value={activeSurvey.executiveAnalysis}
                      onChange={(e) =>
                        updateActiveSurveyField("executiveAnalysis", e.target.value)
                      }
                      placeholder="Enter executive analysis..."
                      className="mt-2 w-full rounded-lg border border-slate-800 bg-slate-900 p-2.5 text-xs text-slate-100"
                    />
                  </div>
                </div>
              </section>
            )}

            <section key={activeSurvey?.id || "odk-engines"} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-white">
                  ODK Visual Analytics & Predictive Modeling
                </h2>
                <div className="inline-flex rounded-xl border border-slate-700 bg-slate-900 p-1">
                  <button
                    type="button"
                    onClick={() => setEngineTab("powerbi")}
                    className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${
                      engineTab === "powerbi"
                        ? "bg-slate-100 text-slate-950"
                        : "text-slate-300"
                    }`}
                  >
                    Power BI Report
                  </button>
                  <button
                    type="button"
                    onClick={() => setEngineTab("streamlit")}
                    className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${
                      engineTab === "streamlit"
                        ? "bg-emerald-600 text-white"
                        : "text-slate-300"
                    }`}
                  >
                    Streamlit Model
                  </button>
                </div>
              </div>

              {engineTab === "powerbi" ? (
                <PowerBIEmbed
                  reportKey={activeSurvey?.powerBiKey || Object.keys(POWERBI_REPORTS)[0] || "odk"}
                  height="620px"
                />
              ) : (
                <StreamlitEmbed
                  appKey={activeSurvey?.streamlitKey || Object.keys(STREAMLIT_APPS)[0] || "odk"}
                  height="650px"
                />
              )}
            </section>
            {/* Analysis Summary Forms Below Power BI / Streamlit Render */}
            <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                    Post-Render Analysis Forms
                  </p>
                  <h3 className="text-base font-bold text-white">
                    Summary of Analysis ({engineTab === "powerbi" ? "Power BI" : "Streamlit"})
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={exportingPdf}
                    onClick={handleExportEngineAndPolicyPdf}
                    className="rounded-lg border border-emerald-700 bg-emerald-950/80 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/70 disabled:opacity-60"
                  >
                    {exportingPdf ? "Exporting..." : `Export ${engineTab === "powerbi" ? "Power BI" : "Streamlit"} + Policy PDF`}
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePrintReport(activeSurvey)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800"
                  >
                    Print View / Brief
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
                  <label className="block text-[11px] font-bold uppercase text-slate-400">
                    Analysis Summary
                  </label>
                  <textarea
                    rows={4}
                    value={activeSurvey ? activeSurvey.summary : fallbackNotes.summary}
                    onChange={(e) =>
                      activeSurvey
                        ? updateActiveSurveyField("summary", e.target.value)
                        : setFallbackNotes((p) => ({ ...p, summary: e.target.value }))
                    }
                    placeholder="Summarize key metrics, distributions, or anomalies observed..."
                    className="mt-2 w-full rounded-lg border border-slate-800 bg-slate-900 p-2.5 text-xs text-slate-100"
                  />
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
                  <label className="block text-[11px] font-bold uppercase text-slate-400">
                    Executive Interpretation
                  </label>
                  <textarea
                    rows={4}
                    value={
                      activeSurvey
                        ? activeSurvey.executiveAnalysis
                        : fallbackNotes.executiveAnalysis
                    }
                    onChange={(e) =>
                      activeSurvey
                        ? updateActiveSurveyField("executiveAnalysis", e.target.value)
                        : setFallbackNotes((p) => ({
                            ...p,
                            executiveAnalysis: e.target.value,
                          }))
                    }
                    placeholder="Write executive takeaway for leadership..."
                    className="mt-2 w-full rounded-lg border border-slate-800 bg-slate-900 p-2.5 text-xs text-slate-100"
                  />
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
                  <label className="block text-[11px] font-bold uppercase text-slate-400">
                    Power BI / Streamlit Notes
                  </label>
                  <textarea
                    rows={4}
                    value={
                      activeSurvey ? activeSurvey.powerBiNotes : fallbackNotes.powerBiNotes
                    }
                    onChange={(e) =>
                      activeSurvey
                        ? updateActiveSurveyField("powerBiNotes", e.target.value)
                        : setFallbackNotes((p) => ({ ...p, powerBiNotes: e.target.value }))
                    }
                    placeholder="Filters applied, date range, model parameters..."
                    className="mt-2 w-full rounded-lg border border-slate-800 bg-slate-900 p-2.5 text-xs text-slate-100"
                  />
                </div>
              </div>
            </section>

            {/* Policy Report Builder Section */}
            <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                    Policy Report Builder
                  </p>
                  <h3 className="text-base font-bold text-white">
                    Draft & Generate Policy Report from Analysis
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGeneratePolicyReport}
                    className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    Generate Draft from Analysis
                  </button>
                  <button
                    type="button"
                    disabled={exportingPdf}
                    onClick={handleExportEngineAndPolicyPdf}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 disabled:opacity-60"
                  >
                    Export Policy PDF
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <input
                  placeholder="Policy Report Headline"
                  value={policyReport.headline}
                  onChange={(e) =>
                    setPolicyReport((p: typeof policyReport) => ({
                      ...p,
                      headline: e.target.value,
                    }))
                  }
                  onBlur={() => void persistPolicyReport()}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <input
                  placeholder="Target Audience (e.g. Minister, PS, Directors)"
                  value={policyReport.audience}
                  onChange={(e) =>
                    setPolicyReport((p: typeof policyReport) => ({
                      ...p,
                      audience: e.target.value,
                    }))
                  }
                  onBlur={() => void persistPolicyReport()}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <textarea
                  rows={4}
                  placeholder="Key Findings (synthesized from ODK + Power BI / Streamlit)"
                  value={policyReport.keyFindings}
                  onChange={(e) =>
                    setPolicyReport((p: typeof policyReport) => ({
                      ...p,
                      keyFindings: e.target.value,
                    }))
                  }
                  onBlur={() => void persistPolicyReport()}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <textarea
                  rows={4}
                  placeholder="Policy Recommendations & Actionable Mandates"
                  value={policyReport.recommendations}
                  onChange={(e) =>
                    setPolicyReport((p: typeof policyReport) => ({
                      ...p,
                      recommendations: e.target.value,
                    }))
                  }
                  onBlur={() => void persistPolicyReport()}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <textarea
                  rows={2}
                  placeholder="Risks, Data Limitations & Mitigation"
                  value={policyReport.risksAndMitigation}
                  onChange={(e) =>
                    setPolicyReport((p: typeof policyReport) => ({
                      ...p,
                      risksAndMitigation: e.target.value,
                    }))
                  }
                  onBlur={() => void persistPolicyReport()}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white md:col-span-2"
                />
              </div>
            </section>

            <section className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-white">
                  External Analytical Reports & Reader Feedback
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={exportingPdf || reports.length === 0}
                    onClick={() =>
                      handleExportExternalReportPdf(
                        reports,
                        "external-analytical-reports",
                        "External Analytical Reports & Reader Feedback"
                      )
                    }
                    className="rounded-lg border border-emerald-700 bg-emerald-950/80 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/70 disabled:opacity-50"
                  >
                    {exportingPdf ? "Exporting..." : "Export All (PDF)"}
                  </button>
                  <button
                    type="button"
                    disabled={reports.length === 0}
                    onClick={() =>
                      handlePrintExternalReports(
                        reports,
                        "External Analytical Reports & Reader Feedback"
                      )
                    }
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 disabled:opacity-50"
                  >
                    Print All
                  </button>
                </div>
              </div>
              <form
                onSubmit={handleUploadReport}
                className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-950 p-4 md:grid-cols-2"
              >
                <input
                  required
                  placeholder="Report Title"
                  value={reportDraft.title}
                  onChange={(e) =>
                    setReportDraft({ ...reportDraft, title: e.target.value })
                  }
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                />
                <select
                  value={reportDraft.method}
                  onChange={(e) =>
                    setReportDraft({ ...reportDraft, method: e.target.value })
                  }
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                >
                  {METHODOLOGIES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                {reportDraft.method === "Others" && (
                  <input
                    required
                    placeholder="Specify methodology / model"
                    value={reportDraft.customMethod}
                    onChange={(e) =>
                      setReportDraft({ ...reportDraft, customMethod: e.target.value })
                    }
                    className="rounded-lg border border-emerald-700 bg-slate-900 px-3 py-2 text-xs text-white md:col-span-2"
                  />
                )}
                <input
                  placeholder="Tool / Source"
                  value={reportDraft.toolSource}
                  onChange={(e) =>
                    setReportDraft({ ...reportDraft, toolSource: e.target.value })
                  }
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                />
                <input
                  required
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.r,.rmd,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => setReportFile(e.target.files?.[0] || null)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200"
                />
                <textarea
                  rows={2}
                  placeholder="Analytical summary & key findings"
                  value={reportDraft.summary}
                  onChange={(e) =>
                    setReportDraft({ ...reportDraft, summary: e.target.value })
                  }
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white md:col-span-2"
                />
                <div className="flex justify-end md:col-span-2">
                  <button
                    type="submit"
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    Upload Report
                  </button>
                </div>
              </form>

              {reports.map((rep) => {
                const reply = replyDrafts[rep.id] || { author: "", role: "", comment: "" };
                return (
                  <article
                    key={rep.id}
                    className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="rounded-full border border-emerald-800 bg-emerald-950 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                          {rep.method}
                        </span>
                        <h3 className="mt-1 text-sm font-bold text-white">{rep.title}</h3>
                        <p className="text-xs text-slate-400">
                          {rep.toolSource} · {rep.fileName} ({rep.fileSizeKb} KB)
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={exportingPdf}
                          onClick={() =>
                            handleExportExternalReportPdf(
                              [rep],
                              `report-${rep.id}`,
                              rep.title
                            )
                          }
                          className="rounded-lg border border-emerald-700 bg-emerald-950/80 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/70 disabled:opacity-50"
                        >
                          Export PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePrintExternalReports([rep], rep.title)}
                          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800"
                        >
                          Print
                        </button>
                        {rep.previewUrl && (
                          <><a
                            href={rep.previewUrl}
                            download={rep.fileName}
                            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-100"
                          >
                            Download
                          </a><button type="button" onClick={() => handleDeleteReport(rep.id)} className="rounded-lg border border-red-500/40 bg-red-950/50 px-2.5 py-1 text-xs font-semibold text-red-200 hover:bg-red-900/60">Delete</button></>
                        )}
                      </div>
                    </div>
                    {rep.summary && <p className="text-xs text-slate-300">{rep.summary}</p>}
                    <form
                      onSubmit={(e) => handleAddResponse(rep.id, e)}
                      className="grid grid-cols-1 gap-2 sm:grid-cols-6"
                    >
                      <input
                        placeholder="Your name"
                        value={reply.author}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [rep.id]: { ...reply, author: e.target.value },
                          }))
                        }
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white sm:col-span-2"
                      />
                      <input
                        placeholder="Role"
                        value={reply.role}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [rep.id]: { ...reply, role: e.target.value },
                          }))
                        }
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white sm:col-span-2"
                      />
                      <input
                        placeholder="Response..."
                        value={reply.comment}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [rep.id]: { ...reply, comment: e.target.value },
                          }))
                        }
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white sm:col-span-2"
                      />
                      <div className="flex justify-end sm:col-span-6">
                        <button
                          type="submit"
                          className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
                        >
                          Post Response
                        </button>
                      </div>
                    </form>
                    {rep.responses.length > 0 && (
                      <div className="space-y-2 border-t border-slate-800 pt-3">
                        {rep.responses.map((rsp) => (
                          <div
                            key={rsp.id}
                            className="rounded-lg border border-slate-800 bg-slate-900 p-3 text-xs"
                          >
                            <span className="font-bold text-white">{rsp.author}</span>{" "}
                            <span className="text-slate-400">
                              · {rsp.role} · {rsp.createdAt}
                            </span>
                            <p className="mt-1 text-slate-300">{rsp.comment}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </section>
          </>
        )}

        {scope === "departments" && (
          <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase text-sky-400">
                  Departments Scope
                </p>
                <h2 className="text-lg font-bold text-white">
                  TIIU Departmental Analytics Hub
                </h2>
              </div>
              <Link
                href="/"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                Open 10-Module Workspace ↗
              </Link>
            </div>
            <DepartmentsAnalyticsPanel />
          </section>
        )}

        {scope === "parastatals" && (
          <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase text-amber-400">
                  Parastatals Scope
                </p>
                <h2 className="text-lg font-bold text-white">
                  Parastatals Analytics (Pending Dedicated Component)
                </h2>
              </div>
              <Link
                href="/parastatals"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                Open Parastatals Module ↗
              </Link>
            </div>
            <p className="text-xs text-slate-400">
              Dedicated `ParastatalsAnalytics.tsx` will be wired here next.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}






