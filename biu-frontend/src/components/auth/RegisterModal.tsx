"use client";

import React, { useState } from "react";
import { createPortal } from "react-dom";

interface Props {
  open: boolean;
  onClose: () => void;
  onSwitchToLogin: () => void;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

const REGISTRATION_TIERS = [
  { value: "department_officer", label: "Department Officer" },
  { value: "parastatal_officer", label: "Parastatal Officer" },
  { value: "field_officer", label: "Field Officer" },
  { value: "admin1", label: "Admin1 (not superadmin)" },
] as const;

const NIGERIA_STATES = [
  "FCT", "AB", "AD", "AK", "AN", "BA", "BY", "BE", "BO", "CR", "DE", "EB",
  "ED", "EK", "EN", "GM", "IM", "JG", "KD", "KN", "KT", "KB", "KG", "KW",
  "LA", "NS", "NG", "OG", "ON", "OS", "OY", "PL", "RV", "SO", "TR", "YB", "ZM",
] as const;

function previewUsername(role: string, state: string, seq: number): string {
  const prefix =
    role === "state_officer" ? "STT" : role === "parastatal_officer" ? "PAR" : "DEP";
  return `${prefix}-${state}-${String(seq).padStart(3, "0")}`;
}

function formatApiError(data: unknown, fallback: string): string {
  if (!data || typeof data !== "object") return fallback;
  const record = data as { detail?: unknown; message?: unknown };

  if (typeof record.detail === "string" && record.detail.trim()) {
    return record.detail;
  }

  if (Array.isArray(record.detail)) {
    const messages = record.detail.map((item) => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object") {
        const entry = item as { loc?: unknown; msg?: unknown };
        const loc = Array.isArray(entry.loc)
          ? entry.loc.filter((part) => part !== "body").join(".")
          : "";
        const msg = typeof entry.msg === "string" ? entry.msg : JSON.stringify(item);
        return loc ? `${loc}: ${msg}` : msg;
      }
      return String(item);
    });
    if (messages.length > 0) return messages.join("; ");
  }

  if (typeof record.message === "string" && record.message.trim()) {
    return record.message;
  }

  return fallback;
}

export function RegisterModal({ open, onClose, onSwitchToLogin }: Props) {
  const [fullName, setFullName] = useState("");
  const [gender, setGender] = useState<"Male" | "Female" | "Other">("Male");
  const [state, setState] = useState("FCT");
  const [designation, setDesignation] = useState("");
  const [title, setTitle] = useState<(typeof REGISTRATION_TIERS)[number]["value"]>("department_officer");
  const [officialEmail, setOfficialEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!open || typeof document === "undefined") return null;

  const selectedTier = REGISTRATION_TIERS.find((t) => t.value === title);
  const titleLabel = selectedTier ? selectedTier.label : "Department Officer";
  const predictedId = previewUsername(title, state, 1);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!/^\d{6}$/.test(password)) {
      setError("Password must be exactly 6 digits");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          title: titleLabel,
          gender,
          state,
          designation: designation.trim(),
          official_email: officialEmail.trim(),
          phone_number: phoneNumber.trim(),
          password,
          confirm_password: confirmPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(formatApiError(data, "Registration failed"));
        return;
      }
      setMessage(
        typeof data.message === "string"
          ? data.message
          : "Registration submitted for approval."
      );
      setFullName("");
      setDesignation("");
      setOfficialEmail("");
      setPhoneNumber("");
      setPassword("");
      setConfirmPassword("");
    } catch {
      setError("Network error submitting registration");
    } finally {
      setLoading(false);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] overflow-y-auto bg-black/65 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-modal-title"
    >
      <div className="flex min-h-full items-center justify-center p-4 sm:p-6">
        <div className="my-auto max-h-[calc(100dvh-3rem)] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 text-slate-900 shadow-2xl">
          <div className="mb-4 flex items-center gap-3">
            <img
              src="/logofimit.jpg"
              alt="FMITI"
              className="h-10 w-10 rounded-md object-cover ring-1 ring-slate-200"
            />
            <div>
              <h2 id="register-modal-title" className="text-lg font-semibold text-slate-900">
                Request Officer Account
              </h2>
              <p className="text-xs text-slate-500">
                Preview ID: <span className="font-mono font-medium text-emerald-700">{predictedId}</span>
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as "Male" | "Female" | "Other")}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">State / FCT</label>
              <select
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                {NIGERIA_STATES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Role Tier</label>
              <select
                value={title}
                onChange={(e) => setTitle(e.target.value as (typeof REGISTRATION_TIERS)[number]["value"])}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                {REGISTRATION_TIERS.map((tier) => (
                  <option key={tier.value} value={tier.value}>{tier.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Designation</label>
              <input
                type="text"
                required
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Official Email</label>
              <input
                type="email"
                required
                value={officialEmail}
                onChange={(e) => setOfficialEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Phone Number</label>
              <input
                type="tel"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">6-Digit PIN</label>
              <input
                type="password"
                required
                inputMode="numeric"
                maxLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tracking-widest focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Confirm 6-Digit PIN</label>
              <input
                type="password"
                required
                inputMode="numeric"
                maxLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tracking-widest focus:border-emerald-600 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 sm:col-span-2">
                {error}
              </div>
            )}

            {message && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 sm:col-span-2">
                {message}
              </div>
            )}

            <div className="flex items-center justify-between pt-2 sm:col-span-2">
              <button
                type="button"
                onClick={onSwitchToLogin}
                className="text-xs underline hover:text-slate-900"
              >
                Back to Login
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border px-3 py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-900 disabled:opacity-60"
                >
                  {loading ? "Submitting..." : "Submit Request"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>,
    document.body
  );
}