import React from "react";
import type { PieSpec } from "../types/studio";
import { buildPieSeries } from "../utils/transformSeries";

interface PieChartCardProps {
  title: string;
  rows: Record<string, unknown>[];
  spec: PieSpec;
}

const PALETTE = [
  "#0f766e",
  "#2563eb",
  "#d97706",
  "#dc2626",
  "#7c3aed",
  "#0891b2",
  "#64748b",
];

export const PieChartCard: React.FC<PieChartCardProps> = ({ title, rows, spec }) => {
  const slices = buildPieSeries(rows, spec);
  const total = slices.reduce((sum, s) => sum + s.value, 0);

  let cumulative = 0;
  const stops = slices.map((s, idx) => {
    const start = (cumulative / Math.max(total, 1)) * 100;
    cumulative += s.value;
    const end = (cumulative / Math.max(total, 1)) * 100;
    const color = PALETTE[idx % PALETTE.length];
    return { ...s, color, start, end };
  });

  const gradient =
    stops.length > 0
      ? `conic-gradient(${stops.map((s) => `${s.color} ${s.start}% ${s.end}%`).join(", ")})`
      : "#e2e8f0";

  return (
    <div className="studio-card">
      <div style={{ fontWeight: 600, marginBottom: 8 }}>{title}</div>
      {stops.length === 0 ? (
        <div style={{ fontSize: 12, opacity: 0.7 }}>No category data available.</div>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            aria-label={title}
            style={{
              width: 128,
              height: 128,
              borderRadius: "50%",
              background: gradient,
              flexShrink: 0,
            }}
          />
          {spec.showLegend !== false && (
            <ul style={{ listStyle: "none", padding: 0, margin: 0, fontSize: 12 }}>
              {stops.map((s) => (
                <li key={s.label} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 2,
                      background: s.color,
                      display: "inline-block",
                    }}
                  />
                  <span>{s.label}</span>
                  <strong>{s.sharePct}%</strong>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
