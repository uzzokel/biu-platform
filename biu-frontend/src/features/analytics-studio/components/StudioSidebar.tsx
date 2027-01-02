import React, { useRef } from "react";
import type {
  AggregationType,
  ChartType,
  StudioHeaderMeta,
  StudioSlot,
  StudioState,
} from "../types/studio";

interface StudioSidebarProps {
  state: StudioState;
  selectedSlot?: StudioSlot;
  saving: boolean;
  uploadingLogo?: boolean;
  onUpload: (file: File) => void;
  onUploadLogo?: (file: File) => void;
  onUpdateHeader?: (patch: Partial<StudioHeaderMeta>) => void;
  onAddSlot: (chartType: ChartType) => void;
  onUpdateSlot: (slotId: string, patch: Partial<StudioSlot>) => void;
  onRemoveSlot?: (slotId: string) => void;
  onComputeSlot?: (slotId: string) => void;
  onSaveNow: () => void;
  onToggleMode: (mode: "studio" | "quarto") => void;
  onExportPdf: () => void;
}

const CHART_BUTTONS: { type: ChartType; label: string }[] = [
  { type: "card", label: "+ KPI Card" },
  { type: "indicator", label: "+ Radial Gauge" },
  { type: "pie", label: "+ Pie Chart" },
  { type: "donut", label: "+ Donut" },
  { type: "bar", label: "+ Bar" },
  { type: "histogram", label: "+ Histogram" },
  { type: "line", label: "+ Line" },
  { type: "area", label: "+ Area" },
  { type: "yoy_dual_line", label: "+ YoY Dual Line" },
  { type: "table", label: "+ Table" },
];

const DYNAMIC_CHART_TYPES: { type: ChartType; label: string }[] = [
  { type: "bar", label: "Bar" },
  { type: "histogram", label: "Histogram" },
  { type: "line", label: "Line" },
  { type: "area", label: "Area" },
  { type: "gauge", label: "Gauge" },
  { type: "indicator", label: "Indicator" },
  { type: "pie", label: "Pie" },
  { type: "donut", label: "Donut" },
  { type: "yoy_dual_line", label: "YoY Dual Line" },
  { type: "categorical", label: "Categorical" },
  { type: "table", label: "Table" },
];

