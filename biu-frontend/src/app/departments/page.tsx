"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ModuleNav } from "@/components/shared/ModuleNav";
import { DepartmentKpiForm } from "@/components/departments/DepartmentKpiForm";
import { DepartmentKpiTable } from "@/components/departments/DepartmentKpiTable";
import DepartmentsAnalyticsPanel from "@/components/bi/DepartmentsAnalyticsPanel";
import { useAuth } from "@/components/auth/AuthProvider";
import { getCapabilities, normalizeRole } from "@/lib/rbac";
import {
  createDepartmentKpi,
  deleteDepartmentKpi,
  getDepartmentKpis,
  getKpiTemplateUrl,
  uploadDepartmentKpisExcel,
} from "@/services/apiClient";
import type { DepartmentKPI, DepartmentKPICreateInput } from "@/types/department";

const DEFAULT_DEPARTMENTS = [
  "Industrial Development Department (IDD)",
  "Industrial Inspectorate Department (IID)",
  "Trade Department",
  "Investment Promotion Department",
  "Commodities and Export Department",
  "Weights and Measures Department",
  "Federal Produce Inspectorate Service (FPIS)",
  "Commercial Law Department (Trademarks, Patents, and Designs Registry)",
  "Human Resource Management",
  "Finance and Accounts",
  "Policy, Planning, Research, and Statistics (PPRS)",
  "Procurement",
  "Legal Services",
  "General Services",
  "Internal Audit",
  "Reform Coordination and Service Improvement",
  "Press and Public Relations",
];

export default function DepartmentsPage() {
  const { user } = useAuth();
  const role = normalizeRole(user?.role);
  const caps = getCapabilities(role);

  const canCreate = caps.mutations === "all" || caps.mutations === "inputs";
  const canDelete = caps.mutations === "all";
  const canShowAnalytics = caps.analyticsHub || caps.deptSpace === "full" || caps.deptSpace === "read";

  const [items, setItems] = useState<DepartmentKPI[]>([]);
  const [selectedDepartment, setSelectedDepartment] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadKpis = useCallback(async (deptFilter?: string) => {
    setLoading(true);
    setError(null);
    try {
      const rows = await getDepartmentKpis(
        deptFilter ? { departmentName: deptFilter } : undefined
      );
      setItems(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load departmental KPIs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      setLoading(true);
      setError(null);
      try {
        const rows = await getDepartmentKpis(
          selectedDepartment ? { departmentName: selectedDepartment } : undefined
        );
        if (!cancelled) {
          setItems(Array.isArray(rows) ? rows : []);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load departmental KPIs."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    run();

    return () => {
      cancelled = true;
    };
  }, [selectedDepartment]);

  const handleCreateKpi = async (payload: DepartmentKPICreateInput) => {
    if (!canCreate) {
      setError("Your role does not permit creating KPI records.");
      return;
    }
    await createDepartmentKpi(payload);
    await loadKpis(selectedDepartment || undefined);
  };

  const handleDeleteKpi = async (id: number) => {
    if (!canDelete) return;
    if (!canDelete) {
      setError("Only Superadmin can delete KPI records.");
      return;
    }
    await deleteDepartmentKpi(id);
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!canCreate) {
      setError("Your role does not permit uploading KPI records.");
      e.target.value = "";
      return;
    }

    setUploading(true);
    setError(null);
    setUploadNotice(null);
    try {
      const imported = await uploadDepartmentKpisExcel(file);
      const count = Array.isArray(imported) ? imported.length : 0;
      setUploadNotice(
        count > 0
          ? `Uploaded ${count} KPI record(s) from ${file.name}.`
          : `Uploaded ${file.name}.`
      );
      await loadKpis(selectedDepartment || undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload Excel template.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const departments = Array.from(
    new Set([
      ...DEFAULT_DEPARTMENTS,
      ...items.map((item) => item.department_name).filter(Boolean),
    ])
  );

  return (
    <div className="min-h-screen bg-[#f6f7f5] text-slate-900">
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-emerald-700">
              10-Module Workspace
            </p>
            <h1 className="text-lg font-bold text-slate-900">
              Departmental KPIs
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canCreate && (
              <>
                <a
                  href={getKpiTemplateUrl()}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Download Template
                </a>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
                >
                  {uploading ? "Uploading..." : "Upload Excel"}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleExcelUpload}
                  className="hidden"
                />
              </>
            )}

            {canShowAnalytics && (
              <>
                <button
                  type="button"
                  onClick={() => setShowAnalytics((v) => !v)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {showAnalytics ? "Hide Analytics Panel" : "Show Analytics Panel"}
                </button>
                <Link
                  href="/analytics"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Analytics Hub
                </Link>
              </>
            )}

            <Link
              href="/"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              TIIU Homepage
            </Link>
          </div>
        </header>

        <ModuleNav />

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <span>Filter Department:</span>
            <select
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
            >
              <option value="">All Departments</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => loadKpis(selectedDepartment || undefined)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Refresh Register
          </button>
        </div>

        {uploadNotice && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            {uploadNotice}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {canCreate && (
            <section className="lg:col-span-5">
              <DepartmentKpiForm
                departments={departments}
                onSubmitKpi={handleCreateKpi}
              />
            </section>
          )}

          <section className={canCreate ? "lg:col-span-7" : "lg:col-span-12"}>
            {loading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                Loading departmental KPI register...
              </div>
            ) : (
              <DepartmentKpiTable
                items={items}
                onDeleteKpi={canDelete ? handleDeleteKpi : undefined}
              />
            )}
          </section>
        </div>

        {canShowAnalytics && showAnalytics && (
          <section className="space-y-3 pt-2">
            <h2 className="text-base font-bold text-slate-900">
              Departmental Analytics
            </h2>
            <DepartmentsAnalyticsPanel />
          </section>
        )}
      </div>
    </div>
  );
}