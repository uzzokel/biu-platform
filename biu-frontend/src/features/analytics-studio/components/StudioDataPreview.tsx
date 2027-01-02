"use client";

interface StudioDataPreviewProps {
  tableName: string;
  columns: string[];
  rows: Array<Record<string, unknown>>;
}

export function StudioDataPreview({ tableName, columns, rows }: StudioDataPreviewProps) {
  const previewRows = rows.slice(0, 4);

  return (
    <section className="rounded-xl border border-slate-700 bg-[#0F2032] p-3 text-slate-100">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-300">
          {tableName || "Dataset Preview"} (First 4 Rows)
        </h3>
        <span className="text-[11px] text-slate-400">
          Showing {previewRows.length} of {rows.length} rows
        </span>
      </div>

      {previewRows.length === 0 || columns.length === 0 ? (
        <p className="py-3 text-xs text-slate-400">
          No rows loaded. Upload a dataset above to preview the first 4 rows.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-700 text-slate-300">
                {columns.map((col) => (
                  <th key={col} className="whitespace-nowrap px-2.5 py-1.5 font-semibold">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {previewRows.map((row, rIdx) => (
                <tr key={rIdx} className="border-b border-slate-800/80 text-slate-200">
                  {columns.map((col) => (
                    <td key={col} className="whitespace-nowrap px-2.5 py-1.5">
                      {String(row[col] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}