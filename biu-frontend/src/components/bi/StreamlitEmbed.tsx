"use client";

import React, { useEffect, useState } from "react";
import { getStreamlitApp } from "@/lib/streamlitConfig";

interface StreamlitEmbedProps {
  appKey: string;
  height?: string;
}

export default function StreamlitEmbed({
  appKey,
  height = "650px",
}: StreamlitEmbedProps) {
  const appConfig = getStreamlitApp(appKey);
  const currentUrl = appConfig?.url ?? "";

  const [isLoading, setIsLoading] = useState(true);
  const [trackedUrl, setTrackedUrl] = useState(currentUrl);

  // Reset spinner during render when the target app/URL changes
  if (currentUrl !== trackedUrl) {
    setTrackedUrl(currentUrl);
    setIsLoading(true);
  }

  // Fallback timeout so the spinner never hangs if an embed blocks load events
  useEffect(() => {
    if (!currentUrl || !isLoading) return;
    const timer = window.setTimeout(() => setIsLoading(false), 9000);
    return () => window.clearTimeout(timer);
  }, [currentUrl, isLoading]);

  if (!appConfig) {
    return (
      <div className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center text-slate-500">
        Streamlit application configuration for key “
        <code className="font-bold text-emerald-600">{appKey}</code>” was not found.
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between bg-emerald-900 px-6 py-4 text-white">
        <div className="flex items-center gap-2">
          <span className="text-lg text-emerald-400">🤖</span>
          <h3 className="text-sm font-bold tracking-wide">{appConfig.title}</h3>
        </div>
        <a
          href={appConfig.url}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-md bg-emerald-800 px-2.5 py-1 font-mono text-[10px] text-emerald-100 transition hover:bg-emerald-700"
        >
          Open App ↗
        </a>
      </div>

      <div className="relative w-full bg-slate-50" style={{ height }}>
        {isLoading && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-900/10 backdrop-blur-sm">
            <div className="mb-2 h-8 w-8 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent" />
            <p className="text-xs font-bold text-slate-700">
              Connecting to Streamlit Engine on Cloud...
            </p>
          </div>
        )}
        <iframe
          key={appConfig.url}
          title={appConfig.title}
          src={appConfig.url}
          className="h-full w-full border-0"
          allowFullScreen
          onLoad={() => setIsLoading(false)}
        />
      </div>
    </div>
  );
}