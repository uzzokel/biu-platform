// src/components/bi/PowerBIEmbed.tsx
"use client";

import React, { useEffect, useState } from "react";
import { getPowerBIEmbedUrl, POWERBI_REPORTS } from "@/lib/powerbiConfig";

interface PowerBIEmbedProps {
  title?: string;
  reportKey?: string;
  reportUrl?: string;
  height?: string;
}

export default function PowerBIEmbed({
  title,
  reportKey = "odk",
  reportUrl,
  height = "620px",
}: PowerBIEmbedProps) {
  const resolvedUrl =
    reportUrl ||
    (reportKey ? getPowerBIEmbedUrl(reportKey) : "") ||
    (process.env.NEXT_PUBLIC_POWERBI_EMBED_URL || "").trim();

  const [isLoading, setIsLoading] = useState(true);
  const [trackedUrl, setTrackedUrl] = useState(resolvedUrl);

  // Reset spinner during render when the report URL changes
  if (resolvedUrl !== trackedUrl) {
    setTrackedUrl(resolvedUrl);
    setIsLoading(true);
  }

  const heading =
    title || POWERBI_REPORTS[reportKey]?.label || "FMITI Executive Analytics Dashboard";

  // Fallback timeout so the spinner never hangs if an embed blocks load events
  useEffect(() => {
    if (!resolvedUrl || !isLoading) return;
    const timer = window.setTimeout(() => setIsLoading(false), 7000);
    return () => window.clearTimeout(timer);
  }, [resolvedUrl, isLoading]);

  return (
    <div className="flex w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 px-6 py-4 text-white">
        <div className="flex items-center gap-2">
          <span className="text-lg text-amber-400">📊</span>
          <h3 className="text-sm font-bold tracking-wide">{heading}</h3>
        </div>
        <div className="flex items-center gap-2">
          {resolvedUrl && (
            <a
              href={resolvedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md bg-slate-800 px-2.5 py-1 font-mono text-[10px] text-slate-300 transition hover:bg-slate-700"
            >
              Open in Power BI ↗
            </a>
          )}
          <span className="rounded-full bg-emerald-800 px-2.5 py-1 text-[11px] font-semibold uppercase text-emerald-200">
            Power BI
          </span>
        </div>
      </div>

      <div className="relative w-full bg-slate-50" style={{ height }}>
        {resolvedUrl ? (
          <>
            {isLoading && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-900/10 backdrop-blur-sm">
                <div className="mb-2 h-8 w-8 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent" />
                <p className="text-xs font-bold text-slate-700">
                  Connecting to Power BI...
                </p>
              </div>
            )}
            <iframe
              key={resolvedUrl}
              title={heading}
              src={resolvedUrl}
              className="h-full w-full border-0"
              allowFullScreen
              onLoad={() => setIsLoading(false)}
            />
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center text-slate-500">
            <span className="mb-3 text-4xl">📈</span>
            <p className="text-sm font-semibold text-slate-700">
              No Power BI Report ID Configured for “{reportKey}”
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              Add a <code className="rounded bg-slate-100 px-1.5 py-0.5">reportId</code> in{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5">src/lib/powerbiConfig.ts</code>{" "}
              or pass a direct <code className="rounded bg-slate-100 px-1.5 py-0.5">reportUrl</code>.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}