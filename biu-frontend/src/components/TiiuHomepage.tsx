"use client";

import { useRouter } from "next/navigation";
import { AuthHeaderControls } from "@/components/auth/AuthHeaderControls";


import React, { useState } from "react";
import Link from "next/link";
import RollingTicker from "@/components/RollingTicker";
import LiveTimer from "@/components/LiveTimer";

const COLORS = {
  primary: "#0f172a",
  primaryDark: "#020617",
  canvasBg: "#f8fafc",
  canvasCard: "#ffffff",
  canvasBorder: "#e2e8f0",
  accent: "#16a34a",
  accentLight: "#dcfce7",
};

const CONTAINER = "mx-auto w-full max-w-[1360px] px-6 sm:px-10 lg:px-14";

const PILLARS = [
  {
    tag: "01 &middot; Intelligence",
    title: "Trade & Investment Telemetry",
    body: "Structured indicators across industrial output, export corridors, and investment commitments.",
  },
  {
    tag: "02 &middot; Oversight",
    title: "Parastatal Alignment",
    body: "Clear reporting lines across agencies without mixing public landing copy with internal tools.",
  },
  {
    tag: "03 &middot; Field Proof",
    title: "Verified Advisories",
    body: "Pictorial dispatches, risk notes, and executive briefs grounded in documented evidence.",
  },
];

const ACTIVITIES = [
  "Sectoral trade & FDI monitoring",
  "Agency KPI & YoY synthesis",
  "Field verification & pictorial documentation",
  "Inter-agency coordination & executive briefs",
];

interface ManagementDesk {
  role: string;
  detail: string;
  name?: string;
  src?: string;
  alt?: string;
}

const MANAGEMENT: ManagementDesk[] = [
  {
    role: "Unit Coordination",
    detail: "Trade & Investment Intelligence Secretariat",
    name: "Secretariat Desk",
    src: "/pics/mgmt-coordination.jpg",
    alt: "Unit Coordination portrait",
  },
  {
    role: "Analytics & BI Lead",
    detail: "Parastatal & Macroeconomic Reporting",
    name: "Analytics Desk",
    src: "/pics/mgmt-analytics.jpg",
    alt: "Analytics & BI Lead portrait",
  },
  {
    role: "Field & Evidence Desk",
    detail: "Verification, Pictorials & Advisories",
    name: "Field Desk",
    src: "/pics/mgmt-field.jpg",
    alt: "Field & Evidence Desk portrait",
  },
];

const EVIDENCE_ITEMS = [
  { src: "/IMG-20261022-WA0037.jpg", alt: "TIIU pictorial evidence 1", label: "Field Dispatch #1" },
  { src: "/images (1).jpg", alt: "TIIU pictorial evidence 2", label: "Field Dispatch #2" },
  { src: "/download.jpg", alt: "TIIU pictorial evidence 3", label: "Field Dispatch #3" },
  { src: "/images.jpg", alt: "TIIU pictorial evidence 4", label: "Field Dispatch #4" },
];

const KEY_DEVELOPMENTS = [
  {
    title: "Launch of FMITI Trade Intelligence Tools (October 2026)",
    summary:
      "On October 22, 2026, Minister of Industry, Trade and Investment Dr. Jumoke Oduwole unveiled new Trade Intelligence Tools in Abuja to equip Nigerian businesses\u2014especially MSMEs\u2014with actionable market data, helping exporters identify international destinations, navigate tariffs and global standards, and connect directly with buyers.",
  },
  {
    title: "Nigeria Trade Intelligence Portal Rollout (November 2026)",
    summary:
      "Phase one went live during the Creative Africa Nexus Weekend (CANEX WKND 2026) in Lagos as a single source of truth for trade data and investment inflows, featuring a virtual deal room for domestic businesses and creatives (film, music, fashion, and sports) and streamlined export logistics to East and Southern Africa.",
  },
  {
    title: "Publication of the 2026 Trade Intelligence Report",
    summary:
      "Released by FMITI in mid-November 2026, detailing economic diversification beyond oil, industrial policy updates, and job creation metrics under the federal administration's Renewed Hope Agenda.",
  },
  {
    title: "Trade Architecture & Export Reforms",
    summary:
      "Ongoing reforms to the Export Expansion Grant (EEG) Scheme, Free Trade Zones, and Nigeria's trade negotiation framework (co-led by the Department of Trade and the Nigerian Office for Trade Negotiations) to reduce procedural delays and support AfCFTA implementation.",
  },
];

