"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const MODULES = [
  { href: "/", label: "Departmental KPIs" },
  { href: "/awpb", label: "AWPB" },
  { href: "/parastatals", label: "Parastatals" },
  { href: "/beneficiaries", label: "Beneficiaries" },
  { href: "/field-odk", label: "Field ODK Telemetry" },
  { href: "/lessons-learned", label: "Lessons Learned" },
  { href: "/success-stories", label: "Success Stories" },
  { href: "/field-experiences", label: "Field Experience" },
  { href: "/advisory", label: "Advisory Services" },
  { href: "/risk-analysis", label: "Risk Analysis" },
];

export function ModuleNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="BIU Modules"
      className="inline-flex flex-wrap items-center gap-1.5 bg-white/90 border border-s30-border p-1.5 rounded-xl shadow-xs"
    >
      {MODULES.map((item) => {
        const isActive =
          item.href === "/"
            ? pathname === "/"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition ${
              isActive
                ? "bg-s30 text-white shadow-xs"
                : "text-p60-ink hover:bg-p60-bg"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}