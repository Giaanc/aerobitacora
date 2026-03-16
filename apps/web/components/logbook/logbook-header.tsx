"use client";

import { useCallback, useState } from "react";
import { useAuth } from "../../lib/auth-context";
import { LogbookMetricChip } from "./logbook-metric-chip";
import type { LogbookViewModel } from "../../lib/logbook-view-model";

const downloadBlob = (content: string, filename: string, mimeType: string) => {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
};

export function LogbookHeader({
  viewModel,
  onExport
}: Readonly<{
  viewModel: LogbookViewModel;
  onExport: (format: "csv" | "json") => Promise<string>;
}>) {
  const { user, logout } = useAuth();
  const [exporting, setExporting] = useState(false);

  const handleExport = useCallback(async (format: "csv" | "json") => {
    if (exporting) return;
    setExporting(true);
    try {
      const content = await onExport(format);
      const date = new Date().toISOString().slice(0, 10);
      if (format === "csv") {
        downloadBlob(content, `bitacora-${date}.csv`, "text/csv;charset=utf-8");
      } else {
        downloadBlob(content, `bitacora-${date}.json`, "application/json");
      }
    } finally {
      setExporting(false);
    }
  }, [exporting, onExport]);

  return (
    <header className="compact-header">
      <div className="compact-header-top">
        <div className="compact-brand">
          <span aria-hidden="true" className="brand-indicator" />
          <span className="brand-name">AeroBitacora</span>
          <span aria-hidden="true" className="brand-divider">/</span>
          <span className="brand-context">hoja operativa</span>
        </div>
        <div className="compact-stats">
          {viewModel.hero.meta.map((item) => (
            <article className="compact-stat" key={item.label}>
              <span className="compact-stat-label">{item.label}</span>
              <strong className="compact-stat-value">{item.value}</strong>
            </article>
          ))}
        </div>
        <div className="header-actions">
          <button
            className="header-export-btn"
            disabled={exporting}
            onClick={() => { void handleExport("csv"); }}
            type="button"
            title="Exportar como CSV"
          >
            {exporting ? "Exportando…" : "CSV"}
          </button>
          <button
            className="header-export-btn"
            disabled={exporting}
            onClick={() => { void handleExport("json"); }}
            type="button"
            title="Exportar como JSON"
          >
            {exporting ? "Exportando…" : "JSON"}
          </button>
          {user && (
            <div className="header-pilot">
              <span className="header-pilot-name">✈ {user.name ?? user.email}</span>
              <button
                className="header-logout-btn"
                onClick={() => { void logout(); }}
                type="button"
                aria-label="Cerrar sesión"
              >
                Salir
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="compact-metrics">
        {viewModel.hero.metrics.map((metric) => (
          <LogbookMetricChip key={metric.label} {...metric} />
        ))}
      </div>
    </header>
  );
}
