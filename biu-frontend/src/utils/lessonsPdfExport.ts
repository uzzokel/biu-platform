import type { LessonCaptureRecord, PolicyReportRecord } from "@/types/lessonsLearned";

function escapeHtml(value: string | undefined | null): string {
  return (value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function openPrintPdf(title: string, bodyHtml: string): void {
  const win = window.open("", "_blank");
  if (!win) return;

  try {
    win.opener = null;
  } catch {
    // Ignore if browser restricts opener assignment
  }

  win.document.open();
  win.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(title)}</title>
    <style>
      body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 28px; font-size: 12px; line-height: 1.45; }
      h1 { font-size: 20px; margin: 0 0 4px; color: #0f3359; }
      .meta { color: #475569; font-size: 11px; margin-bottom: 18px; }
      .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px; margin-bottom: 16px; page-break-inside: avoid; }
      .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: 700; text-transform: uppercase; background: #e2e8f0; }
      .sev-high { background: #fee2e2; color: #991b1b; }
      .sev-medium { background: #fef3c7; color: #92400e; }
      .sev-low { background: #f1f5f9; color: #334155; }
      .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 16px; margin-top: 10px; }
      .label { font-weight: 700; color: #334155; font-size: 10px; text-transform: uppercase; }
      pre { white-space: pre-wrap; font-family: inherit; margin: 2px 0 0; }
      @media print { body { margin: 12px; } }
    </style>
  </head>
  <body>
    <h1>${escapeHtml(title)}</h1>
    <div class="meta">Generated: ${escapeHtml(new Date().toLocaleString())}</div>
    ${bodyHtml}
    <script>
      window.onload = () => { window.focus(); window.print(); };
    </script>
  </body>
</html>`);
  win.document.close();
}

export function exportLessonsRegisterPdf(records: LessonCaptureRecord[]): void {
  const cards = records
    .map(
      (r) => `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>${escapeHtml(r.reference_code)} — ${escapeHtml(r.state)} / ${escapeHtml(r.lga)} (${escapeHtml(r.reporting_period)})</strong>
          <span class="badge sev-${escapeHtml(r.severity)}">Severity: ${escapeHtml(r.severity)}</span>
        </div>
        <div class="grid">
          <div><div class="label">Officer ID</div><pre>${escapeHtml(r.reporting_officer_id)}</pre></div>
          <div><div class="label">Cluster / Location / GPS</div><pre>${escapeHtml(r.cluster)} | ${escapeHtml(r.location)} | ${escapeHtml(r.gps)}</pre></div>
          <div><div class="label">Business Name</div><pre>${escapeHtml(r.business_name || "N/A")}</pre></div>
          <div><div class="label">Key Result Areas (Sectors)</div><pre>${escapeHtml(r.key_result_areas)}</pre></div>
          <div><div class="label">Observed Issues & Insights</div><pre>${escapeHtml(r.observed_issues)}</pre></div>
          <div><div class="label">Root Causes</div><pre>${escapeHtml(r.root_causes)}</pre></div>
          <div><div class="label">Takeaways</div><pre>${escapeHtml(r.takeaways)}</pre></div>
          <div><div class="label">Observation & Engagement Method</div><pre>${escapeHtml(r.observation_method)}</pre></div>
          <div><div class="label">What Worked (Intended)</div><pre>${escapeHtml(r.what_worked)}</pre></div>
          <div><div class="label">What Did Not Work (Unintended)</div><pre>${escapeHtml(r.what_did_not_work)}</pre></div>
          <div><div class="label">Assumed Consequences</div><pre>${escapeHtml(r.assumed_consequences)}</pre></div>
          <div><div class="label">Recommended Action</div><pre>${escapeHtml(r.recommended_action)}</pre></div>
          <div><div class="label">Responsible Party</div><pre>${escapeHtml(r.responsible_party)}</pre></div>
          <div><div class="label">Action Period & Expected Outcome</div><pre>${escapeHtml(r.action_period)} — ${escapeHtml(r.expected_outcome)}</pre></div>
        </div>
      </div>`
    )
    .join("");

  openPrintPdf(
    "BIU Lessons Learned Register",
    cards || "<p>No captured lessons learned to export.</p>"
  );
}

export function exportPolicyReportsPdf(reports: PolicyReportRecord[]): void {
  const cards = reports
    .map(
      (p) => `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>${escapeHtml(p.report_code)} — ${escapeHtml(p.policy_title)}</strong>
          <span class="badge">${escapeHtml(p.status.replaceAll("_", " "))}</span>
        </div>
        <div class="meta" style="margin:6px 0 10px;">Linked Lesson: ${escapeHtml(p.lesson_reference_code)} | Sponsor: ${escapeHtml(p.sponsoring_authority)}</div>
        <div class="grid">
          <div><div class="label">Executive Summary</div><pre>${escapeHtml(p.executive_summary)}</pre></div>
          <div><div class="label">Evidence & Severity Assessment</div><pre>${escapeHtml(p.evidence_and_severity)}</pre></div>
          <div><div class="label">Suggested Resolution Steps</div><pre>${escapeHtml(p.suggested_resolution_steps)}</pre></div>
          <div><div class="label">Policy & Governance Implications</div><pre>${escapeHtml(p.policy_implications)}</pre></div>
          <div style="grid-column:1 / -1;"><div class="label">Resource & Timeline Estimate</div><pre>${escapeHtml(p.resource_and_timeline)}</pre></div>
        </div>
      </div>`
    )
    .join("");

  openPrintPdf(
    "BIU Management & Policy Formulation Reports",
    cards || "<p>No policy reports to export.</p>"
  );
}