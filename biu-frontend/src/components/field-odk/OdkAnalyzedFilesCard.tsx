"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  deleteAnalyzedFile,
  getAnalyzedFileDownloadUrl,
  listAnalyzedFiles,
  uploadAnalyzedFile,
} from "@/lib/odkAnalyzedFilesApi";
import type { OdkAnalyzedFile } from "@/types/odkAnalyzedFile";
import { useAuth } from "@/components/auth/AuthProvider";
import { getCapabilities, normalizeRole } from "@/lib/rbac";

function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, idx);
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function OdkAnalyzedFilesCard() {
  const { user: __rbacUser } = useAuth();
  const __rbacCaps = getCapabilities(normalizeRole(__rbacUser?.role));
  const canDelete = __rbacCaps.mutations === "all";
  const canExport = __rbacCaps.exportPrint;

  const [files, setFiles] = useState<OdkAnalyzedFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [reportingPeriod, setReportingPeriod] = useState("Q4 2026");
  const [uploadedBy, setUploadedBy] = useState("");
  const [notes, setNotes] = useState("");
  const [search, setSearch] = useState("");

  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const refreshFiles = useCallback(async (searchTerm?: string) => {
    setLoading(true);
    try {
      const rows = await listAnalyzedFiles({ search: searchTerm });
      setFiles(rows);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to load analyzed files.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (active) {
        void refreshFiles();
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [refreshFiles]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setFeedback({ type: "err", text: "Choose an .xlsx or .csv file first." });
      return;
    }

    setUploading(true);
    setFeedback(null);
    try {
      const created = await uploadAnalyzedFile({
        file: selectedFile,
        reportingPeriod,
        uploadedBy,
        notes,
      });
      setFiles((prev) => [created, ...prev]);
      setSelectedFile(null);
      setNotes("");
      setFeedback({
        type: "ok",
        text: `Uploaded ${created.original_filename}.`,
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Upload failed.",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (row: OdkAnalyzedFile) => {
    if (!canDelete) return;
    setDeletingId(row.id);
    setFeedback(null);
    try {
      await deleteAnalyzedFile(row.id);
      setFiles((prev) => prev.filter((f) => f.id !== row.id));
      setFeedback({ type: "ok", text: `Deleted ${row.original_filename}.` });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Delete failed.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Analyzed Field Data (Excel / CSV)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Centralized storage for cleaned ODK exports with download and cleanup controls.
          </p>
        </div>
        <span className="text-xs font-mono text-slate-500">
          {files.length} files
        </span>
      </div>

      <form
        onSubmit={handleUpload}
        className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200"
      >
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Spreadsheet (.xlsx or .csv)
          </label>
          <input
            type="file"
            accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            className="w-full text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-900 file:text-white file:font-semibold hover:file:bg-slate-800"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Reporting Period
          </label>
          <input
            type="text"
            value={reportingPeriod}
            onChange={(e) => setReportingPeriod(e.target.value)}
            placeholder="Q4 2026"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Uploaded By
          </label>
          <input
            type="text"
            value={uploadedBy}
            onChange={(e) => setUploadedBy(e.target.value)}
            placeholder="Analyst name / ID"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          />
        </div>

        <div className="md:col-span-3">
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Notes
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Cleaning rules, state coverage, or sheet summary..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          />
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={uploading || !selectedFile}
            className="w-full rounded-xl bg-slate-900 text-white py-2 px-4 text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 transition"
          >
            {uploading ? "Uploading..." : "Upload File"}
          </button>
        </div>
      </form>

      {feedback && (
        <p
          className={`text-xs rounded-lg px-3 py-2 border ${
            feedback.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-700 border-red-200"
          }`}
        >
          {feedback.text}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by filename, notes, or analyst..."
          className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
        />
        <button
          type="button"
          onClick={() => void refreshFiles(search)}
          className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-50"
        >
          Search
        </button>
        {search && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              void refreshFiles("");
            }}
            className="px-3 py-1.5 rounded-lg text-xs text-slate-600 hover:bg-slate-100"
          >
            Clear
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
            <tr>
              <th className="p-3">File</th>
              <th className="p-3">Period</th>
              <th className="p-3 text-right">Size</th>
              <th className="p-3">Uploaded By</th>
              <th className="p-3">Uploaded At</th>
              <th className="p-3 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-slate-400">
                  Loading files...
                </td>
              </tr>
            ) : files.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-slate-400">
                  No analyzed ODK files uploaded yet.
                </td>
              </tr>
            ) : (
              files.map((row) => {
                const isDeleting = deletingId === row.id;
                return (
                  <tr key={row.id} className="hover:bg-slate-50 align-top">
                    <td className="p-3">
                      <div className="font-semibold text-slate-900">
                        {row.original_filename}
                      </div>
                      {row.notes && (
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {row.notes}
                        </div>
                      )}
                    </td>
                    <td className="p-3 font-mono text-slate-600 whitespace-nowrap">
                      {row.reporting_period || "â€”"}
                    </td>
                    <td className="p-3 text-right font-mono text-slate-600 whitespace-nowrap">
                      {formatBytes(row.file_size)}
                    </td>
                    <td className="p-3 text-slate-700 whitespace-nowrap">
                      {row.uploaded_by || "â€”"}
                    </td>
                    <td className="p-3 font-mono text-slate-500 whitespace-nowrap">
                      {new Date(row.uploaded_at).toLocaleString()}
                    </td>
                    <td className="p-3 text-center whitespace-nowrap space-x-3">
                      {canExport && (
                        <a
                          href={getAnalyzedFileDownloadUrl(row.id)}
                          download
                          className="text-slate-900 hover:underline font-semibold"
                        >
                          Download
                        </a>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => void handleDelete(row)}
                          className="text-red-600 hover:underline font-medium disabled:opacity-40"
                        >
                          {isDeleting ? "Deleting..." : "Delete"}
                        </button>
                      )}
                      {!canExport && !canDelete && (
                        <span className="text-slate-400">Read-only</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}