export default function TiiuHomepage() {
  const router = useRouter();
  const [developmentsExpanded, setDevelopmentsExpanded] = useState(false);
  const [coatOfArmsMissing, setCoatOfArmsMissing] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  function markBroken(src: string) {
    setBrokenImages((prev) => ({ ...prev, [src]: true }));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);
    try {
      const apiBase =
        process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000";
      const res = await fetch(`${apiBase}/api/v1/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Delivery failed");
      }
      setSubmitted(true);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not deliver inquiry automatically. Email uzzokel@gmail.com directly."
      );
    } finally {
      setSubmitting(false);
    }
  }
  function resetForm() {
    setSubmitted(false);
    setName("");
    setEmail("");
    setMessage("");
  }

  return (
    <div
      className="min-h-screen text-[#0f172a]"
      style={{ backgroundColor: COLORS.canvasBg }}
    >
      {/* 60% Dominant: Deep Navy Slate Header */}
      <header
        className="sticky top-0 z-40 border-b border-white/10 text-white shadow-sm backdrop-blur"
        style={{ backgroundColor: COLORS.primary }}
      >
        <div className={`${CONTAINER} flex flex-wrap items-center justify-between gap-5 py-3.5`}>
          {/* Coat of Arms slot (swap /pics/nigeria-coat-of-arms.png as needed) */}
          <div className="order-1 flex items-center gap-3">
            {coatOfArmsMissing ? (
              <div
                className="flex h-12 w-12 items-center justify-center rounded-full text-xs font-extrabold text-white ring-2"
                style={{ backgroundColor: COLORS.primaryDark, borderColor: COLORS.accent }}
              >
                FGN
              </div>
            ) : (
              <img
                src="/national-emblem-symbol_141130-4720.jpg"
                alt="Coat of Arms of Nigeria"
                onError={() => setCoatOfArmsMissing(true)}
                className="h-12 w-12 rounded-full bg-white p-1 object-contain ring-2 ring-[#16a34a]/80"
              />
            )}
            <span className="hidden text-left text-[11px] leading-tight text-slate-200 sm:block">
              Federal Republic
              <br />
              of Nigeria
            </span>
          </div>

          <div className="order-3 w-full text-center md:order-2 md:flex-1 md:px-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#4ade80]">
              Federal Ministry of Industry, Trade and Investment
            </p>
            <h1 className="text-base font-extrabold tracking-tight text-white sm:text-xl">
              FMITI Trade and Investment Intelligence Unit
            </h1>
          </div>

          <nav className="order-2 flex flex-wrap items-center justify-end gap-2.5 md:order-3">
            <AuthHeaderControls onOpenAdminDashboard={() => router.push("/admin/approvals")} />
          </nav>
        </div>
      </header>

      <RollingTicker
        speed={50}
        items={[
          { tag: "TRADE", text: "Export corridor telemetry sync active across FMITI desks", href: "/analytics" },
          { tag: "FDI", text: "Sectoral investment briefs & parastatal KPI synthesis queued", href: "/departments" },
          { tag: "FIELD", text: "Pictorial verification dispatches logged for executive review", href: "#pictorials" },
          { tag: "RBAC", text: "Superadmin unrestricted module access ready for backend auth wiring" },
        ]}
      />

      <main>
        {/* Hero: Deep Navy Slate stage with clean light/green contrast */}
        <section
          id="concept"
          className="relative overflow-hidden border-b border-[#e2e8f0] text-white"
          style={{
            background: `linear-gradient(180deg, ${COLORS.primary} 0%, ${COLORS.primaryDark} 100%)`,
          }}
        >
          <div className={`${CONTAINER} grid gap-12 py-20 md:grid-cols-12 md:items-center`}>
            <div className="space-y-6 md:col-span-7">
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold"
                  style={{ backgroundColor: COLORS.accentLight, color: "#14532d" }}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: COLORS.accent }}
                  />
                  FMITI Intelligence Gateway
                </span>
                <LiveTimer label="Next Briefing:" completedText="SESSION OPEN" />
              </div>
              <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.08]">
                Clarity for Nigeria&apos;s trade, industry, and investment corridors.
              </h2>
              <p className="max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
                Built on a clean editorial landing layout so leadership and partners can review the
                Unit&apos;s mandate first, then enter the workspace. Once authentication is wired,{" "}
                <code className="rounded border border-white/15 bg-white/10 px-1.5 py-0.5 text-xs text-[#dcfce7]">
                  superadmin
                </code>{" "}
                receives unrestricted access across all modules on login.
              </p>
              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link
                  href="/analytics"
                  className="rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
                  style={{ backgroundColor: COLORS.accent }}
                >
                  Analytics Workspace
                </Link>
                <a
                  href="#objectives"
                  className="rounded-xl border border-white/25 bg-white/5 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Core Objectives
                </a>
              </div>
            </div>

            <div className="md:col-span-5">
              <div
                className="overflow-hidden rounded-3xl border border-white/15 text-white shadow-lg"
                style={{ backgroundColor: COLORS.primaryDark }}
              >
                {brokenImages["/pics/tiiu-hero.jpg"] ? (
                  <div
                    className="flex h-64 flex-col justify-between p-7"
                    style={{
                      background: `linear-gradient(135deg, ${COLORS.primary} 0%, ${COLORS.primaryDark} 70%, #052e16 100%)`,
                    }}
                  >
                    <span
                      className="w-fit rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wider"
                      style={{ backgroundColor: COLORS.accentLight, color: "#14532d" }}
                    >
                      Executive Brief
                    </span>
                    <p className="text-lg font-bold leading-snug text-white">
                      Trade Corridors &middot; Export Readiness &middot; Parastatal KPIs
                    </p>
                  </div>
                ) : (
                  <img
                    src="/Technology-and-Operational-Enablers-768x480.jpg"
                    alt="FMITI Trade and Investment Intelligence Unit operations"
                    onError={() => markBroken("/pics/tiiu-hero.jpg")}
                    className="h-64 w-full object-cover"
                  />
                )}
                <div className="space-y-2.5 border-t border-white/10 p-6 sm:p-7">
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#4ade80]">
                    Landing Architecture
                  </p>
                  <p className="text-sm leading-relaxed text-slate-200">
                    Decoupled from the 10-module workspace. Public overview lives here; role-scoped
                    modules and <code className="text-[#4ade80]">superadmin</code> bypass live in
                    the auth layer.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 30% Structural Base: Core Objectives */}
        <section id="objectives" className={`${CONTAINER} py-20`}>
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#16a34a]">
                Mandate
              </p>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#0f172a] sm:text-3xl">
                Core Objectives
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-slate-600">
              Structured pillars for rapid executive scanning and inter-agency accountability.
            </p>
          </div>
          <div className="grid gap-7 md:grid-cols-3">
            {PILLARS.map((pillar) => (
              <article
                key={pillar.tag}
                className="rounded-2xl border p-7 shadow-xs transition hover:-translate-y-0.5 hover:border-[#16a34a]/50 hover:shadow-md"
                style={{
                  backgroundColor: COLORS.canvasCard,
                  borderColor: COLORS.canvasBorder,
                }}
              >
                <p className="text-xs font-bold uppercase tracking-wider text-[#16a34a]">
                  {pillar.tag}
                </p>
                <h3 className="mt-2.5 text-lg font-bold text-[#0f172a]">{pillar.title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{pillar.body}</p>
              </article>
            ))}
          </div>
        </section>

        {/* About & Pictorial Evidences */}
        <section
          id="about"
          className="border-y"
          style={{
            backgroundColor: COLORS.canvasCard,
            borderColor: COLORS.canvasBorder,
          }}
        >
          <div className={`${CONTAINER} grid gap-14 py-20 md:grid-cols-12`}>
            <div id="activities" className="space-y-4 md:col-span-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#16a34a]">
                Institutional Scope
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-[#0f172a]">
                About FMITI & Current Activities
              </h2>
              <div
                className="rounded-2xl border p-5"
                style={{
                  backgroundColor: COLORS.canvasBg,
                  borderColor: COLORS.canvasBorder,
                }}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#16a34a]">
                    Key Developments
                  </p>
                  <button
                    type="button"
                    onClick={() => setDevelopmentsExpanded((prev) => !prev)}
                    aria-expanded={developmentsExpanded}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#0f172a] transition hover:border-[#16a34a] hover:text-[#16a34a]"
                  >
                    {developmentsExpanded ? "Collapse" : `Expand (${KEY_DEVELOPMENTS.length})`}
                  </button>
                </div>

                <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-600">
                  {(developmentsExpanded ? KEY_DEVELOPMENTS : KEY_DEVELOPMENTS.slice(0, 2)).map(
                    (item) => (
                      <li
                        key={item.title}
                        className="border-l-2 border-[#16a34a]/50 pl-3.5"
                      >
                        <span className="font-semibold text-[#0f172a]">
                          {item.title}
                        </span>{" "}
                        ?{" "}
                        <span className={developmentsExpanded ? "" : "line-clamp-2"}>
                          {item.summary}
                        </span>
                      </li>
                    ),
                  )}
                </ul>
              </div>
              <ul className="space-y-3.5 pt-2">
                {ACTIVITIES.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm text-slate-700">
                    <span
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: COLORS.accent }}
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div id="pictorials" className="space-y-4 md:col-span-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#16a34a]">
                Evidence Log
              </p>
              <h3 className="text-2xl font-bold tracking-tight text-[#0f172a]">
                Pictorial Evidences
              </h3>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {EVIDENCE_ITEMS.map((item) => (
                  <div
                    key={item.src}
                    className="flex h-52 flex-col justify-between overflow-hidden rounded-2xl border p-3.5"
                    style={{
                      backgroundColor: COLORS.canvasBg,
                      borderColor: COLORS.canvasBorder,
                    }}
                  >
                    {brokenImages[item.src] ? (
                      <div
                        className="flex flex-1 items-center justify-center rounded-xl border border-dashed px-4 text-center text-xs text-slate-500"
                        style={{
                          backgroundColor: COLORS.canvasCard,
                          borderColor: COLORS.canvasBorder,
                        }}
                      >
                        Add {item.src} for preview
                      </div>
                    ) : (
                      <img
                        src={item.src}
                        alt={item.alt}
                        onError={() => markBroken(item.src)}
                        className="h-36 w-full rounded-xl object-cover"
                      />
                    )}
                    <span className="pt-2.5 text-xs font-semibold text-[#0f172a]">
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Management */}
        <section id="management" className={`${CONTAINER} py-20`}>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#16a34a]">
            Leadership
          </p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#0f172a]">Management</h2>
          <div className="mt-7 grid gap-7 md:grid-cols-3">
            {MANAGEMENT.map((member) => (
              <div
                key={member.role}
                className="rounded-2xl border p-7 shadow-xs"
                style={{
                  backgroundColor: COLORS.canvasCard,
                  borderColor: COLORS.canvasBorder,
                }}
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-[#16a34a]">
                  {member.role}
                </p>
                <p className="mt-2.5 text-sm font-semibold text-[#0f172a]">{member.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Contact: Deep Navy Slate anchor so the form pops cleanly */}
        <section
          id="contact"
          className="border-t text-white"
          style={{
            backgroundColor: COLORS.primary,
            borderColor: COLORS.canvasBorder,
          }}
        >
          <div className={`${CONTAINER} py-20`}>
            <div
              className="max-w-3xl rounded-3xl border border-white/15 p-7 shadow-lg sm:p-10"
              style={{ backgroundColor: COLORS.primaryDark }}
            >
              <p className="text-xs font-semibold uppercase tracking-widest text-[#4ade80]">
                Secretariat Desk
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-white">Contact</h2>
              <p className="mt-1.5 text-sm text-slate-300">
                Official correspondence and coordination requests for TIIU.
              </p>

              {submitted ? (
                <div
                  className="mt-7 rounded-2xl border border-[#16a34a]/50 p-6 text-sm"
                  style={{ backgroundColor: COLORS.accentLight, color: "#14532d" }}
                >
                  <p className="font-semibold">Inquiry logged for TIIU review.</p>
                  <p className="mt-1">
                    Thank you{name ? `, ${name}` : ""}. Correspondence references will be routed to
                    the secretariat.
                  </p>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="mt-4 rounded-xl px-4 py-2 text-xs font-semibold text-white transition hover:opacity-95"
                    style={{ backgroundColor: COLORS.accent }}
                  >
                    Send another inquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-7 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full name or agency"
                      className="rounded-xl border border-white/15 px-4 py-3 text-sm text-white placeholder:text-slate-400 outline-none transition focus:border-[#16a34a]"
                      style={{ backgroundColor: COLORS.primary }}
                    />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Official email"
                      className="rounded-xl border border-white/15 px-4 py-3 text-sm text-white placeholder:text-slate-400 outline-none transition focus:border-[#16a34a]"
                      style={{ backgroundColor: COLORS.primary }}
                    />
                  </div>
                  <textarea
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Inquiry details..."
                    className="w-full rounded-xl border border-white/15 px-4 py-3 text-sm text-white placeholder:text-slate-400 outline-none transition focus:border-[#16a34a]"
                    style={{ backgroundColor: COLORS.primary }}
                  />
                  {submitError && (
                    <p className="rounded-xl border border-amber-500/40 bg-amber-950/60 px-4 py-3 text-xs text-amber-200">
                      {submitError}{" "}
                      <a
                        href="mailto:uzzokel@gmail.com?subject=TIIU%20Inquiry"
                        className="underline"
                      >
                        Open email client
                      </a>
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl px-6 py-3 text-sm font-semibold text-white transition hover:opacity-95"
                    style={{ backgroundColor: COLORS.accent }}
                  >
                    {submitting ? "Sending..." : "Submit Inquiry"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        className="border-t border-white/10 py-9 text-xs text-slate-300"
        style={{ backgroundColor: COLORS.primaryDark }}
      >
        <div className={`${CONTAINER} flex flex-wrap items-center justify-between gap-4`}>
          <span>FMITI Trade and Investment Intelligence Unit &middot; Federal Republic of Nigeria</span>
          <Link className="font-semibold text-[#4ade80] hover:underline" href="/analytics">
            Analytics Workspace &rarr;
          </Link>
        </div>
      </footer>
    </div>
  );
}




