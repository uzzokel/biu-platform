"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ModuleNav } from "@/components/shared/ModuleNav";
import { ExcelUploadToolbar } from "@/components/shared/ExcelUploadToolbar";
import { ParastatalRegistryForm } from "@/components/parastatals/ParastatalRegistryForm";
import { ParastatalRegistryTable } from "@/components/parastatals/ParastatalRegistryTable";
import {
  createParastatalRecord,
  deleteParastatalRecord,
  downloadParastatalsExcel,
  getParastatalRecords,
  getParastatalTemplateUrl,
  uploadParastatalRecordsExcel,
} from "@/services/apiClient";
import {
  FMITI_AGENCIES,
  ParastatalRecord,
  ParastatalRecordCreateInput,
} from "@/types/parastatal";
import { useAuth } from "@/components/auth/AuthProvider";
import { getCapabilities, normalizeRole } from "@/lib/rbac";

export default function ParastatalsPage() {
  const { user: __rbacUser } = useAuth();
  const __rbacCaps = getCapabilities(normalizeRole(__rbacUser?.role));
  const canDelete = __rbacCaps.mutations === "all";
  const canExport = __rbacCaps.exportPrint;
  const [selectedParastatal, setSelectedParastatal] = useState<string>("cac");
  const [records, setRecords] = useState<ParastatalRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [filterState, setFilterState] = useState("ALL");
  const [filterSector, setFilterSector] = useState("ALL");
  const [filterYear, setFilterYear] = useState("ALL");

  const activeAgency =
    FMITI_AGENCIES.find((a) => a.code === selectedParastatal) ||
    FMITI_AGENCIES[0];

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      setError(null);
      const data = await getParastatalRecords({
        parastatal: selectedParastatal,
        state: filterState,
        sector: filterSector,
        year: filterYear,
        search: searchQuery,
      });
      setRecords(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load parastatal records."
      );
    } finally {
      setLoading(false);
    }
  }, [selectedParastatal, filterState, filterSector, filterYear, searchQuery]);

  useEffect(() => {
    let cancelled = false;

    const runFetch = async () => {
      try {
        const data = await getParastatalRecords({
          parastatal: selectedParastatal,
          state: filterState,
          sector: filterSector,
          year: filterYear,
          search: searchQuery,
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
              : "Failed to load parastatal records."
          );
          setLoading(false);
        }
      }
    };

    void runFetch();

    return () => {
      cancelled = true;
    };
  }, [selectedParastatal, filterState, filterSector, filterYear, searchQuery]);

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    void loadRecords();
  };

  const handleCreateRecord = async (payload: ParastatalRecordCreateInput) => {
    await createParastatalRecord(payload);
    await loadRecords();
  };

  const handleDeleteRecord = async (id: number) => {
    if (!canDelete) return;
    await deleteParastatalRecord(id);
    await loadRecords();
  };

  const handleParastatalExcelUpload = async (file: File) => {
    setError(null);
    await uploadParastatalRecordsExcel(file);
    await loadRecords();
  };

  return (
    <main className="min-h-screen bg-p60-bg text-p60-ink p-6 md:p-10">
      <div className="max-w-7xl mx-auto space-y-6">
        <ModuleNav />

        {/* Page Header + Excel Template / Upload / Export */}
        <header className="bg-p60-surface border border-s30-border rounded-2xl p-6 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <span className="inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-s30-soft text-s30 mb-2">
              FMITI Parastatals Slice
            </span>
            <h1 className="text-2xl font-bold text-s30">
              Parastatals Enterprise & KPI Registry
            </h1>
            <p className="text-sm text-p60-muted mt-1">
              Tracking all 16 FMITI parastatals across 36 states & FCT
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <ExcelUploadToolbar
              templateUrl={getParastatalTemplateUrl(selectedParastatal)}
              onUploadFile={handleParastatalExcelUpload}
              onError={setError}
            />

            {canExport && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    setError(null);
                    await downloadParastatalsExcel(selectedParastatal);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Export failed");
                  }
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-s30 hover:bg-s30-hover rounded-lg transition"
              >
                Export {selectedParastatatal.toUpperCase()} Excel
              </button>
            )}
          </div>
        </header>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-4 rounded-xl">
            {error}
          </div>
        )}

        {/* Parastatal Agency Selector */}
        <section className="bg-p60-surface border border-s30-border rounded-2xl p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label className="block text-xs font-semibold text-s30">
              Supervisory Agency / Parastatal
            </label>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-t10-soft text-t10">
              Active: {activeAgency.code.toUpperCase()}
            </span>
          </div>
          <select
            value={selectedParastatal}
            onChange={(e) => {
              setSelectedParastatal(e.target.value);
              setSearchQuery("");
              setFilterState("ALL");
              setFilterSector("ALL");
              setFilterYear("ALL");
            }}
            className="w-full border border-s30-border rounded-xl p-2.5 text-sm font-semibold text-p60-ink bg-p60-bg/40 focus:outline-none focus:ring-2 focus:ring-s30"
          >
            {FMITI_AGENCIES.map((agency) => (
              <option key={agency.code} value={agency.code}>
                {agency.icon} {agency.name} — {agency.category}
              </option>
            ))}
          </select>
        </section>

        {/* Form + Register Table */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-1">
            <ParastatalRegistryForm
              key={selectedParastatal}
              agency={activeAgency}
              onSubmitRecord={handleCreateRecord}
            />
          </div>
          <div className="lg:col-span-2">
            <ParastatalRegistryTable
              key={selectedParastatal}
              agency={activeAgency}
              records={records}
              loading={loading}
              searchQuery={searchQuery}
              filterState={filterState}
              filterSector={filterSector}
              filterYear={filterYear}
              onSearchQueryChange={setSearchQuery}
              onFilterStateChange={setFilterState}
              onFilterSectorChange={setFilterSector}
              onFilterYearChange={setFilterYear}
              onApplyFilters={handleApplyFilters}
              onDeleteRecord={handleDeleteRecord}
            />
          </div>
        </div>
      </div>
    </main>
  );
}