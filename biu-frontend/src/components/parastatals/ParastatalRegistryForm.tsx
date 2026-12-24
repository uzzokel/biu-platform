"use client";

import React, { useState } from "react";
import {
  FmitiAgency,
  NIGERIAN_STATES,
  ParastatalRecordCreateInput,
} from "@/types/parastatal";

interface ParastatalRegistryFormProps {
  agency: FmitiAgency;
  onSubmitRecord: (payload: ParastatalRecordCreateInput) => Promise<void>;
}

export function ParastatalRegistryForm({
  agency,
  onSubmitRecord,
}: ParastatalRegistryFormProps) {
  // Company / Registration Details
  const [companyName, setCompanyName] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [registrationDate, setRegistrationDate] = useState("2026-01-15");

  // Location & Classification
  const [state, setState] = useState<string>("Lagos");
  const [sector, setSector] = useState("Manufacturing & Agro-Processing");
  const [recordYear, setRecordYear] = useState("2026");
  const [address, setAddress] = useState("");

  // Departments-style KPI & Key Result Area
  const [keyResultArea, setKeyResultArea] = useState("");
  const [objective, setObjective] = useState("");
  const [kpiTitle, setKpiTitle] = useState("");
  const [baselineValue, setBaselineValue] = useState<number>(0);
  const [targetValue, setTargetValue] = useState<number>(100);
  const [achievedValue, setAchievedValue] = useState<number>(0);
  const [reportingPeriod, setReportingPeriod] = useState("Q4 2026");
  const [narrative, setNarrative] = useState("");

  // CAC-specific
  const [legalStatus, setLegalStatus] = useState("Private Limited (LTD)");
  const [shareCapital, setShareCapital] = useState<number>(1000000);

  // BOI-specific
  const [loanAmount, setLoanAmount] = useState<number>(50000000);
  const [disbursementStatus, setDisbursementStatus] = useState("Disbursed");
  const [activeStatus, setActiveStatus] = useState("Active");

  // General agency fields
  const [commodityOrProduct, setCommodityOrProduct] = useState("");
  const [certOrLicenseStatus, setCertOrLicenseStatus] = useState("Active License");
  const [employeeCount, setEmployeeCount] = useState<number>(25);

  // Dynamic Custom Attributes
  const [extraFields, setExtraFields] = useState<{ key: string; value: string }[]>([
    { key: "Inspection Officer", value: "" },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const denominator = Number(targetValue) - Number(baselineValue);
  const previewRate =
    denominator > 0
      ? Math.round(((Number(achievedValue) - Number(baselineValue)) / denominator) * 10000) / 100
      : Number(targetValue) > 0
      ? Math.round((Number(achievedValue) / Number(targetValue)) * 10000) / 100
      : 0;

  const handleAddExtraField = () => {
    setExtraFields([...extraFields, { key: "", value: "" }]);
  };

  const handleExtraFieldChange = (index: number, field: "key" | "value", val: string) => {
    const updated = [...extraFields];
    updated[index][field] = val;
    setExtraFields(updated);
  };

  const handleRemoveExtraField = (index: number) => {
    setExtraFields(extraFields.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    const extraPayloadObj: Record<string, string> = {};
    extraFields.forEach((item) => {
      if (item.key.trim()) {
        extraPayloadObj[item.key.trim()] = item.value.trim();
      }
    });

    try {
      await onSubmitRecord({
        parastatal_code: agency.code,
        company_name: companyName.trim(),
        registration_number: registrationNumber.trim(),
        registration_date: registrationDate,
        state,
        sector: sector.trim(),
        address: address.trim(),
        record_year: recordYear.trim(),
        key_result_area: keyResultArea.trim(),
        objective: objective.trim(),
        kpi_title: kpiTitle.trim(),
        baseline_value: Number(baselineValue),
        target_value: Number(targetValue),
        achieved_value: Number(achievedValue),
        reporting_period: reportingPeriod.trim(),
        narrative: narrative.trim(),
        legal_status: agency.code === "cac" ? legalStatus : "",
        share_capital: agency.code === "cac" ? Number(shareCapital) : 0,
        loan_amount: agency.code === "boi" ? Number(loanAmount) : 0,
        disbursement_status: agency.code === "boi" ? disbursementStatus : "",
        active_status: agency.code === "boi" ? activeStatus : "",
        commodity_or_product: agency.code !== "cac" && agency.code !== "boi" ? commodityOrProduct.trim() : "",
        cert_or_license_status: agency.code !== "cac" && agency.code !== "boi" ? certOrLicenseStatus.trim() : "",
        employee_count: agency.code !== "cac" && agency.code !== "boi" ? Number(employeeCount) : 0,
        extra_payload: extraPayloadObj,
      });

      setFeedback({
        type: "ok",
        text: `Logged record into ${agency.code.toUpperCase()} registry.`,
      });
      setCompanyName("");
      setRegistrationNumber("");
      setAddress("");
      setKeyResultArea("");
      setObjective("");
      setKpiTitle("");
      setBaselineValue(0);
      setAchievedValue(0);
      setNarrative("");
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to save parastatal record.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm"
    >
      <div className="border-b border-slate-100 pb-3">
        <h2 className="text-base font-bold text-slate-900">
          Capture: {agency.name}
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">{agency.category}</p>
      </div>

      {feedback && (
        <p
          className={`text-xs font-medium px-3 py-2 rounded-lg ${
            feedback.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {feedback.text}
        </p>
      )}

      {/* Company & Registration Details */}
      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1">
          Company Name
        </label>
        <input
          type="text"
          required
          placeholder="e.g. Nigerian Agro Allied Ventures Ltd"
          value={companyName}
          onChange={(e) => setCompanyName(e.target.value)}
          className="w-full border border-slate-300 rounded-xl p-2.5 text-sm font-semibold"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Registration Number
          </label>
          <input
            type="text"
            required
            placeholder="e.g. RC-987654"
            value={registrationNumber}
            onChange={(e) => setRegistrationNumber(e.target.value)}
            className="w-full border border-slate-300 rounded-xl p-2.5 text-sm font-mono"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Registration Date
          </label>
          <input
            type="date"
            required
            value={registrationDate}
            onChange={(e) => setRegistrationDate(e.target.value)}
            className="w-full border border-slate-300 rounded-xl p-2.5 text-sm font-mono"
          />
        </div>
      </div>

      {/* State, Sector & Record Year */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            State
          </label>
          <select
            value={state}
            onChange={(e) => setState(e.target.value)}
            className="w-full border border-slate-300 rounded-xl p-2.5 text-sm bg-slate-50"
          >
            {NIGERIAN_STATES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Sector
          </label>
          <input
            type="text"
            required
            value={sector}
            onChange={(e) => setSector(e.target.value)}
            className="w-full border border-slate-300 rounded-xl p-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Fiscal Year
          </label>
          <input
            type="text"
            required
            value={recordYear}
            onChange={(e) => setRecordYear(e.target.value)}
            className="w-full border border-slate-300 rounded-xl p-2.5 text-sm font-mono"
          />
        </div>
      </div>

      {/* KPIs & Key Result Areas (Mirrors Departments) */}
      <div className="border-t border-slate-100 pt-3 space-y-3">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Key Result Area & KPI Tracking
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Key Result Area (KRA)
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Industrial Output & Compliance"
              value={keyResultArea}
              onChange={(e) => setKeyResultArea(e.target.value)}
              className="w-full border border-slate-300 rounded-xl p-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Reporting Period
            </label>
            <input
              type="text"
              required
              placeholder="Q4 2026"
              value={reportingPeriod}
              onChange={(e) => setReportingPeriod(e.target.value)}
              className="w-full border border-slate-300 rounded-xl p-2.5 text-sm font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Objective
          </label>
          <input
            type="text"
            required
            placeholder="e.g. Expand compliant SME registrations"
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            className="w-full border border-slate-300 rounded-xl p-2.5 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            KPI Title
          </label>
          <input
            type="text"
            required
            placeholder="e.g. Annual Production Capacity / Compliance Score"
            value={kpiTitle}
            onChange={(e) => setKpiTitle(e.target.value)}
            className="w-full border border-slate-300 rounded-xl p-2.5 text-sm"
          />
        </div>

        <div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Baseline
              </label>
              <input
                type="number"
                min={0}
                step="any"
                required
                value={baselineValue}
                onChange={(e) => setBaselineValue(Number(e.target.value))}
                className="w-full border border-slate-300 rounded-xl p-2.5 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Target
              </label>
              <input
                type="number"
                min={0}
                step="any"
                required
                value={targetValue}
                onChange={(e) => setTargetValue(Number(e.target.value))}
                className="w-full border border-slate-300 rounded-xl p-2.5 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Achieved
              </label>
              <input
                type="number"
                min={0}
                step="any"
                required
                value={achievedValue}
                onChange={(e) => setAchievedValue(Number(e.target.value))}
                className="w-full border border-slate-300 rounded-xl p-2.5 text-sm font-mono"
              />
            </div>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Progress vs. Baseline:{" "}
            <span className="font-mono font-semibold text-slate-700">
              {previewRate}%
            </span>
          </p>
        </div>
      </div>

      {/* Agency-Specific Fields */}
      <div className="border-t border-slate-100 pt-3 space-y-3">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          {agency.code.toUpperCase()} Mandate Details
        </p>

        {agency.code === "cac" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Legal Status
              </label>
              <select
                value={legalStatus}
                onChange={(e) => setLegalStatus(e.target.value)}
                className="w-full border border-slate-300 rounded-xl p-2.5 text-sm bg-slate-50"
              >
                <option value="Private Limited (LTD)">Private Limited (LTD)</option>
                <option value="Public Limited (PLC)">Public Limited (PLC)</option>
                <option value="Business Name">Business Name</option>
                <option value="Incorporated Trustee">Incorporated Trustee</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Share Capital (₦)
              </label>
              <input
                type="number"
                min={0}
                value={shareCapital}
                onChange={(e) => setShareCapital(Number(e.target.value))}
                className="w-full border border-slate-300 rounded-xl p-2.5 text-sm font-mono"
              />
            </div>
          </div>
        )}

        {agency.code === "boi" && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Loan Approved (₦)
                </label>
                <input
                  type="number"
                  min={0}
                  value={loanAmount}
                  onChange={(e) => setLoanAmount(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Disbursement Status
                </label>
                <select
                  value={disbursementStatus}
                  onChange={(e) => setDisbursementStatus(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-sm bg-slate-50"
                >
                  <option value="Disbursed">Disbursed</option>
                  <option value="Approved - Pending Disbursement">Approved - Pending</option>
                  <option value="Under Review">Under Review</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Active Status
              </label>
              <select
                value={activeStatus}
                onChange={(e) => setActiveStatus(e.target.value)}
                className="w-full border border-slate-300 rounded-xl p-2.5 text-sm bg-slate-50"
              >
                <option value="Active">Active (Performing)</option>
                <option value="Non-Active">Non-Active (Default/Restructured)</option>
              </select>
            </div>
          </>
        )}

        {agency.code !== "cac" && agency.code !== "boi" && (
          <>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Commodity / Certified Product
              </label>
              <input
                type="text"
                placeholder="e.g. Processed Sesame Seeds / MANCAP Certified"
                value={commodityOrProduct}
                onChange={(e) => setCommodityOrProduct(e.target.value)}
                className="w-full border border-slate-300 rounded-xl p-2.5 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  License / Cert Status
                </label>
                <input
                  type="text"
                  value={certOrLicenseStatus}
                  onChange={(e) => setCertOrLicenseStatus(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Employee Count
                </label>
                <input
                  type="number"
                  min={0}
                  value={employeeCount}
                  onChange={(e) => setEmployeeCount(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-sm font-mono"
                />
              </div>
            </div>
          </>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Address / Location
          </label>
          <input
            type="text"
            placeholder="e.g. Central Business District, Abuja"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full border border-slate-300 rounded-xl p-2.5 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Narrative / Remarks
          </label>
          <textarea
            rows={2}
            value={narrative}
            onChange={(e) => setNarrative(e.target.value)}
            placeholder="Progress notes or inspection remarks..."
            className="w-full border border-slate-300 rounded-xl p-2.5 text-sm"
          />
        </div>
      </div>

      {/* Flexible Custom Attributes Builder */}
      <div className="border-t border-slate-100 pt-3 space-y-2">
        <div className="flex justify-between items-center">
          <label className="text-xs font-bold text-slate-700">
            Additional Custom Attributes
          </label>
          <button
            type="button"
            onClick={handleAddExtraField}
            className="text-[11px] bg-slate-100 text-slate-800 font-semibold px-2.5 py-1 rounded-lg hover:bg-slate-200 transition"
          >
            + Add Field
          </button>
        </div>

        {extraFields.map((field, index) => (
          <div key={index} className="flex gap-2 items-center">
            <input
              type="text"
              placeholder="Attribute Name"
              value={field.key}
              onChange={(e) => handleExtraFieldChange(index, "key", e.target.value)}
              className="w-1/2 border border-slate-300 rounded-lg p-2 text-xs"
            />
            <input
              type="text"
              placeholder="Value"
              value={field.value}
              onChange={(e) => handleExtraFieldChange(index, "value", e.target.value)}
              className="w-1/2 border border-slate-300 rounded-lg p-2 text-xs"
            />
            <button
              type="button"
              onClick={() => handleRemoveExtraField(index)}
              className="text-red-500 hover:text-red-700 font-bold px-2 py-1 text-xs"
            >
              ✕
            </button>
          </div>
        ))}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold py-2.5 rounded-xl transition disabled:opacity-50"
      >
        {submitting ? "Saving..." : `Save to ${agency.code.toUpperCase()} Register`}
      </button>
    </form>
  );
}