"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FieldOdkTable } from "@/components/field-odk/FieldOdkTable";
import { OdkAnalyzedFilesCard } from "@/components/field-odk/OdkAnalyzedFilesCard";
import { OdkFormManagerCard } from "@/components/field-odk/OdkFormManagerCard";
import { ModuleNav } from "@/components/shared/ModuleNav";
import {
  deleteOdkSubmission,
  getOdkForms,
  getOdkOpenRosaBaseUrl,
  getOdkSubmissions,
  registerOdkForm,
} from "@/services/apiClient";
import {
  OdkFormCreateInput,
  OdkFormDefinition,
  OdkSubmission,
} from "@/types/fieldOdk";
import { useAuth } from "@/components/auth/AuthProvider";
import { getCapabilities, normalizeRole } from "@/lib/rbac";

export default function FieldOdkPage() {
  const { user: __rbacUser } = useAuth();
  const __rbacCaps = getCapabilities(normalizeRole(__rbacUser?.role));
  const canDelete = __rbacCaps.mutations === "all";
  const [forms, setForms] = useState<OdkFormDefinition[]>([]);
  const [submissions, setSubmissions] = useState<OdkSubmission[]>([]);
  const [formIdFilter, setFormIdFilter] = useState("");
  const [periodFilter, setPeriodFilter] = useState("");
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (fId: string, period: string) => {
    try {
      setError(null);
      const [formList, subList] = await Promise.all([
        getOdkForms(),
        getOdkSubmissions({ formId: fId, reportingPeriod: period }),
      ]);
      setForms(formList);
      setSubmissions(subList);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load Field ODK telemetry data."
      );
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [formList, subList] = await Promise.all([
          getOdkForms(),
          getOdkSubmissions({ formId: "", reportingPeriod: "" }),
        ]);
        if (active) {
          setError(null);
          setForms(formList);
          setSubmissions(subList);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load Field ODK telemetry data."
          );
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleFilterChange = async (nextFormId: string, nextPeriod: string) => {
    setFormIdFilter(nextFormId);
    setPeriodFilter(nextPeriod);
    await loadData(nextFormId, nextPeriod);
  };

  const handleRegisterForm = async (payload: OdkFormCreateInput) => {
    await registerOdkForm(payload);
    await loadData(formIdFilter, periodFilter);
  };

  const handleDeleteSubmission = async (id: number) => {
    if (!canDelete) return;
    await deleteOdkSubmission(id);
    await loadData(formIdFilter, periodFilter);
  };

  return (
    <main className="min-h-screen bg-s30-soft text-p60-ink p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <ModuleNav />
        </div>

        <header className="bg-p60-surface border-2 border-s30 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-s30 text-white mb-2">
              Field ODK Telemetry
            </span>
            <h1 className="text-2xl font-bold text-s30">
              Mobile ODK Survey & Telemetry Hub
            </h1>
            <p className="text-sm text-p60-muted mt-1">
              Mobile-only ODK Collect submissions aggregated into one exportable register
            </p>
          </div>
        </header>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-4 rounded-xl">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-1">
            <OdkFormManagerCard
              forms={forms}
              openRosaBaseUrl={getOdkOpenRosaBaseUrl()}
              onRegisterForm={handleRegisterForm}
            />
          </div>
          <div className="lg:col-span-2">
            <FieldOdkTable
              items={submissions}
              forms={forms}
              selectedFormId={formIdFilter}
              selectedPeriod={periodFilter}
              onFilterChange={handleFilterChange}
              onDeleteSubmission={handleDeleteSubmission}
            />
          </div>
        </div>

        <OdkAnalyzedFilesCard />

        <footer className="bg-p60-surface border border-s30 rounded-2xl px-6 py-4 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-p60-muted">
          <div>
            <span className="font-semibold text-s30">BIU Field ODK Telemetry</span>{" "}
            — Unified Mobile Survey Register
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono">
            <span>{forms.length} registered forms</span>
            <span className="hidden sm:inline text-s30">|</span>
            <span>{submissions.length} matching submissions</span>
          </div>
        </footer>
      </div>
    </main>
  );
}