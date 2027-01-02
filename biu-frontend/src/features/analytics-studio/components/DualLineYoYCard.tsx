import React from "react";
import { buildDualYoYSeries } from "../utils/transformSeries";

interface DualLineYoYCardProps {
  title: string;
  rows: Record<string, unknown>[];
  xColumn: string;
  yColumn: string;
  yAxisLabel?: string;
}

export const DualLineYoYCard: React.FC<DualLineYoYCardProps> = ({
  title,
  rows,
  xColumn,
  yColumn,
  yAxisLabel = "YoY %",
}) => {
  const points = buildDualYoYSeries(rows, xColumn, yColumn);
  const latest = points[points.length - 1];

  return (
    <div className="studio-card">
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <strong>{title}</strong>
        <span style={{ fontSize: 12, opacity: 0.75 }}>{yAxisLabel}</span>
      </div>

      {points.length === 0 ? (
        <div style={{ fontSize: 12, opacity: 0.7 }}>No time-series YoY data available.</div>
      ) : (
        <>
          <div style={{ display: "flex", gap: 12, fontSize: 12, marginBottom: 8 }}>
            <span>
              Current: <strong>{latest?.currentYoY ?? "—"}</strong>
            </span>
            <span>
              Lag (t-1): <strong>{latest?.lagYoY ?? "—"}</strong>
            </span>
            <span>
              Spread: <strong>{latest?.spread ?? "—"}</strong>
            </span>
          </div>
          <div style={{ maxHeight: 170, overflowY: "auto", fontSize: 12 }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left" }}>{xColumn}</th>
                  <th style={{ textAlign: "right" }}>YoY</th>
                  <th style={{ textAlign: "right" }}>Lag YoY</th>
                  <th style={{ textAlign: "right" }}>Spread</th>
                </tr>
              </thead>
              <tbody>
                {points.map((p) => (
                  <tr key={String(p.year)}>
                    <td>{String(p.year)}</td>
                    <td style={{ textAlign: "right" }}>{p.currentYoY ?? "—"}</td>
                    <td style={{ textAlign: "right" }}>{p.lagYoY ?? "—"}</td>
                    <td style={{ textAlign: "right" }}>{p.spread ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
