"use client";

import { useRbac } from "@/hooks/useRbac";
import React, { useMemo, useState } from "react";
import { NIGERIAN_STATES } from "@/types/parastatal";
import { BeneficiaryRecord } from "@/types/beneficiary";

interface BeneficiaryRegistryTableProps {
  records: BeneficiaryRecord[];
  loading: boolean;
  searchQuery: string;
  filterOfficerId: string;
  filterOfficerState: string;
  filterState: string;
  filterYear: string;
  onSearchQueryChange: (val: string) => void;
  onFilterOfficerIdChange: (val: string) => void;
  onFilterOfficerStateChange: (val: string) => void;
  onFilterStateChange: (val: string) => void;
  onFilterYearChange: (val: string) => void;
  onDeleteRecord: (id: number) => Promise<void>;
  onSelectRecord?: (record: BeneficiaryRecord) => void;
}

const PAGE_SIZE = 10;

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function buildBeneficiaryPdfBytes(record: BeneficiaryRecord): Uint8Array<ArrayBuffer> {
  const turnover = `NGN ${Number(record.annual_turnover || 0).toLocaleString()}`;
  const gps =
    record.gps_latitude != null && record.gps_longitude != null
      ? `${record.gps_latitude.toFixed(6)}, ${record.gps_longitude.toFixed(6)}`
      : "Not captured";

  const lines: Array<{ label: string; value: string; y: number }> = [
    { label: "Beneficiary / Business ID", value: record.beneficiary_business_id, y: 635 },
    { label: "Name", value: record.name, y: 605 },
    { label: "RC Number", value: record.rc_number || "N/A", y: 575 },
    { label: "Enterprise Type", value: record.enterprise_type, y: 545 },
    { label: "Business Cluster / Sector", value: record.cluster_sector, y: 515 },
    { label: "State & LGA", value: `${record.state} - ${record.lga}`, y: 485 },
    { label: "Address", value: record.address || "N/A", y: 455 },
    { label: "Demographics", value: `${record.gender}${record.age != null ? `, ${record.age} yrs` : ""}`, y: 425 },
    { label: "Education", value: record.education || "N/A", y: 395 },
    { label: "Annual Turnover", value: turnover, y: 365 },
    { label: "Registration / Reporting Year", value: `${record.year_of_registration || "-"} / ${record.year || "-"}`, y: 335 },
    { label: "GPS Coordinates", value: gps, y: 305 },
    { label: "Registering Officer ID", value: record.registering_officer_id, y: 275 },
    { label: "Officer State", value: record.officer_state, y: 245 },
  ];

  const streamCommands: string[] = [
    "q",
    "0.06 0.20 0.35 rg",
    "48 700 516 64 re",
    "f",
    "1 1 1 rg",
    "BT /F2 16 Tf 64 736 Td (BIU BENEFICIARY PROFILE CARD) Tj ET",
    "BT /F1 10 Tf 64 716 Td (Business & Investment Unit - Official Beneficiary Record) Tj ET",
    "Q",
    "0.80 0.84 0.88 RG",
    "0.8 w",
    "48 215 516 485 re",
    "S",
  ];

  for (const item of lines) {
    streamCommands.push(
      `BT /F2 9 Tf 68 ${item.y} Td (${escapePdfText(item.label + ":")}) Tj ET`,
      `BT /F1 10 Tf 235 ${item.y} Td (${escapePdfText(item.value.slice(0, 58))}) Tj ET`
    );
  }

  streamCommands.push(
    "0.42 0.46 0.52 rg",
    `BT /F1 8.5 Tf 48 192 Td (${escapePdfText(`Record #${record.id}  |  Generated: ${new Date().toLocaleString()}`)}) Tj ET`
  );

  const contentStream = streamCommands.join("\n");

  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
    `6 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  const encoded = new TextEncoder().encode(pdf);
  const buffer = new ArrayBuffer(encoded.byteLength);
  const bytes = new Uint8Array(buffer);
  bytes.set(encoded);
  return bytes;
}

export function downloadBeneficiaryCardPdf(record: BeneficiaryRecord): void {
  const bytes = buildBeneficiaryPdfBytes(record);
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${record.beneficiary_business_id || "beneficiary"}-profile-card.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function BeneficiaryRegistryTable({
  records,
  loading,
  searchQuery,
  filterOfficerId,
  filterOfficerState,
  filterState,
  filterYear,
  onSearchQueryChange,
  onFilterOfficerIdChange,
  onFilterOfficerStateChange,
  onFilterStateChange,
  onFilterYearChange,
  onDeleteRecord,
  onSelectRecord,
}: BeneficiaryRegistryTableProps) {
  const { canDelete } = useRbac();
  const [page, setPage] = useState(1);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [activeCard, setActiveCard] = useState<BeneficiaryRecord | null>(null);

  const years = useMemo(() => {
    const set = new Set<string>(["2026", "2025", "2024"]);
    records.forEach((r) => {
      if (r.year) set.add(r.year);
      if (r.year_of_registration) set.add(r.year_of_registration);
    });
    return Array.from(set).sort().reverse();
  }, [records]);

  const totalPages = Math.max(1, Math.ceil(records.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = records.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const openCard = (row: BeneficiaryRecord) => {
    setActiveCard(row);
    onSelectRecord?.(row);
  };

  return (
    <div className="bg-white border border-s30-border rounded-2xl p-6 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-s30-border pb-3">
        <div>
          <h2 className="text-lg font-bold text-s30">
            Beneficiary & Business Register
          </h2>
          <p className="text-xs text-p60-muted">
            Showing {records.length} matching registration{records.length === 1 ? "" : "s"}
          </p>
        </div>
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-s30-soft text-s30">
          Page {safePage} of {totalPages}
        </span>
      </div>

      {/* Search Bar & Filters (Including Officer ID & Officer State) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-p60-bg/45 p-3.5 rounded-xl border border-s30-border">
        <div className="lg:col-span-2">
          <label className="block text-[11px] font-semibold text-p60-ink mb-1">
            Search Beneficiary / Business
          </label>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              onSearchQueryChange(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, ID, RC no., cluster/sector..."
            className="w-full bg-white border border-s30-border rounded-lg px-3 py-1.5 text-xs text-p60-ink focus:outline-none focus:ring-2 focus:ring-s30"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-s30 mb-1">
            Registering Officer ID
          </label>
          <input
            type="text"
            value={filterOfficerId}
            onChange={(e) => {
              onFilterOfficerIdChange(e.target.value);
              setPage(1);
            }}
            placeholder="e.g. OFF-ABJ-042"
            className="w-full bg-white border border-s30-border rounded-lg px-3 py-1.5 text-xs text-p60-ink focus:outline-none focus:ring-2 focus:ring-s30"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-s30 mb-1">
            Officer State
          </label>
          <select
            value={filterOfficerState}
            onChange={(e) => {
              onFilterOfficerStateChange(e.target.value);
              setPage(1);
            }}
            className="w-full bg-white border border-s30-border rounded-lg px-2.5 py-1.5 text-xs text-p60-ink focus:outline-none focus:ring-2 focus:ring-s30"
          >
            <option value="ALL">All Officer States</option>
            {NIGERIAN_STATES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-semibold text-p60-ink mb-1">
              State
            </label>
            <select
              value={filterState}
              onChange={(e) => {
                onFilterStateChange(e.target.value);
                setPage(1);
              }}
              className="w-full bg-white border border-s30-border rounded-lg px-2 py-1.5 text-xs text-p60-ink"
            >
              <option value="ALL">All</option>
              {NIGERIAN_STATES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-p60-ink mb-1">
              Year
            </label>
            <select
              value={filterYear}
              onChange={(e) => {
                onFilterYearChange(e.target.value);
                setPage(1);
              }}
              className="w-full bg-white border border-s30-border rounded-lg px-2 py-1.5 text-xs text-p60-ink"
            >
              <option value="ALL">All</option>
              {years.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-s30-border bg-s30-soft/50 text-s30 font-semibold">
              <th className="py-2.5 px-3">Photo</th>
              <th className="py-2.5 px-3">ID & Name</th>
              <th className="py-2.5 px-3">Enterprise & Sector</th>
              <th className="py-2.5 px-3">Location & GPS</th>
              <th className="py-2.5 px-3">Profile & Turnover</th>
              <th className="py-2.5 px-3">Reg. Year / Year</th>
              <th className="py-2.5 px-3">Registering Officer & State</th>
              <th className="py-2.5 px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-s30-border/60">
            {loading ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-p60-muted">
                  Loading beneficiary registrations...
                </td>
              </tr>
            ) : paginated.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-p60-muted">
                  No matching beneficiary or business records found.
                </td>
              </tr>
            ) : (
              paginated.map((row) => (
                <tr key={row.id} className="hover:bg-p60-bg/30 align-top">
                  <td className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => openCard(row)}
                      title="Open profile card"
                      className="block rounded-lg overflow-hidden focus:outline-none focus:ring-2 focus:ring-s30"
                    >
                      {row.image_url ? (
                        <img
                          src={row.image_url}
                          alt={row.name}
                          className="h-10 w-10 rounded-lg object-cover border border-s30-border"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-lg bg-s30-soft text-s30 flex items-center justify-center font-bold text-[11px]">
                          N/A
                        </div>
                      )}
                    </button>
                  </td>
                  <td className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => openCard(row)}
                      className="text-left font-semibold text-p60-ink hover:text-s30 transition"
                    >
                      {row.name}
                    </button>
                    <div className="text-[11px] font-mono text-s30">
                      {row.beneficiary_business_id}
                    </div>
                    {row.rc_number && (
                      <div className="text-[10px] text-p60-muted">
                        RC: {row.rc_number}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-s30-soft text-s30 mb-1">
                      {row.enterprise_type}
                    </span>
                    <div className="text-p60-ink font-medium">
                      {row.cluster_sector}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-medium text-p60-ink">
                      {row.state} — {row.lga}
                    </div>
                    {row.address && (
                      <div className="text-[11px] text-p60-muted max-w-[180px] truncate">
                        {row.address}
                      </div>
                    )}
                    {row.gps_latitude != null && row.gps_longitude != null ? (
                      <div className="text-[10px] text-t10 font-medium mt-0.5">
                        GPS: {row.gps_latitude.toFixed(4)},{" "}
                        {row.gps_longitude.toFixed(4)}
                      </div>
                    ) : (
                      <div className="text-[10px] text-p60-muted/70 mt-0.5">
                        GPS: Not set
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <div className="text-p60-ink">
                      {row.gender}
                      {row.age != null ? `, ${row.age} yrs` : ""}
                    </div>
                    <div className="text-[11px] text-p60-muted">
                      {row.education}
                    </div>
                    <div className="text-[11px] font-semibold text-s30 mt-0.5">
                      ₦{Number(row.annual_turnover || 0).toLocaleString()}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="text-p60-ink">
                      Reg: {row.year_of_registration || "—"}
                    </div>
                    <div className="text-[11px] text-p60-muted">
                      Year: {row.year || "—"}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-semibold text-s30">
                      {row.registering_officer_id}
                    </div>
                    <div className="text-[11px] text-p60-ink">
                      {row.officer_state}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openCard(row)}
                        className="px-2.5 py-1 text-[11px] font-medium text-s30 bg-s30-soft hover:bg-s30 hover:text-white rounded-md transition"
                      >
                        Card
                      </button>
                      {canDelete && (
                        confirmDeleteId === row.id ? (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!canDelete) return;
                                await onDeleteRecord(row.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 text-[11px] font-semibold bg-red-600 text-white rounded-md"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-[11px] bg-slate-100 text-slate-700 rounded-md"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              if (!canDelete) return;
                              setConfirmDeleteId(row.id);
                            }}
                            className="px-2.5 py-1 text-[11px] font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md transition"
                          >
                            Delete
                          </button>
                        )
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between pt-2 border-t border-s30-border text-xs">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="px-3 py-1.5 rounded-lg border border-s30-border font-medium text-s30 disabled:opacity-40"
        >
          Previous
        </button>
        <span className="text-p60-muted">
          Page {safePage} of {totalPages}
        </span>
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          className="px-3 py-1.5 rounded-lg border border-s30-border font-medium text-s30 disabled:opacity-40"
        >
          Next
        </button>
      </div>

      {/* Beneficiary Profile Card Modal */}
      {activeCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="beneficiary-profile-card-title"
        >
          <div className="w-full max-w-xl bg-white border border-s30-border rounded-2xl shadow-xl overflow-hidden">
            <div className="bg-s30 text-white px-6 py-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-white/75 font-semibold">
                  Beneficiary Profile Card
                </p>
                <h3
                  id="beneficiary-profile-card-title"
                  className="text-base font-bold font-mono"
                >
                  {activeCard.beneficiary_business_id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveCard(null)}
                className="px-3 py-1 text-xs font-semibold rounded-lg bg-white/15 hover:bg-white/25 transition"
              >
                Close
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs">
              <div className="flex flex-col sm:flex-row gap-4 items-start pb-4 border-b border-s30-border">
                {activeCard.image_url ? (
                  <img
                    src={activeCard.image_url}
                    alt={activeCard.name}
                    className="w-24 h-24 rounded-xl object-cover border border-s30-border shrink-0"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-xl bg-s30-soft text-s30 flex items-center justify-center font-bold text-sm shrink-0">
                    N/A
                  </div>
                )}
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="text-lg font-bold text-p60-ink">
                    {activeCard.name}
                  </div>
                  <div className="text-p60-muted">
                    {activeCard.enterprise_type} •{" "}
                    <span className="font-semibold text-p60-ink">
                      {activeCard.cluster_sector}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <span className="px-2.5 py-0.5 rounded-full font-semibold bg-s30-soft text-s30">
                      RC: {activeCard.rc_number || "N/A"}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full font-semibold bg-t10-soft text-t10">
                      {activeCard.state} — {activeCard.lga}
                    </span>
                  </div>
                </div>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-p60-muted">
                    Address
                  </dt>
                  <dd className="mt-0.5 font-medium text-p60-ink">
                    {activeCard.address || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-p60-muted">
                    Annual Turnover
                  </dt>
                  <dd className="mt-0.5 font-bold text-s30">
                    ₦{Number(activeCard.annual_turnover || 0).toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-p60-muted">
                    Gender & Age
                  </dt>
                  <dd className="mt-0.5 font-medium text-p60-ink">
                    {activeCard.gender || "—"}
                    {activeCard.age != null ? `, ${activeCard.age} yrs` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-p60-muted">
                    Education
                  </dt>
                  <dd className="mt-0.5 font-medium text-p60-ink">
                    {activeCard.education || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-p60-muted">
                    Registration / Reporting Year
                  </dt>
                  <dd className="mt-0.5 font-medium text-p60-ink">
                    Reg: {activeCard.year_of_registration || "—"} • Year:{" "}
                    {activeCard.year || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-p60-muted">
                    GPS Coordinates
                  </dt>
                  <dd className="mt-0.5 font-mono text-p60-ink">
                    {activeCard.gps_latitude != null &&
                    activeCard.gps_longitude != null
                      ? `${activeCard.gps_latitude.toFixed(6)}, ${activeCard.gps_longitude.toFixed(6)}`
                      : "Not captured"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-p60-muted">
                    Registering Officer ID
                  </dt>
                  <dd className="mt-0.5 font-semibold text-s30">
                    {activeCard.registering_officer_id}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-p60-muted">
                    Officer State
                  </dt>
                  <dd className="mt-0.5 font-medium text-p60-ink">
                    {activeCard.officer_state}
                  </dd>
                </div>
              </dl>

              <div className="pt-3 border-t border-s30-border flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveCard(null)}
                  className="px-3.5 py-1.5 font-semibold rounded-lg border border-s30-border text-p60-ink hover:bg-p60-bg transition"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => downloadBeneficiaryCardPdf(activeCard)}
                  className="px-4 py-1.5 font-semibold rounded-lg bg-s30 hover:bg-s30-hover text-white transition"
                >
                  Download PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}