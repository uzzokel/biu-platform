"use client";

import React, { useCallback, useEffect, useState } from "react";
import { DepartmentKpiForm } from "@/components/departments/DepartmentKpiForm";
import { DepartmentKpiTable } from "@/components/departments/DepartmentKpiTable";
import { ExcelUploadToolbar } from "@/components/shared/ExcelUploadToolbar";
import { ModuleNav } from "@/components/shared/ModuleNav";
import {
  createDepartmentKpi,
  deleteDepartmentKpi,
  getDepartmentKpis,
  getKpiTemplateUrl,
  uploadDepartmentKpisExcel,
} from "@/services/apiClient";
import { DepartmentKPI, DepartmentKPICreateInput } from "@/types/department";

const ORGANIZATION_DEPARTMENTS = [
 "Industrial Development Department",
  "Industrial Inspectorate Department",
  "Department of Weights and Measures",
  "Department of Trade",
  "Trademarks",
  "Patents and Designs",
  "Chemical and Non-Petrochemical Department",
  "Federal Procedure Inspectorate Service",
  "Commodities and Export",
  "Investment Promotion",
  "Policy, Planning, Research & Statistics",
  "Account and Finance",
  "Reform Coordination & Service Improvement",
  "Internal Audit",
  "Special Duties",
  "Human Resource Management",
  "General Service",
  "Procurement",
  "Legal Service",
  "Press and Public Relation Department",
  "Other (Custom Department)",
];

export default function HomePage() {
  const [kpis, setKpis] = useState<DepartmentKPI[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadKpis = useCallback(async () => {
    try {
      setError(null);
      const data = await getDepartmentKpis();
      setKpis(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load KPIs from backend."
      );
    }
  }, []);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const data = await getDepartmentKpis();
        if (active) {
          setError(null);
          setKpis(data);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load KPIs from backend."
          );
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (payload: DepartmentKPICreateInput) => {
    await createDepartmentKpi(payload);
    await loadKpis();
  };

  const handleDelete = async (id: number) => {
    await deleteDepartmentKpi(id);
    await loadKpis();
  };

  const handleExcelUpload = async (file: File) => {
    await uploadDepartmentKpisExcel(file);
    await loadKpis();
  };

  return (
    <main className="min-h-screen bg-p60-bg text-p60-ink p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <ModuleNav />
        </div>

        <header className="bg-s30 text-white border border-s30-border rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/15 text-white mb-2">
              Departmental KPIs
            </span>
            <h1 className="text-2xl font-bold text-white">
              Business Intelligence Unit (BIU)
            </h1>
            <p className="text-sm text-white/80 mt-1">
              Rolling M&E System — Departmental KPIs
            </p>
          </div>

          <ExcelUploadToolbar
            templateUrl={getKpiTemplateUrl()}
            onUploadFile={handleExcelUpload}
            onError={setError}
          />
        </header>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-4 rounded-xl">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-1">
            <DepartmentKpiForm
              departments={ORGANIZATION_DEPARTMENTS}
              onSubmitKpi={handleCreate}
            />
          </div>
          <div className="lg:col-span-2">
            <DepartmentKpiTable items={kpis} onDeleteKpi={handleDelete} />
          </div>
        </div>

        <footer className="bg-p60-surface border border-s30-border rounded-2xl px-6 py-4 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-p60-muted">
          <div>
            <span className="font-semibold text-s30">BIU Rolling M&E System</span>{" "}
            — Departmental Performance Register
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono">
            <span>{kpis.length} total KPI records</span>
            <span className="hidden sm:inline text-s30-border">|</span>
            <span>Modular Architecture: Departmental · State · Field ODK</span>
          </div>
        </footer>
      </div>
    </main>
  );
}