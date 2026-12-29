"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { AuthHeaderControls } from "@/components/auth/AuthHeaderControls";

const MODULES = [
  { href: "/departments", label: "Departmental KPIs" },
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

const ROLE_HIDDEN_ROUTES: Record<string, Set<string>> = {
  department_officer: new Set(["/parastatals", "/field-odk"]),
  departmental_officer: new Set(["/parastatals", "/field-odk"]),
  parastatal_officer: new Set(["/departments", "/field-odk"]),
  field_officer: new Set(["/departments", "/parastatals"]),
};

export function ModuleNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const roleKey = String(user?.role || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  const hiddenRoutes = ROLE_HIDDEN_ROUTES[roleKey] ?? new Set<string>();
  const visibleModules = MODULES.filter((m) => !hiddenRoutes.has(m.href));

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <nav
          aria-label="BIU Modules"
          className="inline-flex flex-wrap items-center gap-1.5 bg-white/90 border border-s30-border p-1.5 rounded-xl shadow-xs"
        >
          {visibleModules.map((item) => {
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

        <Link
          href="/analytics"
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl border transition shadow-xs ${
            pathname === "/analytics" || pathname.startsWith("/analytics/")
              ? "bg-slate-900 text-white border-slate-900"
              : "bg-slate-900/95 text-emerald-200 border-slate-800 hover:bg-slate-800"
          }`}
        >
          <span>TIIU Analytics Hub</span>
          <span aria-hidden="true">↗</span>
        </Link>
      </div>

      <AuthHeaderControls onOpenAdminDashboard={() => router.push("/admin/approvals")} />
    </div>
  );
}
