"use client";

import React, { useRef, useState } from "react";

interface ExcelUploadToolbarProps {
  templateUrl: string;
  onUploadFile: (file: File) => Promise<void>;
  onError: (message: string | null) => void;
  templateLabel?: string;
  uploadLabel?: string;
}

export function ExcelUploadToolbar({
  templateUrl,
  onUploadFile,
  onError,
  templateLabel = "Download Template (.xlsx)",
  uploadLabel = "Upload Excel",
}: ExcelUploadToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      onError(null);
      setUploading(true);
      await onUploadFile(file);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Excel upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <a
        href={templateUrl}
        className="px-4 py-2 text-xs font-medium text-s30 bg-s30-soft hover:bg-s30 hover:text-p60-surface border border-s30-border rounded-lg transition"
      >
        {templateLabel}
      </a>

      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx"
        onChange={handleFileChange}
        className="hidden"
      />

      <button
        type="button"
        disabled={uploading}
        onClick={() => fileInputRef.current?.click()}
        className="px-4 py-2 text-xs font-semibold text-p60-surface bg-t10 hover:bg-t10-hover disabled:opacity-50 rounded-lg transition"
      >
        {uploading ? "Uploading..." : uploadLabel}
      </button>
    </div>
  );
}