export const StudioSidebar: React.FC<StudioSidebarProps> = ({
  state,
  selectedSlot,
  saving,
  uploadingLogo = false,
  onUpload,
  onUploadLogo,
  onUpdateHeader,
  onAddSlot,
  onUpdateSlot,
  
  onRemoveSlot,onComputeSlot,
  onSaveNow,
  onToggleMode,
  onExportPdf,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const numericColumns = state.columns.filter((c) => c.type === "numeric");
  const isKpiSlot = selectedSlot?.band === "kpi" || selectedSlot?.chartType === "card";

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onUpload(file);
    e.target.value = "";
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onUploadLogo) onUploadLogo(file);
    e.target.value = "";
  };

  return (
    <aside
      className="studio-sidebar no-print"
      style={{
        width: 300,
        display: "flex",
        flexDirection: "column",
        gap: 14,
        backgroundColor: "#EEF2F7",
        border: "1px solid #DCE3EC",
        borderRadius: 12,
        padding: 14,
        color: "#0F172A",
      }}
    >
      <div style={{ display: "flex", gap: 8 }}>
        <button
          type="button"
          onClick={() => onToggleMode("studio")}
          aria-pressed={state.mode === "studio"}
          style={{
            flex: 1,
            padding: "7px 10px",
            borderRadius: 8,
            border: "1px solid #16324F",
            backgroundColor: state.mode === "studio" ? "#16324F" : "#FFFFFF",
            color: state.mode === "studio" ? "#FFFFFF" : "#16324F",
            fontWeight: 600,
            fontSize: 12,
          }}
        >
          Live Studio
        </button>
        <button
          type="button"
          onClick={() => onToggleMode("quarto")}
          aria-pressed={state.mode === "quarto"}
          style={{
            flex: 1,
            padding: "7px 10px",
            borderRadius: 8,
            border: "1px solid #0F766E",
            backgroundColor: state.mode === "quarto" ? "#0F766E" : "#FFFFFF",
            color: state.mode === "quarto" ? "#FFFFFF" : "#0F766E",
            fontWeight: 600,
            fontSize: 12,
          }}
        >
          Quarto Report
        </button>
      </div>

      {/* Global Header & Branding */}
      <section
        style={{
          backgroundColor: "#FFFFFF",
          border: "1px solid #DCE3EC",
          borderRadius: 10,
          padding: 12,
          display: "flex",
          flexDirection: "column",
          gap: 8,
        }}
      >
        <h4 style={{ margin: 0, fontSize: 12, color: "#16324F", textTransform: "uppercase" }}>
          Header & Branding
        </h4>

        <label style={{ display: "block", fontSize: 12 }}>
          Title
          <input
            type="text"
            value={state.header?.title ?? ""}
            onChange={(e) => onUpdateHeader?.({ title: e.target.value })}
            placeholder="BIU Executive Studio"
            style={{
              width: "100%",
              marginTop: 4,
              padding: "6px 8px",
              borderRadius: 6,
              border: "1px solid #DCE3EC",
              backgroundColor: "#F6F8FB",
            }}
          />
        </label>

        <label style={{ display: "block", fontSize: 12 }}>
          Subtitle
          <input
            type="text"
            value={state.header?.subtitle ?? ""}
            onChange={(e) => onUpdateHeader?.({ subtitle: e.target.value })}
            placeholder="Institutional reporting view"
            style={{
              width: "100%",
              marginTop: 4,
              padding: "6px 8px",
              borderRadius: 6,
              border: "1px solid #DCE3EC",
              backgroundColor: "#F6F8FB",
            }}
          />
        </label>

        <input
          ref={logoInputRef}
          type="file"
          accept=".png,.jpg,.jpeg,.webp,.svg"
          onChange={handleLogoChange}
          style={{ display: "none" }}
        />
        <button
          type="button"
          disabled={uploadingLogo}
          onClick={() => logoInputRef.current?.click()}
          style={{
            padding: "6px 10px",
            borderRadius: 6,
            border: "1px solid #16324F",
            backgroundColor: "#FFFFFF",
            color: "#16324F",
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          {uploadingLogo ? "Uploading Logo..." : "Upload Header Logo"}
        </button>
      </section>

      {/* Dataset */}
      <section
        style={{
          backgroundColor: "#FFFFFF",
          border: "1px solid #DCE3EC",
          borderRadius: 10,
          padding: 12,
        }}
      >
        <h4 style={{ margin: "0 0 8px", fontSize: 12, color: "#16324F", textTransform: "uppercase" }}>
          Dataset ({state.scope})
        </h4>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx"
          onChange={handleFileChange}
          style={{ display: "none" }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          style={{
            width: "100%",
            padding: "7px 10px",
            borderRadius: 6,
            border: "none",
            backgroundColor: "#16324F",
            color: "#FFFFFF",
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          Upload CSV / XLSX
        </button>
        {state.filename && (
          <div style={{ fontSize: 12, marginTop: 6, color: "#475569" }}>
            <strong style={{ color: "#0F172A" }}>{state.filename}</strong> (v{state.datasetVersion},{" "}
            {state.rowCount ?? state.rows.length} rows)
          </div>
        )}
      </section>

      {/* Add Visualization */}
      <section
        style={{
          backgroundColor: "#FFFFFF",
          border: "1px solid #DCE3EC",
          borderRadius: 10,
          padding: 12,
        }}
      >
        <h4 style={{ margin: "0 0 8px", fontSize: 12, color: "#16324F", textTransform: "uppercase" }}>
          Add Visualization
        </h4>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {CHART_BUTTONS.map((btn) => (
            <button
              key={btn.type}
              type="button"
              onClick={() => onAddSlot(btn.type)}
              style={{
                padding: "5px 8px",
                borderRadius: 6,
                border: "1px solid #DCE3EC",
                backgroundColor: "#F6F8FB",
                color: "#16324F",
                fontSize: 11,
                fontWeight: 500,
              }}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </section>

      {/* Contextual Slot Settings */}
      {selectedSlot && (
        <section
          style={{
            backgroundColor: "#FFFFFF",
            border: "1px solid #DCE3EC",
            borderRadius: 10,
            padding: 12,
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h4 style={{ margin: 0, fontSize: 12, color: "#0F766E", textTransform: "uppercase" }}>
              Slot Settings ({selectedSlot.slotId})
            </h4>
            {onRemoveSlot && (
              <button
                type="button"
                onClick={() => onRemoveSlot(selectedSlot.slotId)}
                style={{
                  padding: "3px 8px",
                  borderRadius: 6,
                  border: "1px solid #FCA5A5",
                  backgroundColor: "#FEF2F2",
                  color: "#B91C1C",
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Delete Selected Slot
              </button>
            )}
          </div>

          <label style={{ display: "block", fontSize: 12 }}>
            Title
            <input
              type="text"
              value={selectedSlot.title}
              onChange={(e) => onUpdateSlot(selectedSlot.slotId, { title: e.target.value })}
              style={{
                width: "100%",
                marginTop: 4,
                padding: "6px 8px",
                borderRadius: 6,
                border: "1px solid #DCE3EC",
                backgroundColor: "#F6F8FB",
              }}
            />
          </label>

          {selectedSlot.band === "chart" && (
            <label style={{ display: "block", fontSize: 12 }}>
              Chart Type
              <select
                value={selectedSlot.chartType}
                onChange={(e) =>
                  onUpdateSlot(selectedSlot.slotId, { chartType: e.target.value as ChartType })
                }
                style={{
                  width: "100%",
                  marginTop: 4,
                  padding: "6px 8px",
                  borderRadius: 6,
                  border: "1px solid #DCE3EC",
                  backgroundColor: "#F6F8FB",
                }}
              >
                {DYNAMIC_CHART_TYPES.map((opt) => (
                  <option key={opt.type} value={opt.type}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          {isKpiSlot && (
            <>
              <label style={{ display: "block", fontSize: 12 }}>
                Numeric Column
                <select
                  value={selectedSlot.column ?? ""}
                  onChange={(e) =>
                    onUpdateSlot(selectedSlot.slotId, { column: e.target.value || null })
                  }
                  style={{
                    width: "100%",
                    marginTop: 4,
                    padding: "6px 8px",
                    borderRadius: 6,
                    border: "1px solid #DCE3EC",
                    backgroundColor: "#F6F8FB",
                  }}
                >
                  <option value="">Select numeric column...</option>
                  {numericColumns.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: "block", fontSize: 12 }}>
                Calculation
                <select
                  value={(selectedSlot.aggregation as AggregationType) ?? "mean"}
                  onChange={(e) =>
                    onUpdateSlot(selectedSlot.slotId, {
                      aggregation: e.target.value as AggregationType,
                    })
                  }
                  style={{
                    width: "100%",
                    marginTop: 4,
                    padding: "6px 8px",
                    borderRadius: 6,
                    border: "1px solid #DCE3EC",
                    backgroundColor: "#F6F8FB",
                  }}
                >
                  <option value="mean">Mean</option>
                  <option value="median">Median</option>
                  <option value="sum">Sum</option>
                </select>
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                <label style={{ display: "block", fontSize: 12 }}>
                  Unit
                  <input
                    type="text"
                    value={selectedSlot.unit ?? ""}
                    onChange={(e) => onUpdateSlot(selectedSlot.slotId, { unit: e.target.value })}
                    placeholder="â‚¦, %, MW"
                    style={{
                      width: "100%",
                      marginTop: 4,
                      padding: "6px 8px",
                      borderRadius: 6,
                      border: "1px solid #DCE3EC",
                      backgroundColor: "#F6F8FB",
                    }}
                  />
                </label>

                <label style={{ display: "block", fontSize: 12 }}>
                  Caption
                  <input
                    type="text"
                    value={selectedSlot.caption ?? ""}
                    onChange={(e) => onUpdateSlot(selectedSlot.slotId, { caption: e.target.value })}
                    placeholder="FY total"
                    style={{
                      width: "100%",
                      marginTop: 4,
                      padding: "6px 8px",
                      borderRadius: 6,
                      border: "1px solid #DCE3EC",
                      backgroundColor: "#F6F8FB",
                    }}
                  />
                </label>
              </div>

              {onComputeSlot && (
                <button
                  type="button"
                  onClick={() => onComputeSlot(selectedSlot.slotId)}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 6,
                    border: "none",
                    backgroundColor: "#0F766E",
                    color: "#FFFFFF",
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  Compute KPI
                </button>
              )}
            </>
          )}

          {selectedSlot.band === "chart" && (
            <label style={{ display: "block", fontSize: 12 }}>
              Primary Column
              <select
                value={selectedSlot.column ?? ""}
                onChange={(e) =>
                  onUpdateSlot(selectedSlot.slotId, { column: e.target.value || null })
                }
                style={{
                  width: "100%",
                  marginTop: 4,
                  padding: "6px 8px",
                  borderRadius: 6,
                  border: "1px solid #DCE3EC",
                  backgroundColor: "#F6F8FB",
                }}
              >
                <option value="">Select column...</option>
                {state.columns.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name} ({c.type})
                  </option>
                ))}
              </select>
            </label>
          )}

          {selectedSlot.chartType === "pie" && (
            <>
              <label style={{ display: "block", fontSize: 12 }}>
                Category Column
                <select
                  value={selectedSlot.pie?.categoryColumn ?? ""}
                  onChange={(e) =>
                    onUpdateSlot(selectedSlot.slotId, {
                      pie: {
                        categoryColumn: e.target.value,
                        valueColumn: selectedSlot.pie?.valueColumn,
                        aggregation: selectedSlot.pie?.aggregation ?? "count",
                        topN: selectedSlot.pie?.topN ?? 6,
                        showLegend: selectedSlot.pie?.showLegend ?? true,
                      },
                    })
                  }
                  style={{
                    width: "100%",
                    marginTop: 4,
                    padding: "6px 8px",
                    borderRadius: 6,
                    border: "1px solid #DCE3EC",
                    backgroundColor: "#F6F8FB",
                  }}
                >
                  {state.columns.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name} ({c.type})
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: "block", fontSize: 12 }}>
                Top-N Slices (rest â†’ Other)
                <input
                  type="number"
                  min={2}
                  max={12}
                  value={selectedSlot.pie?.topN ?? 6}
                  onChange={(e) =>
                    onUpdateSlot(selectedSlot.slotId, {
                      pie: {
                        categoryColumn:
                          selectedSlot.pie?.categoryColumn ?? state.columns[0]?.name ?? "",
                        valueColumn: selectedSlot.pie?.valueColumn,
                        aggregation: selectedSlot.pie?.aggregation ?? "count",
                        topN: Number(e.target.value) || 6,
                        showLegend: selectedSlot.pie?.showLegend ?? true,
                      },
                    })
                  }
                  style={{
                    width: "100%",
                    marginTop: 4,
                    padding: "6px 8px",
                    borderRadius: 6,
                    border: "1px solid #DCE3EC",
                    backgroundColor: "#F6F8FB",
                  }}
                />
              </label>
            </>
          )}
        </section>
      )}

      <div style={{ display: "flex", gap: 8, marginTop: "auto" }}>
        <button
          type="button"
          onClick={onSaveNow}
          disabled={saving}
          style={{
            flex: 1,
            padding: "8px 10px",
            borderRadius: 8,
            border: "1px solid #16324F",
            backgroundColor: "#16324F",
            color: "#FFFFFF",
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          {saving ? "Saving..." : "Save Layout"}
        </button>
        <button
          type="button"
          onClick={onExportPdf}
          style={{
            padding: "8px 10px",
            borderRadius: 8,
            border: "1px solid #C27803",
            backgroundColor: "#FFFFFF",
            color: "#C27803",
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          Export PDF
        </button>
      </div>
    </aside>
  );
};
