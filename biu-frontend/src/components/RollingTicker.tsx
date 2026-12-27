"use client"; // Required because react-fast-marquee uses client-side effects

import React from "react";
import Link from "next/link";
import Marquee from "react-fast-marquee";

export interface TickerItem {
  tag: string;
  text: string;
  href?: string;
}

interface RollingTickerProps {
  items?: TickerItem[];
  speed?: number;
}

const DEFAULT_ITEMS: TickerItem[] = [
  {
    tag: "TRADE",
    text: "Export corridor telemetry sync active across FMITI desks",
    href: "/analytics",
  },
  {
    tag: "FDI",
    text: "Sectoral investment briefs & parastatal KPI synthesis queued",
    href: "/departments",
  },
  {
    tag: "FIELD",
    text: "Pictorial verification dispatches logged for executive review",
    href: "#pictorials",
  },
  {
    tag: "RBAC",
    text: "Superadmin unrestricted module access ready for backend auth wiring",
  },
];

export default function RollingTicker({
  items = DEFAULT_ITEMS,
  speed = 50,
}: RollingTickerProps) {
  return (
    <div
      role="region"
      aria-label="TIIU live dispatches ticker"
      className="w-full overflow-hidden border-y border-[#16a34a]/30 bg-[#020617] text-slate-200"
    >
      <div className="mx-auto flex max-w-[1360px] items-center">
        <span className="z-10 shrink-0 border-r border-[#16a34a]/40 bg-[#0f172a] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-widest text-[#4ade80]">
          Live Wire
        </span>

        <div className="min-w-0 flex-1 py-1.5">
          <Marquee speed={speed} pauseOnHover gradient={false}>
            {items.map((item, idx) => {
              const body = (
                <span className="mx-5 inline-flex items-center gap-2 text-sm font-medium text-slate-200">
                  <span className="rounded bg-[#16a34a]/20 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#4ade80]">
                    {item.tag}
                  </span>
                  <span>{item.text}</span>
                  <span className="text-[#16a34a]">?</span>
                </span>
              );

              return item.href ? (
                <Link
                  key={`${item.tag}-${idx}`}
                  href={item.href}
                  className="transition hover:text-[#dcfce7]"
                >
                  {body}
                </Link>
              ) : (
                <span key={`${item.tag}-${idx}`}>{body}</span>
              );
            })}
          </Marquee>
        </div>
      </div>
    </div>
  );
}
