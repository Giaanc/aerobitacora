"use client";

import { useCallback, useState } from "react";
import { useAuth } from "../../lib/auth-context";
import { LogbookMetricChip } from "./logbook-metric-chip";
import type { LogbookViewModel } from "../../lib/logbook-view-model";

export function LogbookHeader({
  viewModel,
  onExportExcel
}: Readonly<{
  viewModel: LogbookViewModel;
  onExportExcel: (pilotName?: string) => Promise<void>;
}>) {
  const { user, logout } = useAuth();
  const [exporting, setExporting] = useState(false);

  const handleExport = useCallback(async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await onExportExcel(user?.name ?? user?.email ?? undefined);
    } finally {
      setExporting(false);
    }
  }, [exporting, onExportExcel, user]);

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
            onClick={() => { void handleExport(); }}
            type="button"
            title="Exportar bitácora como Excel (.xlsx)"
          >
            {exporting ? "Exportando…" : "⬇ Excel"}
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

