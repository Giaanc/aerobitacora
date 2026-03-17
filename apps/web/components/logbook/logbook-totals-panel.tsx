import { Fragment } from "react";
import type { LogbookViewModel } from "../../lib/logbook-view-model";
import type { LogbookSyncOverview } from "../../lib/use-logbook-page-editor";

const COL_SHORT_TITLES = ["Hoja", "Anterior", "Acumulado"] as const;

export function LogbookTotalsPanel({
  pageSource,
  syncOverview,
  viewModel
}: Readonly<{
  pageSource: "local" | "seed";
  syncOverview: LogbookSyncOverview | null;
  viewModel: LogbookViewModel;
}>) {
  const cards = viewModel.totalsCards;
  const metrics = cards[0]?.rows ?? [];

  return (
    <section className="panel-card totals-panel">
      <div className="totals-panel-header">
        <div>
          <p className="editor-eyebrow">Resumen de hoja</p>
          <h3 className="editor-title">Totales operativos</h3>
        </div>
      </div>

      {/* Pivot matrix: rows = metrics, columns = Hoja | Anterior | Acumulado */}
      <div className="totals-matrix">
        {/* Header row */}
        <div className="totals-mth totals-mth-empty" />
        {cards.map((card, i) => (
          <div className="totals-mth" key={card.title}>
            {COL_SHORT_TITLES[i] ?? card.title}
          </div>
        ))}

        {/* One row per metric */}
        {metrics.map(([label], rowIdx) => (
          <Fragment key={label}>
            <div className="totals-mlabel">{label}</div>
            {cards.map((card) => (
              <div className="totals-mcell mono-text" key={card.title}>
                {card.rows[rowIdx]?.[1] ?? "–"}
              </div>
            ))}
          </Fragment>
        ))}
      </div>

      <div className="totals-note-stack">
        <div className="status-note">
          {pageSource === "seed"
            ? "La hoja partio desde una demo local y ya queda persistida en este navegador."
            : "La hoja ya vive en almacenamiento local y conserva cambios entre sesiones."}
        </div>
        <div className="status-note">
          {syncOverview?.status === "error"
            ? "Si la API falla, los cambios siguen locales y quedan listos para reintento."
            : "Cada guardado deja la hoja lista para el siguiente sync remoto."}
        </div>
      </div>
    </section>
  );
}
