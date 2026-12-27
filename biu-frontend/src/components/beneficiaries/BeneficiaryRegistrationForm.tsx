"use client";

import React, { useState } from "react";
import { NIGERIAN_STATES } from "@/types/parastatal";
import {
  BeneficiaryCreateInput,
  ParastatalLookupResult,
} from "@/types/beneficiary";

interface BeneficiaryRegistrationFormProps {
  onSubmitRecord: (payload: BeneficiaryCreateInput) => Promise<void>;
  onLookupRc: (rcNumber: string) => Promise<ParastatalLookupResult>;
}

const ENTERPRISE_TYPES = [
  "Individual",
  "Sole Proprietorship",
  "Group / Cooperative",
  "Registered Enterprise",
];

const EDUCATION_LEVELS = [
  "None / Informal",
  "Primary",
  "Secondary (SSCE)",
  "NCE / OND / Trade Cert",
  "B.Sc / HND",
  "Postgraduate",
];

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function downloadCompanyCardPdf(company: ParastatalLookupResult): void {
  const lines: Array<{ label: string; value: string; y: number }> = [
    { label: "RC / Registration No.", value: company.rc_number || "N/A", y: 635 },
    { label: "Company Name", value: company.company_name || "N/A", y: 605 },
    { label: "Source / Registry", value: company.source || "Parastatals Registry", y: 575 },
    { label: "Legal Status", value: company.legal_status || "N/A", y: 545 },
    { label: "Sector / Industry", value: company.sector || "N/A", y: 515 },
    { label: "State", value: company.state || "N/A", y: 485 },
    { label: "Registration Year", value: company.registration_year || "N/A", y: 455 },
    { label: "Address", value: company.address || "N/A", y: 425 },
  ];

  const streamCommands: string[] = [
    "q",
    "0.06 0.20 0.35 rg",
    "48 700 516 64 re",
    "f",
    "1 1 1 rg",
    "BT /F2 16 Tf 64 736 Td (BIU VERIFIED COMPANY PROFILE CARD) Tj ET",
    "BT /F1 10 Tf 64 716 Td (Parastatals / Incorporation Lookup Record) Tj ET",
    "Q",
    "0.80 0.84 0.88 RG",
    "0.8 w",
    "48 395 516 305 re",
    "S",
  ];

  for (const item of lines) {
    streamCommands.push(
      `BT /F2 9 Tf 68 ${item.y} Td (${escapePdfText(item.label + ":")}) Tj ET`,
      `BT /F1 10 Tf 235 ${item.y} Td (${escapePdfText(item.value.slice(0, 56))}) Tj ET`
    );
  }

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

  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${company.rc_number || "company"}-verification-card.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function BeneficiaryRegistrationForm({
  onSubmitRecord,
  onLookupRc,
}: BeneficiaryRegistrationFormProps) {
  const [beneficiaryBusinessId, setBeneficiaryBusinessId] = useState("");
  const [rcQuery, setRcQuery] = useState("");
  const [verifiedRc, setVerifiedRc] = useState("");
  const [lookingUpRc, setLookingUpRc] = useState(false);
  const [matchedCompany, setMatchedCompany] =
    useState<ParastatalLookupResult | null>(null);
  const [showCompanyCard, setShowCompanyCard] = useState(false);
  const [rcFeedback, setRcFeedback] = useState<{
    type: "ok" | "warn";
    text: string;
  } | null>(null);

  const [state, setState] = useState<string>("FCT - Abuja");
  const [lga, setLga] = useState("");
  const [address, setAddress] = useState("");
  const [enterpriseType, setEnterpriseType] = useState<string>("Individual");
  const [clusterSector, setClusterSector] = useState("");
  const [yearOfRegistration, setYearOfRegistration] = useState("2026");

  const [name, setName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [gender, setGender] = useState("Female");
  const [age, setAge] = useState<string>("32");
  const [education, setEducation] = useState("B.Sc / HND");
  const [annualTurnover, setAnnualTurnover] = useState<string>("0");
  const [year, setYear] = useState("2026");

  const [gpsLat, setGpsLat] = useState<string>("");
  const [gpsLng, setGpsLng] = useState<string>("");
  const [capturingGps, setCapturingGps] = useState(false);

  const [registeringOfficerId, setRegisteringOfficerId] = useState("");
  const [officerState, setOfficerState] = useState<string>("FCT - Abuja");

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleRcSearch = async () => {
    const cleaned = rcQuery.trim();
    if (!cleaned) {
      setRcFeedback({
        type: "warn",
        text: "Enter an RC or incorporation number first.",
      });
      return;
    }

    setLookingUpRc(true);
    setRcFeedback(null);
    try {
      const result = await onLookupRc(cleaned);
      if (result.found) {
        setVerifiedRc(result.rc_number || cleaned);
        setMatchedCompany(result);
        setShowCompanyCard(true);

        if (result.company_name && !name.trim()) {
          setName(result.company_name);
        }
        if (
          result.state &&
          (NIGERIAN_STATES as readonly string[]).includes(result.state)
        ) {
          setState(result.state);
        }
        if (result.sector && !clusterSector.trim()) {
          setClusterSector(result.sector);
        }
        if (result.address && !address.trim()) {
          setAddress(result.address);
        }
        if (result.registration_year) {
          setYearOfRegistration(result.registration_year);
        }
        setRcFeedback({
          type: "ok",
          text: `Matched ${result.rc_number || cleaned}${
            result.company_name ? ` — ${result.company_name}` : ""
          } (${result.source || "Parastatals Registry"}).`,
        });
      } else {
        setVerifiedRc(cleaned);
        setMatchedCompany(null);
        setShowCompanyCard(false);
        setRcFeedback({
          type: "warn",
          text:
            result.message ||
            `No external match for "${cleaned}". You can still save with RC number recorded.`,
        });
      }
    } catch (err) {
      setMatchedCompany(null);
      setShowCompanyCard(false);
      setRcFeedback({
        type: "warn",
        text:
          err instanceof Error
            ? err.message
            : "Could not reach parastatals lookup service.",
      });
    } finally {
      setLookingUpRc(false);
    }
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setStatusMessage({
        type: "error",
        text: "Geolocation is not supported by this browser.",
      });
      return;
    }
    setCapturingGps(true);
    setStatusMessage(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLat(pos.coords.latitude.toFixed(6));
        setGpsLng(pos.coords.longitude.toFixed(6));
        setCapturingGps(false);
      },
      (err) => {
        setStatusMessage({
          type: "error",
          text: `GPS capture failed: ${err.message}`,
        });
        setCapturingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setImageFile(file);
    if (file) {
      setImagePreview(URL.createObjectURL(file));
    } else {
      setImagePreview(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    if (
      !beneficiaryBusinessId.trim() ||
      !name.trim() ||
      !phoneNumber.trim() ||
      !lga.trim() ||
      !clusterSector.trim() ||
      !registeringOfficerId.trim()
    ) {
      setStatusMessage({
        type: "error",
        text: "Please complete Beneficiary/Business ID, Name, LGA, Business Cluster/Sector, and Registering Officer ID.",
      });
      return;
    }

    const parsedLat = gpsLat.trim() ? Number(gpsLat) : null;
    const parsedLng = gpsLng.trim() ? Number(gpsLng) : null;
    if (
      (parsedLat !== null && Number.isNaN(parsedLat)) ||
      (parsedLng !== null && Number.isNaN(parsedLng))
    ) {
      setStatusMessage({
        type: "error",
        text: "GPS latitude and longitude must be valid numbers when provided.",
      });
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitRecord({
        beneficiary_business_id: beneficiaryBusinessId.trim(),
        name: name.trim(),
        phone_number: phoneNumber.trim(),
        rc_number: (verifiedRc || rcQuery).trim() || undefined,
        state,
        lga: lga.trim(),
        address: address.trim(),
        enterprise_type: enterpriseType,
        cluster_sector: clusterSector.trim(),
        year_of_registration: yearOfRegistration.trim() || year,
        gender,
        age: age.trim() ? Number(age) : null,
        education,
        annual_turnover: Number(annualTurnover) || 0,
        year: year.trim() || "2026",
        image_file: imageFile,
        gps_latitude: parsedLat,
        gps_longitude: parsedLng,
        registering_officer_id: registeringOfficerId.trim(),
        officer_state: officerState,
      });

      setStatusMessage({
        type: "success",
        text: "Beneficiary / business registration saved.",
      });
      setBeneficiaryBusinessId("");
      setRcQuery("");
      setVerifiedRc("");
      setMatchedCompany(null);
      setShowCompanyCard(false);
      setRcFeedback(null);
      setLga("");
      setAddress("");
      setClusterSector("");
      setName("");
      setPhoneNumber("");
      setAnnualTurnover("0");
      setGpsLat("");
      setGpsLng("");
      setImageFile(null);
      setImagePreview(null);
    } catch (err) {
      setStatusMessage({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to save beneficiary registration.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-s30-border rounded-2xl p-6 shadow-sm space-y-5"
    >
      <div className="border-b border-s30-border pb-3">
        <span className="inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-s30-soft text-s30 mb-1.5">
          New Registration
        </span>
        <h2 className="text-lg font-bold text-s30">
          Beneficiary / Business Form
        </h2>
        <p className="text-xs text-p60-muted mt-0.5">
          Register individual businesses, groups, or beneficiaries with officer & location metadata.
        </p>
      </div>

      {statusMessage && (
        <div
          className={`text-xs p-3 rounded-xl border ${
            statusMessage.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Separate RC / Incorporation Number Lookup Bar */}
      <div className="bg-s30-soft/60 border border-s30-border rounded-xl p-3.5 space-y-2">
        <label className="block text-xs font-semibold text-s30">
          Search by RC / Incorporation Number (Parastatals API)
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={rcQuery}
            onChange={(e) => setRcQuery(e.target.value)}
            placeholder="e.g. RC-104829 or BN-234910"
            className="flex-1 bg-white border border-s30-border rounded-lg px-3 py-2 text-xs text-p60-ink focus:outline-none focus:ring-2 focus:ring-s30"
          />
          <button
            type="button"
            disabled={lookingUpRc}
            onClick={handleRcSearch}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-s30 hover:bg-s30-hover disabled:opacity-50 rounded-lg transition shrink-0"
          >
            {lookingUpRc ? "Searching..." : "Lookup RC"}
          </button>
        </div>
        {rcFeedback && (
          <p
            className={`text-[11px] ${
              rcFeedback.type === "ok"
                ? "text-emerald-700 font-medium"
                : "text-t10 font-medium"
            }`}
          >
            {rcFeedback.text}
          </p>
        )}

        {matchedCompany?.found && (
          <button
            type="button"
            onClick={() => setShowCompanyCard(true)}
            className="w-full text-left mt-1.5 p-3 rounded-xl bg-white border border-s30-border hover:border-s30 transition flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-t10-soft text-t10">
                  Verified Company
                </span>
                <span className="text-[11px] font-mono font-semibold text-s30">
                  {matchedCompany.rc_number}
                </span>
              </div>
              <div className="text-xs font-bold text-p60-ink truncate mt-1">
                {matchedCompany.company_name || "Registered Entity"}
              </div>
              <div className="text-[11px] text-p60-muted truncate">
                {[matchedCompany.sector, matchedCompany.state]
                  .filter(Boolean)
                  .join(" • ") || matchedCompany.source}
              </div>
            </div>
            <span className="text-[11px] font-semibold text-s30 shrink-0">
              View Card →
            </span>
          </button>
        )}
      </div>

      {/* ID & Name */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-p60-ink mb-1">
            Beneficiary / Business ID *
          </label>
          <input
            type="text"
            value={beneficiaryBusinessId}
            onChange={(e) => setBeneficiaryBusinessId(e.target.value)}
            placeholder="e.g. BEN-2026-001"
            className="w-full border border-s30-border rounded-lg px-3 py-2 text-xs text-p60-ink focus:outline-none focus:ring-2 focus:ring-s30"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-p60-ink mb-1">
            User / Owner / Group Name *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name or group/business name"
            className="w-full border border-s30-border rounded-lg px-3 py-2 text-xs text-p60-ink focus:outline-none focus:ring-2 focus:ring-s30"
          />
        </div>
      
        <div>
          <label className="block text-xs font-semibold text-p60-ink mb-1">
            Phone Number *
          </label>
          <input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder="e.g. 0803 123 4567"
            className="w-full border border-s30-border rounded-lg px-3 py-2 text-xs text-p60-ink focus:outline-none focus:ring-2 focus:ring-s30"
          />
        </div>
      </div>

      {/* State & LGA */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-p60-ink mb-1">
            State *
          </label>
          <select
            value={state}
            onChange={(e) => setState(e.target.value)}
            className="w-full border border-s30-border rounded-lg px-3 py-2 text-xs text-p60-ink bg-white focus:outline-none focus:ring-2 focus:ring-s30"
          >
            {NIGERIAN_STATES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-p60-ink mb-1">
            LGA *
          </label>
          <input
            type="text"
            value={lga}
            onChange={(e) => setLga(e.target.value)}
            placeholder="e.g. Municipal Area Council"
            className="w-full border border-s30-border rounded-lg px-3 py-2 text-xs text-p60-ink focus:outline-none focus:ring-2 focus:ring-s30"
          />
        </div>
      </div>

      {/* Address */}
      <div>
        <label className="block text-xs font-semibold text-p60-ink mb-1">
          Address
        </label>
        <input
          type="text"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Street / market / community address"
          className="w-full border border-s30-border rounded-lg px-3 py-2 text-xs text-p60-ink focus:outline-none focus:ring-2 focus:ring-s30"
        />
      </div>

      {/* Business / Enterprise Type & Cluster / Sector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-p60-ink mb-1">
            Business / Enterprise Type *
          </label>
          <select
            value={enterpriseType}
            onChange={(e) => setEnterpriseType(e.target.value)}
            className="w-full border border-s30-border rounded-lg px-3 py-2 text-xs text-p60-ink bg-white focus:outline-none focus:ring-2 focus:ring-s30"
          >
            {ENTERPRISE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-p60-ink mb-1">
            Business Cluster / Sector *
          </label>
          <input
            type="text"
            value={clusterSector}
            onChange={(e) => setClusterSector(e.target.value)}
            placeholder="e.g. Agro-Processing, Textiles, ICT"
            className="w-full border border-s30-border rounded-lg px-3 py-2 text-xs text-p60-ink focus:outline-none focus:ring-2 focus:ring-s30"
          />
        </div>
      </div>

      {/* Year of Registration & Reporting Year */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-p60-ink mb-1">
            Year of Registration
          </label>
          <input
            type="text"
            value={yearOfRegistration}
            onChange={(e) => setYearOfRegistration(e.target.value)}
            placeholder="e.g. 2024"
            className="w-full border border-s30-border rounded-lg px-3 py-2 text-xs text-p60-ink focus:outline-none focus:ring-2 focus:ring-s30"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-p60-ink mb-1">
            Year (Reporting / Cycle)
          </label>
          <input
            type="text"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            placeholder="e.g. 2026"
            className="w-full border border-s30-border rounded-lg px-3 py-2 text-xs text-p60-ink focus:outline-none focus:ring-2 focus:ring-s30"
          />
        </div>
      </div>

      {/* Gender, Age, Education */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-p60-ink mb-1">
            Gender
          </label>
          <select
            value={gender}
            onChange={(e) => setGender(e.target.value)}
            className="w-full border border-s30-border rounded-lg px-3 py-2 text-xs text-p60-ink bg-white focus:outline-none focus:ring-2 focus:ring-s30"
          >
            <option value="Female">Female</option>
            <option value="Male">Male</option>
            <option value="Mixed Group">Mixed Group</option>
            <option value="Prefer not to say">Prefer not to say</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-p60-ink mb-1">
            Age
          </label>
          <input
            type="number"
            min={0}
            max={120}
            value={age}
            onChange={(e) => setAge(e.target.value)}
            placeholder="e.g. 32"
            className="w-full border border-s30-border rounded-lg px-3 py-2 text-xs text-p60-ink focus:outline-none focus:ring-2 focus:ring-s30"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-p60-ink mb-1">
            Education
          </label>
          <select
            value={education}
            onChange={(e) => setEducation(e.target.value)}
            className="w-full border border-s30-border rounded-lg px-3 py-2 text-xs text-p60-ink bg-white focus:outline-none focus:ring-2 focus:ring-s30"
          >
            {EDUCATION_LEVELS.map((ed) => (
              <option key={ed} value={ed}>
                {ed}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Annual Turnover / Income */}
      <div>
        <label className="block text-xs font-semibold text-p60-ink mb-1">
          Annual Turnover / Income (₦)
        </label>
        <input
          type="number"
          min={0}
          step="any"
          value={annualTurnover}
          onChange={(e) => setAnnualTurnover(e.target.value)}
          placeholder="0"
          className="w-full border border-s30-border rounded-lg px-3 py-2 text-xs text-p60-ink focus:outline-none focus:ring-2 focus:ring-s30"
        />
      </div>

      {/* Registering Officer ID & Officer State */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-s30-border">
        <div>
          <label className="block text-xs font-semibold text-s30 mb-1">
            Registering Officer ID *
          </label>
          <input
            type="text"
            value={registeringOfficerId}
            onChange={(e) => setRegisteringOfficerId(e.target.value)}
            placeholder="e.g. OFF-ABJ-042"
            className="w-full border border-s30-border rounded-lg px-3 py-2 text-xs text-p60-ink focus:outline-none focus:ring-2 focus:ring-s30"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-s30 mb-1">
            Officer State *
          </label>
          <select
            value={officerState}
            onChange={(e) => setOfficerState(e.target.value)}
            className="w-full border border-s30-border rounded-lg px-3 py-2 text-xs text-p60-ink bg-white focus:outline-none focus:ring-2 focus:ring-s30"
          >
            {NIGERIAN_STATES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Optional GPS Location */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="block text-xs font-semibold text-p60-ink">
            GPS Location (Optional)
          </label>
          <button
            type="button"
            disabled={capturingGps}
            onClick={handleCaptureGps}
            className="text-[11px] font-semibold text-s30 bg-s30-soft hover:bg-s30 hover:text-white px-2.5 py-1 rounded-md border border-s30-border transition"
          >
            {capturingGps ? "Getting GPS..." : "Use Current GPS"}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <input
            type="text"
            value={gpsLat}
            onChange={(e) => setGpsLat(e.target.value)}
            placeholder="Latitude (e.g. 9.076479)"
            className="w-full border border-s30-border rounded-lg px-3 py-2 text-xs text-p60-ink focus:outline-none focus:ring-2 focus:ring-s30"
          />
          <input
            type="text"
            value={gpsLng}
            onChange={(e) => setGpsLng(e.target.value)}
            placeholder="Longitude (e.g. 7.398574)"
            className="w-full border border-s30-border rounded-lg px-3 py-2 text-xs text-p60-ink focus:outline-none focus:ring-2 focus:ring-s30"
          />
        </div>
      </div>

      {/* Upload Image */}
      <div>
        <label className="block text-xs font-semibold text-p60-ink mb-1">
          Upload Image (Beneficiary / Business / Premises)
        </label>
        <input
          type="file"
          accept="image/*"
          onChange={handleImageChange}
          className="w-full text-xs text-p60-muted file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-s30-border file:text-xs file:font-semibold file:bg-s30-soft file:text-s30 hover:file:bg-s30 hover:file:text-white"
        />
        {imagePreview && (
          <div className="mt-2 flex items-center gap-3">
            <img
              src={imagePreview}
              alt="Selected beneficiary/business preview"
              className="h-14 w-14 object-cover rounded-lg border border-s30-border"
            />
            <button
              type="button"
              onClick={() => {
                setImageFile(null);
                setImagePreview(null);
              }}
              className="text-xs text-red-600 hover:underline"
            >
              Remove image
            </button>
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-t10 hover:bg-t10-hover disabled:opacity-50 rounded-xl transition"
      >
        {submitting ? "Saving Registration..." : "Register Beneficiary / Business"}
      </button>

      {/* Verified Company Card Modal */}
      {showCompanyCard && matchedCompany?.found && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="registered-company-card-title"
        >
          <div className="w-full max-w-lg bg-white border border-s30-border rounded-2xl shadow-xl overflow-hidden">
            <div className="bg-s30 text-white px-6 py-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-white/75 font-semibold">
                  {matchedCompany.source || "Registered Company Record"}
                </p>
                <h3
                  id="registered-company-card-title"
                  className="text-base font-bold font-mono"
                >
                  {matchedCompany.rc_number}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCompanyCard(false)}
                className="px-3 py-1 text-xs font-semibold rounded-lg bg-white/15 hover:bg-white/25 transition"
              >
                Close
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="pb-3 border-b border-s30-border">
                <div className="text-lg font-bold text-p60-ink">
                  {matchedCompany.company_name || "—"}
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {matchedCompany.legal_status && (
                    <span className="px-2.5 py-0.5 rounded-full font-semibold bg-s30-soft text-s30">
                      {matchedCompany.legal_status}
                    </span>
                  )}
                  {matchedCompany.registration_year && (
                    <span className="px-2.5 py-0.5 rounded-full font-semibold bg-t10-soft text-t10">
                      Reg. Year: {matchedCompany.registration_year}
                    </span>
                  )}
                </div>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-p60-muted">
                    State
                  </dt>
                  <dd className="mt-0.5 font-medium text-p60-ink">
                    {matchedCompany.state || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-p60-muted">
                    Sector / Industry
                  </dt>
                  <dd className="mt-0.5 font-medium text-p60-ink">
                    {matchedCompany.sector || "—"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-p60-muted">
                    Registered Address
                  </dt>
                  <dd className="mt-0.5 font-medium text-p60-ink">
                    {matchedCompany.address || "—"}
                  </dd>
                </div>
              </dl>

              <div className="pt-3 border-t border-s30-border flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCompanyCard(false)}
                  className="px-3.5 py-1.5 font-semibold rounded-lg border border-s30-border text-p60-ink hover:bg-p60-bg transition"
                >
                  Done
                </button>
                <button
                  type="button"
                  onClick={() => downloadCompanyCardPdf(matchedCompany)}
                  className="px-4 py-1.5 font-semibold rounded-lg bg-s30 hover:bg-s30-hover text-white transition"
                >
                  Download PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}