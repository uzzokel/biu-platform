import { resolveMediaUrl } from "@/lib/fieldExperiencesApi";
import type {
  AdoptionLevel,
  FieldExperience,
  VerificationStatus,
} from "@/types/fieldExperience";

const ADOPTION_LABELS: Record<AdoptionLevel, string> = {
  full: "Full Adoption",
  partial: "Partial Adoption",
  early: "Early Uptake",
  resistance: "Resistance",
};

const STATUS_LABELS: Record<VerificationStatus, string> = {
  draft: "Draft",
  verified: "Verified",
  published: "Published",
};

function escapeHtml(value: string | number | null | undefined): string {
  const amp = String.fromCharCode(38); // &
  const lt = String.fromCharCode(60);  // <
  const gt = String.fromCharCode(62);  // >
  const quot = String.fromCharCode(34); // "
  const apos = String.fromCharCode(39); // '

  return String(value ?? "")
    .replaceAll(amp, `${amp}amp;`)
    .replaceAll(lt, `${amp}lt;`)
    .replaceAll(gt, `${amp}gt;`)
    .replaceAll(quot, `${amp}quot;`)
    .replaceAll(apos, `${amp}#39;`);
}

export function exportFieldExperienceCardPdf(record: FieldExperience) {
  const printWindow = window.open("", "_blank", "width=900,height=700");
  if (!printWindow) {
    window.alert("Pop-up blocked. Please allow pop-ups to export the PDF card.");
    return;
  }

  const adoptionLabel =
    ADOPTION_LABELS[record.adoption_level] ?? record.adoption_level;
  const statusLabel =
    STATUS_LABELS[record.verification_status] ?? record.verification_status;

  const mediaCards =
    record.media && record.media.length > 0
      ? record.media
          .map((m) => {
            const url = escapeHtml(resolveMediaUrl(m.file_path));
            const caption = escapeHtml(
              m.caption || `${m.media_type.toUpperCase()} attachment`
            );
            if (m.media_type === "video") {
              return `
                <div class="media-card">
                  <div class="media-placeholder">Video Evidence: ${caption}</div>
                  <div class="media-caption"><a href="${url}" target="_blank" rel="noreferrer">${url}</a></div>
                </div>
              `;
            }
            return `
              <div class="media-card">
                <img src="${url}" alt="${caption}" />
                <div class="media-caption">${caption}</div>
              </div>
            `;
          })
          .join("")
      : `<p class="muted">No photos or videos attached.</p>`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(record.reference_code)} — Field Experience Card</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #0f172a; margin: 28px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1e3a5f; padding-bottom: 14px; margin-bottom: 18px; }
    .ref { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: #475569; }
    h1 { margin: 4px 0; font-size: 22px; color: #1e3a5f; }
    .meta-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 18px; }
    .meta-box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; background: #f8fafc; }
    .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: #475569; font-weight: 700; }
    .val { font-size: 13px; margin-top: 3px; font-weight: 600; }
    .sections { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; margin-bottom: 20px; }
    .section { border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; }
    .section p { margin: 6px 0 0; font-size: 13px; line-height: 1.5; white-space: pre-wrap; }
    .media-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
    .media-card { border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden; break-inside: avoid; }
    .media-card img { width: 100%; height: 210px; object-fit: cover; display: block; }
    .media-placeholder { padding: 28px 14px; background: #f1f5f9; font-size: 12px; font-weight: 600; text-align: center; }
    .media-caption { padding: 8px 10px; font-size: 11px; color: #334155; word-break: break-all; }
    .muted { color: #64748b; font-size: 12px; }
    @media print { body { margin: 12px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="ref">${escapeHtml(record.reference_code)} · Visit Date: ${escapeHtml(record.visit_date)} · Period: ${escapeHtml(record.reporting_period)}</div>
      <h1>${escapeHtml(record.technology_or_strategy_adopted)}</h1>
      <div class="muted">Officer: ${escapeHtml(record.reporting_officer_id)} · Activity: ${escapeHtml(record.activity_or_module)}</div>
    </div>
    <div class="ref" style="text-align:right;">
      <div><strong>Status:</strong> ${escapeHtml(statusLabel)}</div>
      <div><strong>Adoption:</strong> ${escapeHtml(adoptionLabel)}</div>
    </div>
  </div>

  <div class="meta-grid">
    <div class="meta-box"><div class="label">Location</div><div class="val">${escapeHtml(record.state)}, ${escapeHtml(record.lga)} — ${escapeHtml(record.location)}</div></div>
    <div class="meta-box"><div class="label">Cluster / Cohort</div><div class="val">${escapeHtml(record.cluster)}${record.business_name ? ` · ${escapeHtml(record.business_name)}` : ""}</div></div>
    <div class="meta-box"><div class="label">GPS Coordinates</div><div class="val">${escapeHtml(record.gps || "Not captured")}</div></div>
    <div class="meta-box"><div class="label">Beneficiaries Affected</div><div class="val">${escapeHtml(record.beneficiaries_affected_count.toLocaleString())}</div></div>
    <div class="meta-box" style="grid-column: span 2;"><div class="label">Reach Breakdown</div><div class="val">${escapeHtml(record.reach_breakdown || "—")}</div></div>
  </div>

  <div class="sections">
    <div class="section"><div class="label">Observation Summary</div><p>${escapeHtml(record.observation_summary)}</p></div>
    <div class="section"><div class="label">Business Impact</div><p>${escapeHtml(record.business_impact)}</p></div>
    <div class="section"><div class="label">Operational Challenges</div><p>${escapeHtml(record.operational_challenges || "None reported.")}</p></div>
    <div class="section"><div class="label">Follow-up Action</div><p>${escapeHtml(record.follow_up_action || "None specified.")}</p></div>
  </div>

  <div class="label" style="margin-bottom:8px;">Evidence Media (${record.media?.length ?? 0})</div>
  <div class="media-grid">${mediaCards}</div>

  <script>
    window.addEventListener("load", () => {
      const imgs = Array.from(document.images);
      const done = () => setTimeout(() => window.print(), 200);
      if (imgs.length === 0) return done();
      let loaded = 0;
      const check = () => { if (++loaded >= imgs.length) done(); };
      imgs.forEach((img) => {
        if (img.complete) check();
        else { img.addEventListener("load", check); img.addEventListener("error", check); }
      });
    });
  </script>
</body>
</html>`;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}