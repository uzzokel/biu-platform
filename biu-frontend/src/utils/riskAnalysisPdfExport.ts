import type { RiskEntryRecord } from "@/types/riskAnalysis";

function escapeHtml(value: string): string {
  const amp = String.fromCharCode(38);
  return value
    .replace(/&/g, `${amp}amp;`)
    .replace(/</g, `${amp}lt;`)
    .replace(/>/g, `${amp}gt;`)
    .replace(/"/g, `${amp}quot;`);
}

function severityColor(severity: string): { bg: string; fg: string } {
  if (severity === "red") return { bg: "#fee2e2", fg: "#991b1b" };
  if (severity === "amber") return { bg: "#fef3c7", fg: "#92400e" };
  return { bg: "#dcfce7", fg: "#166534" };
}

export function exportRiskAnalysisPdf(entries: RiskEntryRecord[]): void {
  const win = window.open("", "_blank", "width=1080,height=780");
  if (!win) {
    alert("Popup blocked. Please allow popups for this site to export PDF.");
    return;
  }

  const rows = entries
    .map((r) => {
      const badge = severityColor(r.severity);
      const residualText =
        r.residual_score !== null && r.residual_severity
          ? `${r.residual_score}/25 (${r.residual_severity.toUpperCase()})`
          : "—";

      return `
        <section style="border:1px solid #cbd5e1;border-radius:10px;padding:14px;margin-bottom:14px;page-break-inside:avoid;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
            <div>
              <div style="font-family:monospace;font-size:12px;color:#475569;">${escapeHtml(r.risk_code)} · ${escapeHtml(r.reporting_period)} · ${escapeHtml(r.category.toUpperCase())}</div>
              <h2 style="margin:4px 0;font-size:16px;color:#0f172a;">${escapeHtml(r.risk_title)}</h2>
              <div style="font-size:12px;color:#334155;">${escapeHtml(r.state)} / ${escapeHtml(r.lga)} · ${escapeHtml(r.cluster)}${r.location ? ` · ${escapeHtml(r.location)}` : ""} · KRA: ${escapeHtml(r.key_result_areas)}</div>
            </div>
            <div style="text-align:right;white-space:nowrap;">
              <span style="display:inline-block;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:700;background:${badge.bg};color:${badge.fg};">
                ${escapeHtml(r.severity.toUpperCase())} · ${r.risk_score}/25 (${r.probability}×${r.impact})
              </span>
              <div style="font-size:11px;color:#475569;margin-top:4px;text-transform:uppercase;">Status: ${escapeHtml(r.status)}</div>
            </div>
          </div>
          <p style="font-size:13px;margin:8px 0 4px;"><strong>Description:</strong> ${escapeHtml(r.risk_description)}</p>
          <p style="font-size:13px;margin:4px 0;"><strong>Strategy:</strong> ${escapeHtml(r.mitigation_strategy.toUpperCase())}${r.third_party_owner ? ` (Third Party: ${escapeHtml(r.third_party_owner)})` : ""} — ${escapeHtml(r.mitigation_actions)}</p>
          <div style="font-size:12px;color:#334155;margin-top:6px;">
            <strong>Owner:</strong> ${escapeHtml(r.risk_owner)} · <strong>Officer:</strong> ${escapeHtml(r.reporting_officer_id)} · <strong>Review Date:</strong> ${escapeHtml(r.review_date || "—")} · <strong>Residual:</strong> ${escapeHtml(residualText)}
          </div>
        </section>
      `;
    })
    .join("");

  win.document.open();
  win.document.write(`
    <!doctype html>
    <html>
      <head>
        <title>Risk Analysis Register</title>
        <style>
          body { font-family: system-ui, -apple-system, sans-serif; margin: 24px; color: #0f172a; }
          h1 { margin: 0 0 4px; font-size: 22px; }
          .meta { color: #64748b; font-size: 12px; margin-bottom: 18px; }
        </style>
      </head>
      <body>
        <h1>Risk Analysis Register (5×5 RAG Matrix)</h1>
        <div class="meta">Exported ${escapeHtml(new Date().toLocaleString())} · ${entries.length} risk(s)</div>
        ${rows || "<p>No risk entries to export.</p>"}
        <script>
          window.addEventListener("load", () => {
            window.focus();
            setTimeout(() => window.print(), 150);
          });
        </script>
      </body>
    </html>
  `);
  win.document.close();
}