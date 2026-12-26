"use client";

import React, { useState } from "react";
import Link from "next/link";

const COLORS = {
  navy: "var(--s-30, #1e3a5f)",
  bronzeHover: "var(--t-10-hover, #9f5614)",
  green: "#15803d",
};

const PILLARS = [
  {
    tag: "01 ? Intelligence",
    title: "Trade & Investment Telemetry",
    body: "Structured indicators across industrial output, export corridors, and investment commitments.",
  },
  {
    tag: "02 ? Oversight",
    title: "Parastatal Alignment",
    body: "Clear reporting lines across agencies without mixing public landing copy with internal tools.",
  },
  {
    tag: "03 ? Field Proof",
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

const MANAGEMENT = [
  { role: "Unit Coordination", detail: "Trade & Investment Intelligence Secretariat" },
  { role: "Analytics & BI Lead", detail: "Parastatal & Macroeconomic Reporting" },
  { role: "Field & Evidence Desk", detail: "Verification, Pictorials & Advisories" },
];

export default function TiiuHomepage() {
  const [coatOfArmsMissing, setCoatOfArmsMissing] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
  }

  return (
    <div className="min-h-screen bg-[#f6f7f5] text-slate-900">
      <header
        className="sticky top-0 z-40 border-b border-white/15 text-white shadow-sm"
        style={{ backgroundColor: COLORS.navy }}
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3">
          <div className="order-1 flex items-center gap-2">
            {!coatOfArmsMissing ? (
              <img
                src="/pics/nigeria-coat-of-arms.png"
                alt="Coat of Arms of Nigeria"
                className="h-11 w-11 rounded-full bg-white p-1 object-contain ring-2 ring-emerald-400/70"
                onError={() => setCoatOfArmsMissing(true)}
              />
            ) : (
              <div
                aria-label="Coat of Arms of Nigeria placeholder"
                className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-emerald-400 bg-white text-[10px] font-extrabold text-slate-900"
              >
                NGA
              </div>
            )}
            <span className="hidden text-left text-[11px] leading-tight text-slate-200 sm:block">
              Federal Republic
              <br />
              of Nigeria
            </span>
          </div>

          <div className="order-3 w-full text-center md:order-2 md:flex-1 md:px-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-300">
              Federal Ministry of Industry, Trade and Investment
            </p>
            <h1 className="text-base font-extrabold tracking-tight sm:text-xl">
              FMITI Trade and Investment Intelligence Unit
            </h1>
          </div>

          <div className="order-2 flex items-center justify-end gap-2 md:order-3">
            <Link
              href="/analytics"
              title="Direct entry to existing BI/parastatals workspace; superadmin unlocks all modules after auth"
              className="rounded-lg border border-emerald-300/60 bg-emerald-700/35 px-3 py-1.5 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-700/55"
            >
              Analytics Workspace
            </Link>
            <button
              type="button"
              className="rounded-lg border border-white/30 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-emerald-300 hover:bg-emerald-700/30"
            >
              Register to Login
            </button>
            <button
              type="button"
              className="rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
              style={{ backgroundColor: COLORS.bronzeHover }}
            >
              Login
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* AgriTech-inspired split hero */}
        <section id="concept" className="border-b border-slate-200 bg-white">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 md:grid-cols-12 md:items-center">
            <div className="space-y-5 md:col-span-7">
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
                FMITI Intelligence Gateway
              </span>
              <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.1]">
                Clarity for Nigeria&apos;s trade, industry, and investment corridors.
              </h2>
              <p className="max-w-2xl text-base leading-relaxed text-slate-600">
                Built on a clean editorial landing layout so leadership and partners can review the
                Unit&apos;s mandate first, then enter the workspace. Once authentication is wired,{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-800">
                  superadmin
                </code>{" "}
                receives unrestricted access across all modules on login.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/analytics"
                  className="rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
                  style={{ backgroundColor: COLORS.navy }}
                >
                  Analytics Workspace
                </Link>
                <a
                  href="#objectives"
                  className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Core Objectives
                </a>
              </div>
            </div>

            <div className="md:col-span-5">
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-900 text-white shadow-sm">
                <img
                  src="/pics/tiiu-hero.jpg"
                  alt="FMITI Trade and Investment Intelligence Unit operations"
                  className="h-60 w-full object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = "none";
                  }}
                />
                <div className="space-y-2 p-6">
                  <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
                    Landing Architecture
                  </p>
                  <p className="text-sm leading-relaxed text-slate-200">
                    Decoupled from the 10-module workspace. Public overview lives here; role-scoped
                    modules and <code className="text-emerald-300">superadmin</code> bypass live in the
                    auth layer.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Objectives */}
        <section id="objectives" className="mx-auto max-w-7xl px-4 py-16">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
                Mandate
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Core Objectives
              </h2>
            </div>
            <p className="max-w-md text-sm text-slate-600">
              Card cadence adapted from the AgriTech template for rapid executive scanning.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {PILLARS.map((p) => (
              <article
                key={p.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  {p.tag}
                </p>
                <h3 className="mt-2 text-lg font-bold text-slate-900">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{p.body}</p>
              </article>
            ))}
          </div>
        </section>

        {/* About, Activities & Pictorials */}
        <section id="about" className="border-y border-slate-200 bg-white">
          <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 md:grid-cols-12">
            <div id="activities" className="space-y-4 md:col-span-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
                Institutional Scope
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                About FMITI & Current Activities
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                Supporting policy coordination, investment readiness, and institutional reporting
                across the Federal Ministry of Industry, Trade and Investment.
              </p>
              <ul className="space-y-3 pt-2">
                {ACTIVITIES.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm text-slate-700">
                    <span
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: COLORS.green }}
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div id="pictorials" className="space-y-4 md:col-span-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
                Evidence Log
              </p>
              <h3 className="text-2xl font-bold tracking-tight text-slate-900">
                Pictorial Evidences
              </h3>
              <div className="grid grid-cols-2 gap-4">
                {["evidence-1.jpg", "evidence-2.jpg"].map((file, idx) => (
                  <div
                    key={file}
                    className="flex h-44 flex-col justify-end rounded-2xl border border-slate-200 bg-[#f6f7f5] p-4"
                  >
                    <img
                      src={`/pics/${file}`}
                      alt={`TIIU pictorial evidence ${idx + 1}`}
                      className="mb-2 h-24 w-full rounded-xl object-cover"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = "none";
                      }}
                    />
                    <span className="text-xs font-semibold text-slate-700">
                      Field Dispatch #{idx + 1}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Management */}
        <section id="management" className="mx-auto max-w-7xl px-4 py-16">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Management</h2>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {MANAGEMENT.map((m) => (
              <div
                key={m.role}
                className="rounded-2xl border border-slate-200 bg-white p-6"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {m.role}
                </p>
                <p className="mt-2 text-sm font-semibold text-slate-900">{m.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Contact */}
        <section id="contact" className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-3xl px-4 py-16">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Contact</h2>
            <p className="mt-1 text-sm text-slate-600">
              Official correspondence and coordination requests for TIIU.
            </p>

            {submitted ? (
              <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
                <p className="text-sm font-bold text-emerald-900">Inquiry Recorded</p>
                <p className="mt-1 text-sm text-emerald-800">
                  Your inquiry has been staged locally for review.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false);
                    setName("");
                    setEmail("");
                    setMessage("");
                  }}
                  className="mt-4 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name or agency"
                    className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-500"
                  />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Official email"
                    className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-500"
                  />
                </div>
                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Inquiry details..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-500"
                />
                <button
                  type="submit"
                  className="rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-95"
                  style={{ backgroundColor: COLORS.navy }}
                >
                  Submit Inquiry
                </button>
              </form>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-900 py-8 text-xs text-slate-300">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4">
          <span>FMITI Trade and Investment Intelligence Unit ? Federal Republic of Nigeria</span>
          <Link href="/analytics" className="text-emerald-300 hover:underline">
            Analytics Workspace ?
          </Link>
        </div>
      </footer>
    </div>
  );
}
