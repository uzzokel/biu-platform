"use client";

import { PARASTATALS_REGISTRY, PARASTATAL_BY_CODE, type ParastatalAgency } from "@/types/parastatals";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { KpiYoYChartCard } from "@/components/departments/KpiYoYChartCard";
import PowerBIEmbed from "@/components/bi/PowerBIEmbed";
import StreamlitEmbed from "@/components/bi/StreamlitEmbed";
import { POWERBI_REPORTS } from "@/lib/powerbiConfig";
import { STREAMLIT_APPS } from "@/lib/streamlitConfig";
import {
  odkApi,
  type ExternalReportDto,
  type PolicyReportDto,
} from "@/lib/odkApi";
import { getDepartmentKpis, getParastatalRecords } from "@/services/apiClient";
import type { DepartmentKPI } from "@/types/department";
import type { KpiYoYSeries } from "@/components/departments/KpiYoYChartCard";


const normalizeParastatalCode = (code?: string | null): string => (code ?? "cac").trim().toLowerCase();
export type ParastatalGroup =
  | "Investment & Export Promotion"
  | "Industrial & Sector Development"
  | "Regulation & Standards"
  | "Trade Infrastructure & Exchanges";

export interface FmitiParastatalSpec {
  name: string;
  group: ParastatalGroup;
  mandate: string;
}

const PARASTATAL_DB_ALIASES: Record<string, string> = {
  "Nigerian Investment Promotion Commission (NIPC)": "NIPC",
  "Nigerian Export Promotion Council (NEPC)": "NEPC",
  "Nigeria Export Processing Zones Authority (NEPZA)": "NEPZA",
  "Oil and Gas Free Zones Authority (OGFZA)": "OGFZA",
  "Industrial Training Fund (ITF)": "ITF",
  "National Automotive Design and Development Council (NADDC)": "NADDC",
  "National Sugar Development Council (NSDC)": "NSDC",
  "Small and Medium Enterprises Development Agency of Nigeria (SMEDAN)": "SMEDAN",
  "Bank of Industry (BOI)": "BOI",
  "Corporate Affairs Commission (CAC)": "CAC",
  "Standards Organisation of Nigeria (SON)": "SON",
  "Financial Reporting Council of Nigeria (FRCN)": "FRCN",
  "Federal Produce Inspection Service (FPIS)": "FPIS",
  "Nigeria Commodities Exchange (NCE)": "NCE",
  "Lagos International Trade Fair Complex Management Board (LITFCMB)": "LITFCMB",
  "Tafawa Balewa Square Management Board (TBSMB)": "TBSMB",
  "Overseas Trade Offices": "Overseas Trade Offices",
};

function resolveDbParastatalQuery(name: string): string {
  if (PARASTATAL_DB_ALIASES[name]) return PARASTATAL_DB_ALIASES[name];
  const normalized = normalizeParastatalCode(name);
  const matched =
    PARASTATALS_REGISTRY.find(
      (a) =>
        a.name.toLowerCase() === name.trim().toLowerCase() ||
        a.code.toLowerCase() === normalized
    ) ?? PARASTATAL_BY_CODE[normalized];
  return matched ? matched.code.toUpperCase() : name;
}

export const FMITI_PARASTATALS: FmitiParastatalSpec[] = PARASTATALS_REGISTRY.map((agency) => {
  const code = normalizeParastatalCode(agency.code);
  const groupByCategory: Record<string, ParastatalGroup> = {
    "Investment & Enterprise Promotion": "Investment & Export Promotion",
    "Trade, Export & Free Zone Regulations": "Investment & Export Promotion",
    "Industrial Training & Capacity Building": "Industrial & Sector Development",
    "Business Regulation, Standards & Compliance": "Regulation & Standards",
    "Infrastructure Management": "Trade Infrastructure & Exchanges",
  };
  const mandates: Record<string, string> = {
    cac: "Corporate registration, beneficial ownership disclosures, and statutory business compliance.",
    boi: "Development finance, industrial credit lines, and enterprise expansion support.",
    smedan: "MSME development, entrepreneurship clusters, and sub-national enterprise support.",
    nepc: "Non-oil export promotion, market access, and exporter readiness programs.",
    son: "Product standards, conformity assessment, and quality assurance.",
    nipc: "Investment facilitation, policy advocacy, and foreign/domestic capital tracking.",
    nepza: "Special economic zones and export processing zone administration.",
    ogfza: "Oil and gas free zone licensing, infrastructure, and regulatory oversight.",
    nce: "Commodities trading infrastructure, warehousing, and price discovery.",
    frcn: "Financial reporting, auditing standards, and corporate governance oversight.",
    cld: "Commercial law administration and intellectual property registry services.",
    itf: "Technical skills acquisition, industrial attachments, and workforce capacity building.",
    nsdc: "Sugar value-chain development, backward integration, and cane processing.",
    naddc: "Automotive industrial policy, local assembly standards, and EV readiness.",
    litfcmb: "Trade fair complex management, exhibition infrastructure, and commercial events.",
    tbsmb: "National monument and event complex operations and asset stewardship.",
  };
  return {
    code,
    name: agency.name,
    icon: agency.icon,
    group: groupByCategory[agency.category] ?? "Regulation & Standards",
    mandate: mandates[code] ?? `${agency.name} statutory mandate and operational delivery.`,
  };
});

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

