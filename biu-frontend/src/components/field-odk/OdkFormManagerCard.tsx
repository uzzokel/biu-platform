"use client";

import React, { useRef, useState } from "react";
import { OdkFormCreateInput, OdkFormDefinition } from "@/types/fieldOdk";

interface OdkFormManagerCardProps {
  forms: OdkFormDefinition[];
  openRosaBaseUrl: string;
  onRegisterForm: (payload: OdkFormCreateInput) => Promise<void>;
}

export function OdkFormManagerCard({
  forms,
  openRosaBaseUrl,
  onRegisterForm,
}: OdkFormManagerCardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState("");
  const [formId, setFormId] = useState("");
  const [version, setVersion] = useState("1");
  const [defaultPeriod, setDefaultPeriod] = useState("");
  const [xmlContent, setXmlContent] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleXmlFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setXmlContent(text);
    setFileName(file.name);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.xml$/i, "").replace(/[_-]+/g, " "));
    }
    e.target.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (!xmlContent.trim()) {
      setError("Please select an ODK XForms (.xml) file first.");
      return;
    }

    setSubmitting(true);
    try {
      await onRegisterForm({
        title: title.trim(),
        form_id: formId.trim() || null,
        version: version.trim() || "1",
        default_period: defaultPeriod.trim() || null,
        xml_content: xmlContent,
      });
      setFeedback("Survey XML registered for ODK Collect download.");
      setTitle("");
      setFormId("");
      setDefaultPeriod("");
      setXmlContent("");
      setFileName(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to register ODK XML form."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-p60-border p-6 shadow-sm space-y-5">
      <div>
        <h2 className="text-base font-bold text-p60-ink">
          Survey XML Forms (ODK Collect)
        </h2>
        <p className="text-xs text-p60-muted mt-1 font-mono break-all">
          Server URL: {openRosaBaseUrl}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-xs font-semibold text-p60-ink mb-1">
            Survey Title
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., WASH Facility Survey"
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-s30"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-p60-ink mb-1">
              Unique Survey ID (optional)
            </label>
            <input
              type="text"
              value={formId}
              onChange={(e) => setFormId(e.target.value)}
              placeholder="e.g., wash_survey_2026"
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-s30"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-p60-ink mb-1">
              Version / Period
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="Ver"
                className="w-10 px-2.5 py-2 text-xs font-mono border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={defaultPeriod}
                onChange={(e) => setDefaultPeriod(e.target.value)}
                placeholder="2026-Q1"
                className="flex-1 w-12 px-2 py-2 text-xs font-mono border border-slate-200 rounded-lg"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xml,text/xml,application/xml"
            onChange={handleXmlFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 text-xs font-medium text-p60-ink bg-p60-bg hover:bg-slate-200 border border-p60-border rounded-lg transition"
          >
            {fileName ? `XML: ${fileName}` : "Choose .xml Form"}
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-s30 hover:opacity-90 disabled:opacity-40 rounded-lg transition"
          >
            {submitting ? "Saving..." : "Register Form"}
          </button>
        </div>
      </form>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3 rounded-xl">
          {error}
        </div>
      )}
      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs p-3 rounded-xl">
          {feedback}
        </div>
      )}

      <div className="border-t border-slate-100 pt-3 space-y-2">
        <div className="text-xs font-semibold text-p60-ink">
          Registered Forms ({forms.length})
        </div>
        {forms.length === 0 ? (
          <p className="text-xs text-slate-400">
            No survey XML forms registered yet.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 max-h-52 overflow-y-auto text-xs">
            {forms.map((form) => (
              <li
                key={form.id}
                className="py-2 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="font-semibold text-slate-900">{form.title}</div>
                  <div className="font-mono text-[11px] text-s30">
                    ID: {form.form_id} · v{form.version}
                  </div>
                </div>
                {form.default_period && (
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-p60-bg text-p60-muted">
                    {form.default_period}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}