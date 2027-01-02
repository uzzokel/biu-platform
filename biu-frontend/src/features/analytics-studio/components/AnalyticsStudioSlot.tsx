import React, { useMemo, useState } from "react";
import type { Scope } from "../types/studio";
import { useStudioState } from "../hooks/useStudioState";
import { QuartoEmbedPanel } from "./QuartoEmbedPanel";
import { LiveStudioStreamDeck } from "./LiveStudioStreamDeck";
import { StudioDataPreview } from "./StudioDataPreview";

interface AnalyticsStudioSlotProps {
  scope: Scope;
  quartoReportSlot?: React.ReactNode;
}

const studioColumnNames = (cols: unknown): string[] => {
  if (!Array.isArray(cols)) return [];
  return cols
    .map((c) => {
      if (typeof c === "string") return c;
      if (c && typeof c === "object") {
        const rec = c as Record<string, unknown>;
        const candidate = rec.name ?? rec.key ?? rec.column ?? rec.field ?? rec.label;
        return typeof candidate === "string" ? candidate : "";
      }
      return "";
    })
    .filter((name): name is string => Boolean(name));
};

export const AnalyticsStudioSlot: React.FC<AnalyticsStudioSlotProps> = ({
  scope,
  quartoReportSlot,
}) => {
  const {
    state,
    loading,
    saving,
    error,
    uploadDataset,
    addSlot,
    updateSlot,
    saveNow,
    setMode,
    removeSlot,
  } = useStudioState(scope);

  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [clearNonce, setClearNonce] = useState(0);

  const handleRemoveSlot = (slotId: string) => {
    removeSlot(slotId);
    if (selectedSlotId === slotId) {
      setSelectedSlotId(null);
    }
  };
  const selectedSlot =
    state.slots.find((s) => s.slotId === selectedSlotId) ?? state.slots[0];

  const categoricalSummaries = useMemo(() => {
    const rows = state.rows ?? [];
    if (!rows.length) return [];

    const totalRows = rows.length;
    const nonNumericCols = state.columns
      .filter((c) => c.type !== "numeric")
      .map((c) => c.name)
      .slice(0, 4);

    return nonNumericCols.map((column) => {
      const counts = new Map<string, number>();
      for (const row of rows) {
        const key = String(row[column] ?? "Unspecified").trim() || "Unspecified";
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      const items = Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([label, count]) => ({
          label,
          count,
          share: totalRows > 0 ? count / totalRows : 0,
        }));
      return { column, items };
    });
  }, [state.columns, state.rows]);

  const handleRefreshClear = () => {
    setSelectedSlotId(null);
    setClearNonce((n) => n + 1);
  };

  const handleExportSummary = () => {
    const title = state.header?.title || "BIU Executive Analytics Outline";
    const lines = [
      `# ${title}`,
      state.header?.subtitle ? `_${state.header.subtitle}_` : "",
      `- Scope: ${scope}`,
      `- Dataset: ${state.filename ?? "None"} (${state.rowCount ?? 0} rows)`,
      `- Slots configured: ${state.slots.length}`,
      "",
      "## Configured Slots",
      ...state.slots.map(
        (s) =>
          `- **${s.title}** (${s.band} / ${s.chartType}) -> ${
            s.column ?? s.yColumn ?? "unbound"
          }`
      ),
    ].filter(Boolean);

    const blob = new Blob([lines.join("\n")], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `biu-studio-${scope}-summary.md`;
    link.click();
    URL.revokeObjectURL(url);
    window.print();
  };

  const header = {
    title: state.header?.title ?? "BIU Executive Analytics Outline",
    subtitle: state.header?.subtitle ?? "Institutional reporting",
    imageUrl:
      state.header?.imageUrl ?? "/national-emblem-symbol_141130-4720.jpg",
  };

  const previewRows =
    state.previewRows && state.previewRows.length > 0
      ? state.previewRows
      : (state.rows ?? []).slice(0, 4);

  if (String(state.mode) === "quarto") {
    return (
      <div
        className="analytics-studio-shell flex flex-col gap-4 rounded-2xl p-3"
        style={{ backgroundColor: "#09131F", color: "#F8FAFC" }}
      >
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-700 bg-[#0F2032] px-3 py-2">
          <span className="text-xs font-semibold text-slate-200">Analytics View</span>
          <div className="inline-flex rounded-lg border border-slate-600 bg-slate-900 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMode("quarto")}
              className={`rounded-md px-3 py-1 transition ${String(state.mode) === "quarto" ? "bg-sky-600 text-white" : "text-slate-300 hover:text-white"}`}
            >
              Quarto
            </button>
            <button
              type="button"
              onClick={() => setMode("studio")}
              className={`rounded-md px-3 py-1 transition ${String(state.mode) === "studio" ? "bg-sky-600 text-white" : "text-slate-300 hover:text-white"}`}
            >
              Live Studio
            </button>
          </div>
        </div>
        <div
          className="min-w-0 flex-1 rounded-xl border p-4"
          style={{
            backgroundColor: "#13263A",
            borderColor: "#243B53",
            color: "#F8FAFC",
          }}
        >
          {quartoReportSlot ?? <QuartoEmbedPanel />}
        </div>
      </div>
    );
  }

  return (
    <div
      className="analytics-studio-shell flex flex-col gap-4 rounded-2xl p-3"
      style={{ backgroundColor: "#09131F", color: "#F8FAFC" }}
    >
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-700 bg-[#0F2032] px-3 py-2">
          <span className="text-xs font-semibold text-slate-200">Analytics View</span>
          <div className="inline-flex rounded-lg border border-slate-600 bg-slate-900 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMode("quarto")}
              className={`rounded-md px-3 py-1 transition ${String(state.mode) === "quarto" ? "bg-sky-600 text-white" : "text-slate-300 hover:text-white"}`}
            >
              Quarto
            </button>
            <button
              type="button"
              onClick={() => setMode("studio")}
              className={`rounded-md px-3 py-1 transition ${String(state.mode) === "studio" ? "bg-sky-600 text-white" : "text-slate-300 hover:text-white"}`}
            >
              Live Studio
            </button>
          </div>
        </div>
      <main className="min-w-0 flex-1 space-y-3">
        {loading && (
          <div className="text-xs" style={{ color: "#CBD5E1" }}>
            Loading studio state...
          </div>
        )}
        {error && (
          <div
            className="rounded-lg border px-3 py-2 text-xs"
            style={{
              backgroundColor: "#450A0A",
              borderColor: "#DC2626",
              color: "#FECACA",
            }}
          >
            {error}
          </div>
        )}

                <header className="sticky top-0 z-20 rounded-xl border border-slate-700 bg-[#0F2032] px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold tracking-wide text-white">
              BIU Live Studio
            </h2>
            <span className="text-xs text-slate-400">
              {state.filename ? `${(state.rows?.length ?? 0)} rows · ${state.filename}` : "No dataset loaded"}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto]">
            <input
              type="text"
              defaultValue={scope}
              placeholder="Analysis name (e.g. Q4 Impact)"
              aria-label="Analysis name"
              className="rounded-md border border-slate-600 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
            />
            <input
              type="text"
              defaultValue={state.filename ?? ""}
              placeholder="Table name (e.g. survey_clean)"
              aria-label="Table name"
              className="rounded-md border border-slate-600 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
            />
            <button
              type="button"
              onClick={() => (() => { if (typeof setClearNonce === "function") { setClearNonce((n: number) => n + 1); } })()}
              className="rounded-md border border-rose-700/70 bg-rose-950/60 px-3 py-1.5 text-xs text-rose-200 hover:bg-rose-900/70"
            >
              Delete Data
            </button>
            <label className="cursor-pointer rounded-md border border-sky-600/70 bg-sky-900/50 px-3 py-1.5 text-center text-xs text-sky-100 hover:bg-sky-800/60">
              Upload New Data
              <input
                type="file"
                accept=".csv,.xlsx,.xls,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) uploadDataset(file);
                  e.currentTarget.value = "";
                }}
              />
            </label>
          </div>
        </header>

        <LiveStudioStreamDeck
          columns={studioColumnNames(state.columns)}
          rows={state.rows ?? []}
          storageScope={scope}
          tableName={state.filename ?? "Dataset"}
        />

        <StudioDataPreview
          tableName={state.filename ?? "Dataset Preview"}
          columns={studioColumnNames(state.columns)}
          rows={state.rows ?? []}
        />
      </main>
    </div>
  );
};