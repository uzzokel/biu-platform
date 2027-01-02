import React from "react";
import type { RadialIndicatorSpec } from "../types/studio";
import { computeRadialSegments } from "../utils/transformSeries";

interface RadialIndicatorCardProps {
  title: string;
  rows: Record<string, unknown>[];
  spec: RadialIndicatorSpec;
}

export const RadialIndicatorCard: React.FC<RadialIndicatorCardProps> = ({ title, rows, spec }) => {
  const result = computeRadialSegments(spec, rows);
  const unit = spec.unit ?? "";
  const pct = result.achievedAnglePct ?? 0;

  // Semicircle gauge (180 deg sweep)
  const radius = 64;
  const circumference = Math.PI * radius;
  const strokeDashoffset = circumference * (1 - Math.max(0, Math.min(1, pct / 100)));

  const statusColor =
    result.attainmentPct === null
      ? "#64748b"
      : result.attainmentPct >= (spec.thresholds?.onTrackPct ?? 95)
        ? "#16a34a"
        : result.attainmentPct >= (spec.thresholds?.watchPct ?? 75)
          ? "#eab308"
          : "#dc2626";

  return (
    <div className="studio-card">
      <div style={{ fontWeight: 600, marginBottom: 6 }}>{title}</div>
      <svg viewBox="0 0 160 95" style={{ width: "100%", maxWidth: 220, display: "block" }}>
        <path
          d="M 16 82 A 64 64 0 0 1 144 82"
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M 16 82 A 64 64 0 0 1 144 82"
          fill="none"
          stroke={statusColor}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
        />
        <text x="80" y="68" textAnchor="middle" fontSize="20" fontWeight="700">
          {result.achieved !== null ? `${result.achieved.toFixed(1)}${unit}` : "—"}
        </text>
        <text x="80" y="88" textAnchor="middle" fontSize="10" fill="#64748b">
          {result.target !== null ? `Target: ${result.target}${unit}` : ""}
        </text>
      </svg>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, opacity: 0.85 }}>
        <span>
          Baseline: {result.baseline !== null ? `${result.baseline.toFixed(1)}${unit}` : "—"}
        </span>
        <span>
          Attainment: {result.attainmentPct !== null ? `${result.attainmentPct.toFixed(0)}%` : "—"}
        </span>
      </div>
    </div>
  );
};
