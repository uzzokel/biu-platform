"use client";

import React, { useRef } from "react";
import { BeneficiaryRecord } from "@/types/beneficiary";

interface BeneficiaryProfileCardProps {
  record: BeneficiaryRecord | null;
  onClose: () => void;
}

export function BeneficiaryProfileCard({
  record,
  onClose,
}: BeneficiaryProfileCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  if (!record) return null;

  const handlePrintCard = () => {
    if (!cardRef.current) {
      window.print();
      return;
    }

    const printWindow = window.open("", "_blank", "width=820,height=680");
    if (!printWindow) {
      window.print();
      return;
    }

    const formattedTurnover = new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: "NGN",
      maximumFractionDigits: 0,
    }).format(record.annual_turnover || 0);

    const gpsText =
      record.gps_latitude != null && record.gps_longitude != null
        ? `${record.gps_latitude.toFixed(6)}, ${record.gps_longitude.toFixed(6)}`
        : "Not captured";

    const imageHtml = record.image_url
      ? `<img src="${record.image_url}" alt="${record.name}" style="width:132px;height:132px;object-fit:cover;border-radius:12px;border:1px solid #cbd5e1;" />`
      : `<div style="width:132px;height:132px;border-radius:12px;background:#f1f5f9;border:1px dashed #94a3b8;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:12px;text-align:center;padding:8px;">No Photo Uploaded</div>`;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Beneficiary Profile - ${record.beneficiary_business_id}</title>
          <style>
            * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
            body { margin: 0; padding: 28px; background: #ffffff; color: #0f172a; }
            .card {
              max-width: 740px;
              margin: 0 auto;
              border: 1.5px solid #cbd5e1;
              border-radius: 16px;
              overflow: hidden;
            }
            .header {
              background: #0f2942;
              color: #ffffff;
              padding: 18px 24px;
              display: flex;
              justify-content: space-between;
              align-items: center;
            }
            .header h1 { margin: 0; font-size: 18px; letter-spacing: 0.2px; }
            .header p { margin: 4px 0 0; font-size: 12px; opacity: 0.85; }
            .badge {
              background: rgba(255,255,255,0.14);
              padding: 6px 12px;
              border-radius: 999px;
              font-size: 12px;
              font-weight: 600;
            }
            .body { padding: 24px; }
            .top-row {
              display: flex;
              gap: 20px;
              align-items: flex-start;
              padding-bottom: 20px;
              border-bottom: 1px solid #e2e8f0;
            }
            .name { margin: 0; font-size: 20px; font-weight: 700; }
            .sub { margin: 4px 0 10px; font-size: 13px; color: #475569; }
            .chips { display: flex; flex-wrap: wrap; gap: 8px; }
            .chip {
              font-size: 11px;
              font-weight: 600;
              padding: 4px 10px;
              border-radius: 999px;
              background: #f1f5f9;
              color: #1e293b;
            }
            .grid {
              display: grid;
              grid-template-columns: repeat(2, minmax(0, 1fr));
              gap: 14px 20px;
              margin-top: 20px;
            }
            .field-label {
              font-size: 11px;
              text-transform: uppercase;
              letter-spacing: 0.04em;
              color: #64748b;
              margin-bottom: 3px;
            }
            .field-value {
              font-size: 13px;
              font-weight: 600;
              color: #0f172a;
            }
            .footer {
              margin-top: 22px;
              padding-top: 14px;
              border-top: 1px solid #e2e8f0;
              display: flex;
              justify-content: space-between;
              font-size: 11px;
              color: #64748b;
            }
            @media print {
              body { padding: 0; }
              .card { border: 1px solid #cbd5e1; }
            }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="header">
              <div>
                <h1>BIU Beneficiary & Enterprise Profile Card</h1>
                <p>Business & Investment Unit • Official Record Summary</p>
              </div>
              <span class="badge">${record.beneficiary_business_id}</span>
            </div>
            <div class="body">
              <div class="top-row">
                ${imageHtml}
                <div>
                  <h2 class="name">${record.name}</h2>
                  <p class="sub">${record.enterprise_type} • ${record.cluster_sector}</p>
                  <div class="chips">
                    <span class="chip">RC: ${record.rc_number || "N/A"}</span>
                    <span class="chip">State: ${record.state}</span>
                    <span class="chip">LGA: ${record.lga}</span>
                    <span class="chip">Year: ${record.year || record.year_of_registration || "—"}</span>
                  </div>
                </div>
              </div>

              <div class="grid">
                <div>
                  <div class="field-label">Phone Number</div>
                  <div class="field-value">${record.phone_number || "?"}</div>
                  <div class="field-label">Address</div>
                  <div class="field-value">${record.address || "—"}</div>
                </div>
                <div>
                  <div class="field-label">Annual Turnover</div>
                  <div class="field-value">${formattedTurnover}</div>
                </div>
                <div>
                  <div class="field-label">Demographics (Gender / Age)</div>
                  <div class="field-value">${record.gender || "—"}${record.age != null ? ` • ${record.age} yrs` : ""}</div>
                </div>
                <div>
                  <div class="field-label">Education</div>
                  <div class="field-value">${record.education || "—"}</div>
                </div>
                <div>
                  <div class="field-label">Year of Registration</div>
                  <div class="field-value">${record.year_of_registration || "—"}</div>
                </div>
                <div>
                  <div class="field-label">GPS Coordinates</div>
                  <div class="field-value">${gpsText}</div>
                </div>
                <div>
                  <div class="field-label">Registering Officer ID</div>
                  <div class="field-value">${record.registering_officer_id}</div>
                </div>
                <div>
                  <div class="field-label">Officer State</div>
                  <div class="field-value">${record.officer_state}</div>
                </div>
              </div>

              <div class="footer">
                <span>Record ID: #${record.id}</span>
                <span>Printed: ${new Date().toLocaleString()}</span>
              </div>
            </div>
          </div>
          <script>
            window.onload = function () {
              window.focus();
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const formattedTurnover = new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(record.annual_turnover || 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="beneficiary-card-title"
    >
      <div
        ref={cardRef}
        className="w-full max-w-2xl bg-p60-surface border border-s30-border rounded-2xl shadow-xl overflow-hidden"
      >
        {/* Top Banner */}
        <div className="bg-s30 text-white px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-white/75 font-semibold">
              Beneficiary Profile Card
            </p>
            <h2 id="beneficiary-card-title" className="text-lg font-bold">
              {record.beneficiary_business_id}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white/15 hover:bg-white/25 transition"
          >
            Close
          </button>
        </div>

        {/* Profile Content */}
        <div className="p-6 space-y-6">
          <div className="flex flex-col sm:flex-row gap-5 items-start pb-5 border-b border-s30-border">
            {record.image_url ? (
              <img
                src={record.image_url}
                alt={record.name}
                className="w-28 h-28 rounded-xl object-cover border border-s30-border shrink-0 bg-p60-bg"
              />
            ) : (
              <div className="w-28 h-28 rounded-xl border border-dashed border-s30-border bg-p60-bg flex items-center justify-center text-center text-xs text-p60-muted p-2 shrink-0">
                No Image
              </div>
            )}

            <div className="space-y-2 min-w-0 flex-1">
              <h3 className="text-xl font-bold text-p60-ink break-words">
                {record.name}
              </h3>
              <p className="text-sm text-p60-muted">
                {record.enterprise_type} •{" "}
                <span className="font-medium text-p60-ink">
                  {record.cluster_sector}
                </span>
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-s30-soft text-s30">
                  RC: {record.rc_number || "N/A"}
                </span>
                <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-t10-soft text-t10">
                  {record.state} — {record.lga}
                </span>
                <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-p60-bg text-p60-ink border border-s30-border">
                  Year: {record.year || record.year_of_registration || "—"}
                </span>
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-p60-muted">
                  Phone Number
                </dt>
                <dd className="mt-0.5 font-medium text-p60-ink">
                  {record.phone_number || "?"}
                </dd>
              </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-p60-muted">
                Business / Residential Address
              </dt>
              <dd className="mt-0.5 font-medium text-p60-ink">
                {record.address || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-p60-muted">
                Annual Turnover
              </dt>
              <dd className="mt-0.5 font-semibold text-t10">
                {formattedTurnover}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-p60-muted">
                Gender & Age
              </dt>
              <dd className="mt-0.5 font-medium text-p60-ink">
                {record.gender || "—"}
                {record.age != null ? ` (${record.age} yrs)` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-p60-muted">
                Education Level
              </dt>
              <dd className="mt-0.5 font-medium text-p60-ink">
                {record.education || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-p60-muted">
                Year of Registration
              </dt>
              <dd className="mt-0.5 font-medium text-p60-ink">
                {record.year_of_registration || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-p60-muted">
                GPS Coordinates
              </dt>
              <dd className="mt-0.5 font-mono text-xs text-p60-ink">
                {record.gps_latitude != null && record.gps_longitude != null
                  ? `${record.gps_latitude.toFixed(6)}, ${record.gps_longitude.toFixed(6)}`
                  : "Not captured"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-p60-muted">
                Registering Officer ID
              </dt>
              <dd className="mt-0.5 font-medium text-p60-ink">
                {record.registering_officer_id}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-p60-muted">
                Officer State
              </dt>
              <dd className="mt-0.5 font-medium text-p60-ink">
                {record.officer_state}
              </dd>
            </div>
          </dl>

          {/* Actions */}
          <div className="pt-4 border-t border-s30-border flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-s30-border text-p60-ink hover:bg-p60-bg transition"
            >
              Done
            </button>
            <button
              type="button"
              onClick={handlePrintCard}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-s30 hover:bg-s30-hover text-white transition"
            >
              Print Card
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}