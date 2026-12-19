import type { SuccessStoryRecord } from "@/types/successStories";
import { resolveUploadUrl } from "@/services/successStoriesApi";

function escapeHtml(value: string): string {
  const amp = String.fromCharCode(38);
  return value
    .replace(/&/g, `${amp}amp;`)
    .replace(/</g, `${amp}lt;`)
    .replace(/>/g, `${amp}gt;`)
    .replace(/"/g, `${amp}quot;`);
}

export function buildMapsUrl(gps: string): string | null {
  const cleaned = gps.trim();
  if (!cleaned) return null;
  const match = cleaned.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (match) {
    return `https://www.google.com/maps?q=${match[1]},${match[2]}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cleaned)}`;
}

export function exportSuccessStoriesPdf(stories: SuccessStoryRecord[]): void {
  const win = window.open("", "_blank", "width=1024,height=768");
  if (!win) {
    alert("Popup blocked. Please allow popups for this site to export PDF.");
    return;
  }

  const cards = stories
    .map((story) => {
      const mapsUrl = buildMapsUrl(story.gps);
      const photoHtml = story.photos
        .map((p) => {
          const src = escapeHtml(resolveUploadUrl(p.file_path));
          const cap = escapeHtml(p.caption || "Field evidence");
          return `<figure style="margin:0;width:180px;">
            <img src="${src}" alt="${cap}" crossorigin="anonymous" style="width:180px;height:120px;object-fit:cover;border-radius:6px;border:1px solid #cbd5e1;" />
            <figcaption style="font-size:11px;color:#475569;margin-top:4px;">${cap}</figcaption>
          </figure>`;
        })
        .join("");

      return `
        <section style="border:1px solid #cbd5e1;border-radius:10px;padding:16px;margin-bottom:16px;page-break-inside:avoid;">
          <div style="display:flex;justify-content:space-between;gap:12px;margin-bottom:8px;">
            <div>
              <div style="font-family:monospace;font-size:12px;color:#475569;">${escapeHtml(story.reference_code)} · ${escapeHtml(story.reporting_period)}</div>
              <h2 style="margin:4px 0;font-size:17px;color:#0f172a;">${escapeHtml(story.story_title)}</h2>
              <div style="font-size:12px;color:#334155;">
                Officer: <strong>${escapeHtml(story.reporting_officer_id)}</strong> · ${escapeHtml(story.state)} / ${escapeHtml(story.lga)} (${escapeHtml(story.location)})
                ${mapsUrl ? ` · <a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noreferrer">GPS: ${escapeHtml(story.gps)}</a>` : ""}
              </div>
            </div>
            <div style="text-align:right;font-size:11px;font-weight:700;text-transform:uppercase;color:#0f3359;">
              ${escapeHtml(story.verification_status)}<br/>Replicability: ${escapeHtml(story.replicability)}
            </div>
          </div>
          <p style="font-size:13px;margin:6px 0;"><strong>Unexpected Positive Outcome:</strong> ${escapeHtml(story.unexpected_positive_outcome)}</p>
          <p style="font-size:13px;margin:6px 0;"><strong>Original Expected Outcome:</strong> ${escapeHtml(story.original_expected_outcome)}</p>
          <p style="font-size:13px;margin:6px 0;"><strong>Catalyst:</strong> ${escapeHtml(story.catalyst)}</p>
          <p style="font-size:13px;margin:6px 0;"><strong>Reach & Value Added:</strong> ${escapeHtml(story.beneficiaries_reach)} — ${escapeHtml(story.value_added)}</p>
          ${photoHtml ? `<div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:12px;">${photoHtml}</div>` : ""}
        </section>
      `;
    })
    .join("");

  win.document.open();
  win.document.write(`
    <!doctype html>
    <html>
      <head>
        <title>Success Stories Register</title>
        <style>
          body { font-family: system-ui, -apple-system, sans-serif; margin: 24px; color: #0f172a; }
          h1 { margin: 0 0 4px; font-size: 22px; }
          .meta { color: #64748b; font-size: 12px; margin-bottom: 18px; }
          @media print { body { margin: 12px; } }
        </style>
      </head>
      <body>
        <h1>Success Stories Register (Unintended Positive Outcomes)</h1>
        <div class="meta">Exported ${escapeHtml(new Date().toLocaleString())} · ${stories.length} record(s)</div>
        ${cards || "<p>No success stories to export.</p>"}
        <script>
          (function () {
            function triggerPrint() {
              window.focus();
              window.print();
            }
            const imgs = Array.from(document.images || []);
            if (imgs.length === 0) {
              requestAnimationFrame(() => setTimeout(triggerPrint, 150));
              return;
            }
            let done = false;
            const finish = () => {
              if (done) return;
              done = true;
              requestAnimationFrame(() => setTimeout(triggerPrint, 200));
            };
            const timer = setTimeout(finish, 4000);
            Promise.all(
              imgs.map((img) =>
                img.complete
                  ? Promise.resolve()
                  : new Promise((res) => {
                      img.addEventListener("load", res, { once: true });
                      img.addEventListener("error", res, { once: true });
                    })
              )
            ).then(() => {
              clearTimeout(timer);
              finish();
            });
          })();
        </script>
      </body>
    </html>
  `);
  win.document.close();
}