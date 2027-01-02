"use client";

import { useState } from "react";

interface QuartoEmbedPanelProps {
  src?: string;
  title?: string;
}

export function QuartoEmbedPanel({
  src = "/quarto/index.html",
  title = "BIU Quarto Dashboard",
}: QuartoEmbedPanelProps) {
  const [reloadKey, setReloadKey] = useState(0);
  const separator = src.includes("?") ? "&" : "?";
  const iframeSrc = `${src}${separator}v=${reloadKey}`;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 88px)", minHeight: "92vh", gap: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong>{title}</strong>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            style={{
              padding: "4px 10px",
              borderRadius: 6,
              border: "1px solid #CBD5E1",
              cursor: "pointer",
              background: "#FFFFFF",
            }}
          >
            Reload
          </button>
          <a
            href={src}
            target="_blank"
            rel="noreferrer"
            style={{
              padding: "4px 10px",
              borderRadius: 6,
              border: "1px solid #CBD5E1",
              textDecoration: "none",
              color: "inherit",
            }}
          >
            Open Fullscreen
          </a>
        </div>
      </div>

      <iframe
        key={reloadKey}
        src={iframeSrc}
        title={title}
        allowFullScreen
        style={{
          flex: 1,
          width: "100%",
          border: "1px solid #DCE3EC",
          borderRadius: 8,
          background: "#FFFFFF",
        }}
      />
    </div>
  );
}