type ReaderResponse = {
  id: string;
  author: string;
  role: string;
  comment: string;
  createdAt: string;
};

type ExternalReportItem = {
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
};

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function resolveCustomConfigKey(
  config: Record<string, unknown>,
  entityName: string
): string | null {
  const slug = toSlug(entityName);
  const candidates = [`parastatal_${slug}`, `agency_${slug}`, slug];
  for (const key of candidates) {
    if (key === "odk") continue;
    const entry = config[key];
    if (typeof entry === "string" && entry.trim()) return key;
    if (entry && typeof entry === "object") {
      const rec = entry as Record<string, unknown>;
      const url = rec.url ?? rec.embedUrl ?? rec.embed_url ?? rec.src;
      if (typeof url === "string" && url.trim()) return key;
    }
  }
  return null;
}

function rowRecord(row: DepartmentKPI): Record<string, unknown> {
  return row as unknown as Record<string, unknown>;
}

function getResultArea(row: DepartmentKPI): string {
  const rec = rowRecord(row);
  const raw =
    rec.result_area ??
    rec.resultArea ??
    rec.result_area_title ??
    rec.strategic_objective ??
    rec.pillar;
  return typeof raw === "string" && raw.trim() ? raw.trim() : "";
}

function getPeriodLabel(row: DepartmentKPI): string {
  const rec = rowRecord(row);
  const raw = rec.period ?? rec.reporting_period ?? rec.year ?? rec.id;
  return String(raw ?? "").trim();
}

function getNumericField(
  row: DepartmentKPI,
  keys: string[],
  fallback = 0
): number {
  const rec = rowRecord(row);
  for (const k of keys) {
    const val = rec[k];
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (
      typeof val === "string" &&
      val.trim() !== "" &&
      Number.isFinite(Number(val))
    ) {
      return Number(val);
    }
  }
  return fallback;
}

function getAchievedValue(row: DepartmentKPI): number {
  return getNumericField(
    row,
    [
      "achieved",
      "achieved_value",
      "actual",
      "actual_value",
      "current_value",
      "current",
      "value",
    ],
    0
  );
}

function getTargetValue(row: DepartmentKPI): number {
  return getNumericField(
    row,
    ["target", "target_value", "goal", "planned", "planned_value"],
    0
  );
}

function getBaselineValue(row: DepartmentKPI): number {
  return getNumericField(
    row,
    ["baseline", "baseline_value", "initial_value"],
    0
  );
}

function getUnitField(row: DepartmentKPI): string {
  const rec = rowRecord(row);
  const raw = rec.unit ?? rec.metric_unit ?? rec.uom;
  return typeof raw === "string" ? raw : "";
}

