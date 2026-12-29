"use client";

import React, { useEffect, useState } from "react";
import { ModuleNav } from "@/components/shared/ModuleNav";
import { ExcelUploadToolbar } from "@/components/shared/ExcelUploadToolbar";
import { BeneficiaryRegistrationForm } from "@/components/beneficiaries/BeneficiaryRegistrationForm";
import { BeneficiaryRegistryTable } from "@/components/beneficiaries/BeneficiaryRegistryTable";
import {
  createBeneficiary,
  deleteBeneficiary,
  getBeneficiaries,
  downloadBeneficiariesExcel,
  getBeneficiaryTemplateUrl,
  lookupParastatalRc,
  uploadBeneficiariesExcel,
} from "@/services/apiClient";
import { BeneficiaryCreateInput, BeneficiaryRecord } from "@/types/beneficiary";
import { useAuth } from "@/components/auth/AuthProvider";
import { getCapabilities, normalizeRole } from "@/lib/rbac";

export default function BeneficiariesPage() {
  const { user: __rbacUser } = useAuth();
  const __rbacCaps = getCapabilities(normalizeRole(__rbacUser?.role));
  const canDelete = __rbacCaps.mutations === "all";
  const [records, setRecords] = useState<BeneficiaryRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [selectedRecord, setSelectedRecord] = useState<BeneficiaryRecord | null>(
    null
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [filterOfficerId, setFilterOfficerId] = useState("");
  const [filterOfficerState, setFilterOfficerState] = useState("ALL");
  const [filterState, setFilterState] = useState("ALL");
  const [filterYear, setFilterYear] = useState("ALL");

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const data = await getBeneficiaries({
          search: searchQuery,
          officerId: filterOfficerId,
          officerState: filterOfficerState,
          state: filterState,
          year: filterYear,
        });
        if (!cancelled) {
          setRecords(data);
          setError(null);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load beneficiary records."
          );
          setLoading(false);
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [
    searchQuery,
    filterOfficerId,
    filterOfficerState,
    filterState,
    filterYear,
    refreshTick,
  ]);

  const handleSubmitRecord = async (payload: BeneficiaryCreateInput) => {
    await createBeneficiary(payload);
    setLoading(true);
    setRefreshTick((t) => t + 1);
  };

  const handleDeleteRecord = async (id: number) => {
    if (!canDelete) return;
    await deleteBeneficiary(id);
    if (selectedRecord?.id === id) {
      setSelectedRecord(null);
    }
    setLoading(true);
    setRefreshTick((t) => t + 1);
  };

  const handleExcelUpload = async (file: File) => {
    setError(null);
    await uploadBeneficiariesExcel(file);
    setLoading(true);
    setRefreshTick((t) => t + 1);
  };

  return (
    <main className="min-h-screen bg-p60-bg text-p60-ink p-6 md:p-10">
      <div className="max-w-7xl mx-auto space-y-6">
        <ModuleNav />

        <header className="bg-p60-surface border border-s30-border rounded-2xl p-6 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <span className="inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-s30-soft text-s30 mb-2">
              Beneficiary & Enterprise Intake
            </span>
            <h1 className="text-2xl font-bold text-s30">
              Beneficiaries & Individual Business Registry
            </h1>
            <p className="text-sm text-p60-muted mt-1">
              Capture beneficiary/business profiles, RC lookup, officer tracking, optional GPS, and photos.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <ExcelUploadToolbar
              templateUrl={getBeneficiaryTemplateUrl()}
              onUploadFile={handleExcelUpload}
              onError={setError}
            />
            <button type="button" onClick={() => void downloadBeneficiariesExcel({
                search: searchQuery,
                officerId: filterOfficerId,
                officerState: filterOfficerState,
                state: filterState,
                year: filterYear,
              })} className="px-3.5 py-2 text-xs font-semibold text-white bg-s30 hover:bg-s30-hover rounded-lg transition">
              Export Filtered
            </button>
            <button type="button" onClick={() => void downloadBeneficiariesExcel()} className="px-3.5 py-2 text-xs font-semibold text-s30 bg-s30-soft hover:bg-s30 hover:text-white border border-s30-border rounded-lg transition">
              Export All
            </button>
            <span className="inline-flex items-center px-3 py-1.5 rounded-xl text-xs font-semibold bg-t10-soft text-t10">
              {records.length} Registered
            </span>
          </div>
        </header>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-4 rounded-xl">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-1">
            <BeneficiaryRegistrationForm
              onSubmitRecord={handleSubmitRecord}
              onLookupRc={lookupParastatalRc}
            />
          </div>
          <div className="lg:col-span-2">
            <BeneficiaryRegistryTable
              records={records}
              loading={loading}
              searchQuery={searchQuery}
              filterOfficerId={filterOfficerId}
              filterOfficerState={filterOfficerState}
              filterState={filterState}
              filterYear={filterYear}
              onSearchQueryChange={setSearchQuery}
              onFilterOfficerIdChange={setFilterOfficerId}
              onFilterOfficerStateChange={setFilterOfficerState}
              onFilterStateChange={setFilterState}
              onFilterYearChange={setFilterYear}
              onDeleteRecord={handleDeleteRecord}
              onSelectRecord={setSelectedRecord}
            />
          </div>
        </div>
      </div>
    </main>
  );
}