import { useCallback, useEffect, useRef, useState } from "react";
import type { ChartType, Scope, StudioSlot, StudioState } from "../types/studio";

const API_BASE = "/api/analytics/studio";

function defaultSlotForChart(chartType: ChartType, columns: StudioState["columns"]): StudioSlot {
  const numericCol = columns.find((c) => c.type === "numeric")?.name;
  const catCol =
    columns.find((c) => c.type === "categorical" || c.type === "boolean")?.name ??
    columns[0]?.name ??
    "category";
  const dateCol =
    columns.find((c) => c.type === "date")?.name ??
    columns.find((c) => /year|date|period/i.test(c.name))?.name;

  const slotId = `slot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  switch (chartType) {
    case "indicator":
      return {
        slotId,
        band: "kpi",
        chartType: "indicator",
        title: numericCol ? `${numericCol} vs Target` : "Target Attainment",
        column: numericCol,
        indicator: {
          achieved: numericCol
            ? { mode: "column", column: numericCol, aggregation: "latest" }
            : { mode: "static", value: 0 },
          target: { mode: "static", value: 100 },
          baseline: numericCol
            ? { mode: "column", column: numericCol, aggregation: "avg" }
            : { mode: "static", value: 50 },
          scaleMin: 0,
          scaleMax: 100,
        },
      };
    case "pie":
      return {
        slotId,
        band: "yearly",
        chartType: "pie",
        title: `${catCol} Share`,
        pie: {
          categoryColumn: catCol,
          valueColumn: numericCol,
          aggregation: numericCol ? "sum" : "count",
          topN: 6,
          showLegend: true,
        },
      };
    case "yoy_dual_line":
      return {
        slotId,
        band: "yoy",
        chartType: "yoy_dual_line",
        title: numericCol ? `${numericCol} YoY %` : "YoY Comparison",
        xColumn: dateCol ?? "year",
        yColumn: numericCol,
        yAxisLabel: "YoY %",
        referenceLine: { y: 0, label: "0%" },
      };
    case "table":
      return {
        slotId,
        band: "table",
        chartType: "table",
        title: "Data Preview",
      };
    case "card":
    default:
      return {
        slotId,
        band: "kpi",
        chartType: "card",
        title: numericCol ?? "KPI",
        column: numericCol,
        aggregation: "sum",
      };
  }
}

export function useStudioState(scope: Scope) {
  const [state, setState] = useState<StudioState>({
    scope,
    mode: "studio",
    activeDatasetId: null,
    datasetVersion: 0,
    columns: [],
    rows: [],
    slots: [],
    quarto: { available: false, status: "idle" },
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const loadState = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/${scope}/state`, { credentials: "include" });
      if (!res.ok) throw new Error(`Failed to load studio state (${res.status})`);
      const data = (await res.json()) as StudioState;
      setState({ ...data, scope, mode: data.mode ?? "studio" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load studio state");
    } finally {
      setLoading(false);
    }
  }, [scope]);

 useEffect(() => {
    let active = true;
    const run = async () => {
      if (!active) return;
      await loadState();
    };
    void run();
    return () => {
      active = false;
    };
  }, [loadState]);

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const persistLayout = useCallback(
    async (
      nextSlots?: StudioSlot[],
      datasetId?: string | null,
      overrides?: { header?: typeof state.header; quartoMode?: boolean }
    ) => {
      const current = stateRef.current;
      const slotsToSave = nextSlots ?? current.slots;
      const dsId = datasetId !== undefined ? datasetId : current.activeDatasetId;
      const headerToSave = overrides?.header ?? current.header;
      const quartoToSave = overrides?.quartoMode ?? Boolean(current.quartoMode);

      setSaving(true);
      setError(null);
      try {
        const res = await fetch(`${API_BASE}/${scope}/layout`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            activeDatasetId: dsId,
            slots: slotsToSave,
            header: headerToSave,
            quartoMode: quartoToSave,
          }),
        });
        if (!res.ok) throw new Error(`Failed to save layout (${res.status})`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save layout");
      } finally {
        setSaving(false);
      }
    },
    [scope]
  );

  const scheduleLayoutSave = useCallback(
    (nextSlots: StudioSlot[], datasetId?: string | null) => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        void persistLayout(nextSlots, datasetId);
      }, 350);
    },
    [persistLayout]
  );

  const uploadDataset = useCallback(
    async (file: File) => {
      setLoading(true);
      setError(null);
      try {
        const form = new FormData();
        form.append("file", file);
        const res = await fetch(`${API_BASE}/${scope}/upload`, {
          method: "POST",
          body: form,
          credentials: "include",
        });
        if (!res.ok) throw new Error(`Upload failed (${res.status})`);
        const uploaded = await res.json();
        setState((prev) => ({
          ...prev,
          activeDatasetId: uploaded.datasetId,
          datasetVersion: uploaded.version,
          filename: uploaded.filename,
          rowCount: uploaded.rowCount,
          columns: uploaded.columns ?? [],
          rows: uploaded.rows ?? [],
        }));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Upload failed");
      } finally {
        setLoading(false);
      }
    },
    [scope]
  );

  const addSlot = useCallback(
    (chartType: ChartType) => {
      const current = stateRef.current;
      const slot = defaultSlotForChart(chartType, current.columns);
      const normalizedBand: StudioSlot["band"] = chartType === "card" ? "kpi" : "chart";
      slot.band = normalizedBand;
      slot.chartType = chartType;
      slot.slotId = `${normalizedBand === "kpi" ? "kpi" : "chart"}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const nextSlots = [...current.slots, slot];
      setState((prev) => ({ ...prev, slots: nextSlots }));
      scheduleLayoutSave(nextSlots, current.activeDatasetId);
    },
    [scheduleLayoutSave]
  );

  const updateSlot = useCallback(
    (slotId: string, patch: Partial<StudioSlot>) => {
      setState((prev) => {
        const nextSlots = prev.slots.map((s) => (s.slotId === slotId ? { ...s, ...patch } : s));
        scheduleLayoutSave(nextSlots, prev.activeDatasetId);
        return { ...prev, slots: nextSlots };
      });
    },
    [scheduleLayoutSave]
  );

  const removeSlot = useCallback(
    (slotId: string) => {
      const current = stateRef.current;
      const nextSlots = current.slots.filter((s) => s.slotId !== slotId);
      setState((prev) => ({ ...prev, slots: nextSlots }));
      scheduleLayoutSave(nextSlots, current.activeDatasetId);
    },
    [scheduleLayoutSave]
  );

  const setMode = useCallback((mode: "studio" | "quarto") => {
    setState((prev) => ({ ...prev, mode }));
  }, []);

  return {
    state,
    loading,
    saving,
    error,
    reload: loadState,
    uploadDataset,
    addSlot,
    updateSlot,
    
    removeSlot,saveNow: () => persistLayout(state.slots, state.activeDatasetId),
    setMode,
  };
}

export async function uploadStudioLogo(file: File): Promise<{ url?: string; headerImageUrl?: string }> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch("/api/analytics/studio/branding/logo", {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    throw new Error(`Logo upload failed (${res.status})`);
  }
  return res.json();
}