function computeAchievementRate(row: DepartmentKPI): number | null {
  const rec = rowRecord(row);
  const achievedRaw =
    rec.achieved ??
    rec.achieved_value ??
    rec.actual ??
    rec.actual_value ??
    rec.current_value ??
    rec.current ??
    rec.value;
  const targetRaw =
    rec.target ??
    rec.target_value ??
    rec.goal ??
    rec.planned ??
    rec.planned_value;
  if (
    achievedRaw === undefined ||
    achievedRaw === null ||
    achievedRaw === "" ||
    targetRaw === undefined ||
    targetRaw === null ||
    targetRaw === ""
  ) {
    return null;
  }
  const achieved = Number(achievedRaw);
  const target = Number(targetRaw);
  const baseline = getBaselineValue(row);
  if (!Number.isFinite(achieved) || !Number.isFinite(target)) return null;
  if (target === baseline) return achieved >= target ? 100 : 0;
  return ((achieved - baseline) / (target - baseline)) * 100;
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
    isImage: /\.(png|jpe?g|gif|webp)$/i.test(d.file_name),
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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function printElementAsPdf(el: HTMLElement | null, docTitle: string) {
  if (!el) {
    window.print();
    return;
  }
  const prevTitle = document.title;
  document.title = docTitle;

  const printWin = window.open("", "_blank", "width=1024,height=768");
  if (!printWin) {
    window.print();
    document.title = prevTitle;
    return;
  }

  const clone = el.cloneNode(true) as HTMLElement;
  clone.querySelectorAll(".no-print").forEach((node) => node.remove());

  clone.querySelectorAll("textarea").forEach((ta) => {
    const src = ta as HTMLTextAreaElement;
    const block = document.createElement("div");
    block.className = "print-field-block";
    block.textContent = src.value || "—";
    ta.replaceWith(block);
  });

  clone.querySelectorAll("input, select").forEach((ctrl) => {
    const elCtrl = ctrl as HTMLInputElement | HTMLSelectElement;
    if (elCtrl instanceof HTMLInputElement && elCtrl.type === "file") {
      ctrl.remove();
      return;
    }
    const val =
      elCtrl instanceof HTMLSelectElement
        ? elCtrl.options[elCtrl.selectedIndex]?.text ?? elCtrl.value
        : elCtrl.value;
    const line = document.createElement("div");
    line.className = "print-field-line";
    line.textContent = val || "—";
    ctrl.replaceWith(line);
  });

  const styles = Array.from(
    document.querySelectorAll('link[rel="stylesheet"], style')
  )
    .map((node) => node.outerHTML)
    .join("\n");

  const safeTitle = escapeHtml(docTitle);
  printWin.document.open();
  printWin.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${safeTitle}</title>
    ${styles}
    <style>
      @page { size: A4; margin: 14mm; }
      body { background: #ffffff !important; color: #0f172a !important; padding: 16px; }
      section, div { background: transparent !important; border-color: #cbd5e1 !important; color: #0f172a !important; }
      h1, h2, h3, h4, h5, p, span, label { color: #0f172a !important; }
      .print-field-line {
        padding: 6px 0;
        border-bottom: 1px solid #cbd5e1;
        font-size: 13px;
        font-weight: 500;
      }
      .print-field-block {
        white-space: pre-wrap;
        line-height: 1.55;
        font-size: 12.5px;
        padding: 10px 12px;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        background: #f8fafc !important;
      }
      .no-print { display: none !important; }
      svg { max-width: 100% !important; height: auto !important; }
    </style>
  </head>
  <body>${clone.outerHTML}</body>
</html>`);
  printWin.document.close();

  printWin.focus();
  setTimeout(() => {
    printWin.print();
    printWin.close();
    document.title = prevTitle;
  }, 300);
}

export default function ParastatalsAnalyticsPanel() {
  const [selectedName, setSelectedName] = useState<string>(
    FMITI_PARASTATALS[0].name
  );
  const [rows, setRows] = useState<DepartmentKPI[]>([]);
  const [loadingKpis, setLoadingKpis] = useState<boolean>(false);
  const [kpiError, setKpiError] = useState<string | null>(null);
  const [selectedKpiTitle, setSelectedKpiTitle] = useState<string>("");

  const kpiPrintRef = useRef<HTMLDivElement | null>(null);
  const policyPrintRef = useRef<HTMLDivElement | null>(null);

  const [biView, setBiView] = useState<"none" | "powerbi" | "streamlit">("none");

  const handleAgencyChange = (nextName: string) => {
    setSelectedName(nextName);
    setRows([]);
    setSelectedKpiTitle("");
    setKpiError(null);
    setLoadingKpis(true);
    setBiView("none");
  };

  const [policyReportId, setPolicyReportId] = useState<string | undefined>(
    undefined
  );
  const [policyStatus, setPolicyStatus] = useState<string | null>(null);
  const [policyReport, setPolicyReport] = useState({
    headline: "",
    audience: "Honourable Minister / Permanent Secretary",
    keyFindings: "",
    recommendations: "",
    risksAndMitigation: "",
  });

  const [reports, setReports] = useState<ExternalReportItem[]>([]);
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

  const activeSpec = useMemo(
    () =>
      FMITI_PARASTATALS.find((d) => d.name === selectedName) ??
      FMITI_PARASTATALS[0],
    [selectedName]
  );

  useEffect(() => {
    let active = true;
    const expectedLabels = new Set(
      [selectedName, resolveDbParastatalQuery(selectedName)]
        .filter((v): v is string => Boolean(v))
        .map((v) => v.trim().toLowerCase())
    );

    (async () => {
      try {
        const data = await getDepartmentKpis({
          departmentName: resolveDbParastatalQuery(selectedName),
        });
        if (!active) return;

        const cleanRows = Array.isArray(data) ? data : [];
        const scopedRows = cleanRows.filter((r) => {
          const rec = rowRecord(r);
          const deptField = String(
            rec.department_name ?? rec.department ?? rec.dept_name ?? ""
          )
            .trim()
            .toLowerCase();
          if (!deptField) return true;
          return expectedLabels.has(deptField);
        });

        let finalRows = scopedRows;
        if (finalRows.length === 0) {
          const fallbackQuery = resolveDbParastatalQuery(selectedName);
          const parenMatch = fallbackQuery.match(/\(([^)]+)\)/);
          const fallbackCode = String(parenMatch?.[1] ?? fallbackQuery ?? "").trim().toLowerCase();
          const parastatalRows = await getParastatalRecords({
            parastatal: fallbackCode || fallbackQuery,
          }).catch(() => []);
          if (!active) return;
          if (Array.isArray(parastatalRows) && parastatalRows.length > 0) {
            finalRows = parastatalRows.map((row) =>
              normalizeParastatalRecordToKpiRow(row as unknown as Record<string, unknown>)
            ) as unknown as typeof scopedRows;
          }
        }

        setRows(finalRows);
        const titles = Array.from(
          new Set(
            finalRows.map((r) => getRowKpiTitle(r) || "Recorded KPI").filter(Boolean)
          )
        );
        setSelectedKpiTitle(titles[0] ?? "");
      } catch (err) {
        if (!active) return;
        setRows([]);
        setSelectedKpiTitle("");
        setKpiError(
          err instanceof Error
            ? err.message
            : "Failed to load parastatal KPIs from database."
        );
      } finally {
        if (active) setLoadingKpis(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [selectedName]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [repRows, pol] = await Promise.all([
          odkApi.listExternalReports("parastatals").catch(() => []),
          odkApi.getPolicyReport("parastatals").catch(() => null),
        ]);
        if (!active) return;
        setReports(repRows.map(mapReportDto));
        if (pol) {
          setPolicyReportId(pol.id);
          setPolicyReport({
            headline: pol.headline || "",
            audience:
              pol.audience || "Honourable Minister / Permanent Secretary",
            keyFindings: pol.key_findings || "",
            recommendations: pol.recommendations || "",
            risksAndMitigation: pol.risks_and_mitigation || "",
          });
        }
      } catch {
        // Non-blocking
      }
    })();
    return () => {
      active = false;
    };
  }, []);
const normalizeParastatalRecordToKpiRow = (rec: Record<string, unknown>) => {
  const kpiTitle = String(
    rec.kpi_title ?? rec.objective ?? rec.key_result_area ?? rec.company_name ?? "Recorded KPI"
  ).trim();
  const areaOfFocus = String(rec.key_result_area ?? rec.sector ?? "").trim();
  const period = String(rec.reporting_period ?? rec.record_year ?? "").trim();
  return {
    ...(rec as object),
    department_name: String(rec.parastatal_code ?? rec.company_name ?? ""),
    kpi_title: kpiTitle,
    area_of_focus: areaOfFocus,
    result_area: areaOfFocus,
    reporting_period: period,
    baseline_value: Number(rec.baseline_value ?? 0),
    target_value: Number(rec.target_value ?? 0),
    achieved_value: Number(rec.achieved_value ?? 0),
    achievement_rate: Number(rec.achievement_rate ?? 0),
    narrative: String(rec.narrative ?? ""),
  } as unknown as (typeof window extends never ? never : Record<string, unknown>);
};

const getRowKpiTitle = (row: unknown): string => {
  const rec =
    row && typeof row === "object"
      ? (row as Record<string, unknown>)
      : rowRecord(row as never);
  const raw =
    rec.kpi_title ??
    rec.title ??
    rec.kpi_name ??
    rec.metric_name ??
    rec.objective ??
    rec.kra ??
    "";
  return String(raw).trim();
};



  const kpiOptions = useMemo(() => {
    const map = new Map<
      string,
      { title: string; resultArea: string; count: number }
    >();
    for (const r of rows) {
      const title = getRowKpiTitle(r) || "Recorded KPI";
      const resultArea = getResultArea(r);
      const current = map.get(title);
      if (current) {
        current.count += 1;
      } else {
        map.set(title, { title, resultArea, count: 1 });
      }
    }
    return Array.from(map.values());
  }, [rows]);

  const selectedKpiRows = useMemo(() => {
    if (!selectedKpiTitle) return [];
    return rows
      .filter((r) => (getRowKpiTitle(r) || "Recorded KPI") === selectedKpiTitle)
      .slice()
      .sort((a, b) => getPeriodLabel(a).localeCompare(getPeriodLabel(b)));
  }, [rows, selectedKpiTitle]);

  const hasKpiAnalysis = selectedKpiRows.length > 0;

  const customPowerBiKey = useMemo(() => {
    if (!hasKpiAnalysis) return null;
    return resolveCustomConfigKey(
      POWERBI_REPORTS as Record<string, unknown>,
      selectedName
    );
  }, [hasKpiAnalysis, selectedName]);

  const customStreamlitKey = useMemo(() => {
    if (!hasKpiAnalysis) return null;
    return resolveCustomConfigKey(
      STREAMLIT_APPS as Record<string, unknown>,
      selectedName
    );
  }, [hasKpiAnalysis, selectedName]);

  const activeResultArea = useMemo(() => {
    if (!hasKpiAnalysis) return "";
    return getResultArea(selectedKpiRows[selectedKpiRows.length - 1]);
  }, [hasKpiAnalysis, selectedKpiRows]);

  const yoySeries: KpiYoYSeries | null = useMemo(() => {
    if (!selectedKpiTitle || !hasKpiAnalysis) return null;
    const points = selectedKpiRows.map((r, idx) => {
      const rate = computeAchievementRate(r);
      const prevRate =
        idx > 0 ? computeAchievementRate(selectedKpiRows[idx - 1]) : null;
      const yoyDelta =
        rate !== null && prevRate !== null
          ? Number((rate - prevRate).toFixed(1))
          : null;
      return {
        period: getPeriodLabel(r) || `Entry ${idx + 1}`,
        achieved: getAchievedValue(r),
        target: getTargetValue(r),
        achievement_rate: rate !== null ? Number(rate.toFixed(1)) : 0,
        yoy_delta_pct: yoyDelta,
      };
    });
    const latest = points[points.length - 1];
    return {
      kpi_title: selectedKpiTitle,
      unit: getUnitField(selectedKpiRows[selectedKpiRows.length - 1]),
      latest_achievement_rate: latest?.achievement_rate ?? 0,
      yoy_delta_pct: latest?.yoy_delta_pct ?? null,
      points,
    };
  }, [selectedKpiTitle, hasKpiAnalysis, selectedKpiRows]);

  function handleDraftPolicyFromKpi() {
    const yoyLines = selectedKpiRows
      .map((r) => {
        const rate = computeAchievementRate(r);
        const rateStr = rate !== null ? `${rate.toFixed(1)}%` : "N/A";
        return `- ${getPeriodLabel(r)}: Achieved ${getAchievedValue(r)} / Target ${getTargetValue(r)} (Baseline ${getBaselineValue(r)}, Rate ${rateStr})`;
      })
      .join("\n");

    setPolicyReport((prev) => ({
      ...prev,
      headline:
        prev.headline ||
        `${activeSpec.name} — ${selectedKpiTitle || "KPI"} Policy Brief`,
      keyFindings: [
        `Agency Mandate: ${activeSpec.mandate}`,
        activeResultArea ? `Result Area: ${activeResultArea}` : "",
        selectedKpiTitle ? `KPI: ${selectedKpiTitle}` : "",
        yoyLines ? `Year-on-Year Records:\n${yoyLines}` : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
      recommendations:
        prev.recommendations ||
        "1. Anchor budgetary releases to verified milestone targets under the active Result Area.\n2. Address year-on-year variances with agency-specific operational controls.",
    }));
    setPolicyStatus("Drafted from selected parastatal & KPI records.");
  }

  async function handleSavePolicyReport() {
    setPolicyStatus("Saving...");
    try {
      const saved: PolicyReportDto = await odkApi.savePolicyReport({
        id: policyReportId,
        scope: "parastatals",
        survey_id: null,
        headline: policyReport.headline || `${activeSpec.name} Policy Brief`,
        audience: policyReport.audience,
        key_findings: policyReport.keyFindings,
        recommendations: policyReport.recommendations,
        risks_and_mitigation: policyReport.risksAndMitigation,
      });
      setPolicyReportId(saved.id);
      setPolicyStatus("Saved to backend.");
    } catch {
      setPolicyStatus("Saved locally (backend unavailable).");
    }
  }

  async function handleDeleteReport(reportId: string) {
    try {
      const api = odkApi as unknown as {
        deleteExternalReport?: (id: string) => Promise<void>;
      };
      if (typeof api.deleteExternalReport === "function") {
        await api.deleteExternalReport(reportId);
      }
      setReports((prev) => prev.filter((item) => item.id !== reportId));
    } catch {
      setKpiError("Failed to delete external report.");
    }
  }

  async function handleUploadReport(e: React.FormEvent) {
    e.preventDefault();
    if (!reportDraft.title.trim() || !reportFile) return;
    const method =
      reportDraft.method === "Others"
        ? reportDraft.customMethod.trim() || "Others"
        : reportDraft.method;

    try {
      const formData = new FormData();
      formData.append("scope", "parastatals");
      formData.append("title", reportDraft.title.trim());
      formData.append("method", method);
      formData.append(
        "tool_source",
        reportDraft.toolSource.trim() || "R / Excel / PDF"
      );
      formData.append("summary", reportDraft.summary.trim());
      formData.append("file", reportFile);
      const created = await odkApi.uploadExternalReport(formData);
      setReports((prev) => [mapReportDto(created), ...prev]);
      setReportDraft({
        title: "",
        method: METHODOLOGIES[0],
        customMethod: "",
        toolSource: "R / Excel / PDF",
        summary: "",
      });
      setReportFile(null);
    } catch {
      setKpiError("Failed to upload external report.");
    }
  }

  async function handleAddReply(reportId: string) {
    const draft = replyDrafts[reportId];
    if (!draft?.author?.trim() || !draft?.comment?.trim()) return;
    try {
      const createdReply = await odkApi.addReportResponse(reportId, {
        author: draft.author.trim(),
        role: draft.role.trim() || "Reviewer",
        comment: draft.comment.trim(),
      });
      setReports((prev) =>
        prev.map((r) =>
          r.id === reportId
            ? {
                ...r,
                responses: [
                  ...r.responses,
                  {
                    id: createdReply.id,
                    author: createdReply.author,
                    role: createdReply.role,
                    comment: createdReply.comment,
                    createdAt: (createdReply.created_at || "").slice(0, 10),
                  },
                ],
              }
            : r
        )
      );
      setReplyDrafts((prev) => ({
        ...prev,
        [reportId]: { author: "", role: "Reviewer", comment: "" },
      }));
    } catch {
      setKpiError("Failed to post reader feedback.");
    }
  }

  const groupedParastatals = useMemo(() => {
    const order: ParastatalGroup[] = [
      "Investment & Export Promotion",
      "Industrial & Sector Development",
      "Regulation & Standards",
      "Trade Infrastructure & Exchanges",
    ];
    return order.map((group) => ({
      group,
      items: FMITI_PARASTATALS.filter((d) => d.group === group),
    }));
  }, []);

  return (
    <div className="space-y-6 text-slate-100">
      <section className="rounded-2xl border border-slate-800 bg-slate-950/80 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              FMITI Parastatals & Agencies Register (DB-Linked)
            </p>
            <h3 className="text-lg font-bold text-white">{activeSpec.name}</h3>
            <p className="text-xs text-slate-400 max-w-3xl">
              {activeSpec.mandate}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setBiView((v) => (v === "powerbi" ? "none" : "powerbi"))
              }
              className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                biView === "powerbi"
                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                  : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
              }`}
            >
              {biView === "powerbi" ? "Hide Power BI" : "Open Power BI"}
            </button>
            <button
              type="button"
              onClick={() =>
                setBiView((v) => (v === "streamlit" ? "none" : "streamlit"))
              }
              className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                biView === "streamlit"
                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                  : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
              }`}
            >
              {biView === "streamlit" ? "Hide Streamlit" : "Open Streamlit"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-800/80">
          <div>
            <label
              htmlFor="fmiti-parastatal-select"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5"
            >
              Select FMITI Parastatal / Agency
            </label>
            <select
              id="fmiti-parastatal-select"
              value={selectedName}
              onChange={(e) => handleAgencyChange(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
            >
              {groupedParastatals.map(({ group, items }) => (
                <optgroup key={group} label={group}>
                  {items.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          {kpiOptions.length > 0 && (
            <div>
              <label
                htmlFor="fmiti-parastatal-kpi-select"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5"
              >
                Agency KPI (10-Module DB)
              </label>
              <select
                id="fmiti-parastatal-kpi-select"
                value={selectedKpiTitle}
                onChange={(e) => setSelectedKpiTitle(e.target.value)}
                disabled={loadingKpis}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white disabled:opacity-50 focus:border-emerald-400 focus:outline-none"
              >
                {kpiOptions.map((opt) => (
                  <option key={opt.title} value={opt.title}>
                    {opt.title}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {biView === "powerbi" && (
          <div className="pt-3 border-t border-slate-800 space-y-2">
            {customPowerBiKey && hasKpiAnalysis ? (
              <PowerBIEmbed reportKey={customPowerBiKey} />
            ) : (
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-xs text-slate-400">
                No streaming Power BI report configured for {activeSpec.name}.
              </div>
            )}
          </div>
        )}
        {biView === "streamlit" && (
          <div className="pt-3 border-t border-slate-800 space-y-2">
            {customStreamlitKey && hasKpiAnalysis ? (
              <StreamlitEmbed appKey={customStreamlitKey} />
            ) : (
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-xs text-slate-400">
                No streaming Streamlit app configured for {activeSpec.name}.
              </div>
            )}
          </div>
        )}
      </section>

      {kpiError && (
        <div className="rounded-xl border border-red-500/40 bg-red-950/50 p-4 text-xs text-red-200">
          {kpiError}
        </div>
      )}

      {hasKpiAnalysis && yoySeries && (
        <section
          ref={kpiPrintRef}
          className="rounded-2xl border border-slate-800 bg-slate-950/80 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              {activeResultArea && (
                <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                  Result Area: {activeResultArea}
                </p>
              )}
              <h4 className="text-base font-bold text-white">
                {selectedKpiTitle}
              </h4>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono text-slate-400">
                {selectedKpiRows.length} YoY record(s)
              </span>
              <button
                type="button"
                onClick={() =>
                  printElementAsPdf(
                    kpiPrintRef.current,
                    `${activeSpec.name} - ${selectedKpiTitle} Analytics`
                  )
                }
                className="no-print rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                Export / Print PDF
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
            <div className="lg:col-span-2">
              <KpiYoYChartCard series={yoySeries} />
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
              <h5 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Year-on-Year Breakdown
              </h5>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {selectedKpiRows.map((r, idx) => {
                  const rate = computeAchievementRate(r);
                  return (
                    <div
                      key={r.id ?? `${getPeriodLabel(r)}-${idx}`}
                      className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between font-semibold text-white">
                        <span>{getPeriodLabel(r) || `Period ${idx + 1}`}</span>
                        <span className="font-mono text-emerald-400">
                          {rate !== null ? `${rate.toFixed(1)}%` : "—"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-slate-400 font-mono">
                        <span>Achieved: {getAchievedValue(r)}</span>
                        <span>Target: {getTargetValue(r)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      <section
        ref={policyPrintRef}
        className="rounded-2xl border border-slate-800 bg-slate-950/80 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              Policy Brief
            </p>
            <h4 className="text-base font-bold text-white">
              Draft & Generate Policy Report from Analysis
            </h4>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDraftPolicyFromKpi}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              Draft from Selected KPI
            </button>
            <button
              type="button"
              onClick={handleSavePolicyReport}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Save Policy Report
            </button>
            <button
              type="button"
              onClick={() =>
                printElementAsPdf(
                  policyPrintRef.current,
                  `${activeSpec.name} - Policy Report`
                )
              }
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              Export / Print PDF
            </button>
          </div>
        </div>

        {policyStatus && (
          <p className="text-xs text-emerald-400">{policyStatus}</p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Policy Heading
            </label>
            <input
              type="text"
              value={policyReport.headline}
              onChange={(e) =>
                setPolicyReport((p) => ({ ...p, headline: e.target.value }))
              }
              placeholder="Policy brief title..."
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Target Audience
            </label>
            <input
              type="text"
              value={policyReport.audience}
              onChange={(e) =>
                setPolicyReport((p) => ({ ...p, audience: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Key Findings
            </label>
            <textarea
              rows={5}
              value={policyReport.keyFindings}
              onChange={(e) =>
                setPolicyReport((p) => ({ ...p, keyFindings: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Recommendations
            </label>
            <textarea
              rows={5}
              value={policyReport.recommendations}
              onChange={(e) =>
                setPolicyReport((p) => ({
                  ...p,
                  recommendations: e.target.value,
                }))
              }
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Risks & Mitigation
            </label>
            <textarea
              rows={5}
              value={policyReport.risksAndMitigation}
              onChange={(e) =>
                setPolicyReport((p) => ({
                  ...p,
                  risksAndMitigation: e.target.value,
                }))
              }
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-950/80 p-5 space-y-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
            Repository & Peer Review
          </p>
          <h4 className="text-base font-bold text-white">
            External Analytical Reports & Reader Feedback
          </h4>
        </div>

        <form
          onSubmit={handleUploadReport}
          className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              value={reportDraft.title}
              onChange={(e) =>
                setReportDraft((d) => ({ ...d, title: e.target.value }))
              }
              placeholder="Report title..."
              required
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <select
              value={reportDraft.method}
              onChange={(e) =>
                setReportDraft((d) => ({ ...d, method: e.target.value }))
              }
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              {METHODOLOGIES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={reportDraft.toolSource}
              onChange={(e) =>
                setReportDraft((d) => ({ ...d, toolSource: e.target.value }))
              }
              placeholder="Tool source (e.g. R / Excel / PDF)"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          </div>

          {reportDraft.method === "Others" && (
            <input
              type="text"
              value={reportDraft.customMethod}
              onChange={(e) =>
                setReportDraft((d) => ({ ...d, customMethod: e.target.value }))
              }
              placeholder="Specify methodology..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          )}

          <textarea
            rows={2}
            value={reportDraft.summary}
            onChange={(e) =>
              setReportDraft((d) => ({ ...d, summary: e.target.value }))
            }
            placeholder="Brief executive summary..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="file"
              onChange={(e) => setReportFile(e.target.files?.[0] ?? null)}
              required
              className="text-xs text-slate-300"
            />
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Upload Report
            </button>
          </div>
        </form>

        <div className="space-y-3">
          {reports.length === 0 ? (
            <p className="text-xs text-slate-400">
              No external analytical reports uploaded for parastatals yet.
            </p>
          ) : (
            reports.map((rep) => {
              const reply = replyDrafts[rep.id] ?? {
                author: "",
                role: "Reviewer",
                comment: "",
              };
              return (
                <div
                  key={rep.id}
                  className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h5 className="text-sm font-semibold text-white">
                        {rep.title}
                      </h5>
                      <p className="text-[11px] text-slate-400">
                        {rep.method} · {rep.toolSource} · {rep.fileName} (
                        {rep.fileSizeKb} KB)
                        {rep.uploadedAt ? ` · ${rep.uploadedAt}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {rep.previewUrl && (
                        <a
                          href={rep.previewUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-emerald-300 hover:bg-slate-800"
                        >
                          Download
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteReport(rep.id)}
                        className="rounded-lg border border-red-500/40 bg-red-950/50 px-2.5 py-1 text-xs font-semibold text-red-200 hover:bg-red-900/60"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  {rep.summary && (
                    <p className="text-xs text-slate-300">{rep.summary}</p>
                  )}

                  {rep.responses.length > 0 && (
                    <div className="space-y-1.5 border-t border-slate-800 pt-2">
                      {rep.responses.map((fb) => (
                        <div
                          key={fb.id}
                          className="rounded-lg bg-slate-950/70 px-3 py-2 text-xs"
                        >
                          <span className="font-semibold text-white">
                            {fb.author}
                          </span>{" "}
                          <span className="text-slate-400">({fb.role})</span>
                          {fb.createdAt ? (
                            <span className="text-slate-500">
                              {" "}
                              · {fb.createdAt}
                            </span>
                          ) : null}
                          <p className="text-slate-300 mt-0.5">{fb.comment}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-2 pt-1">
                    <input
                      type="text"
                      value={reply.author}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [rep.id]: { ...reply, author: e.target.value },
                        }))
                      }
                      placeholder="Reviewer name"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={reply.role}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [rep.id]: { ...reply, role: e.target.value },
                        }))
                      }
                      placeholder="Role"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={reply.comment}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [rep.id]: { ...reply, comment: e.target.value },
                        }))
                      }
                      placeholder="Add reader feedback..."
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddReply(rep.id)}
                      className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
                    >
                      Post Feedback
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}

