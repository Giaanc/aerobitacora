import type { LogbookViewModel } from "../../lib/logbook-view-model";
import type { LogbookSyncOverview } from "../../lib/use-logbook-page-editor";

export function LogbookTotalsPanel({
  pageSource,
  syncOverview,
  viewModel
}: Readonly<{
  pageSource: "local" | "seed";
  syncOverview: LogbookSyncOverview | null;
  viewModel: LogbookViewModel;
}>) {
  return (
    <section className="panel-card totals-panel">
      <div className="totals-panel-header">
        <div>
          <p className="editor-eyebrow">Resumen de hoja</p>
          <h3 className="editor-title">Totales operativos</h3>
        </div>
      </div>

      <div className="totals-panel-grid">
        {viewModel.totalsCards.map((card) => (
          <article className="totals-card" key={card.title}>
            <h3>{card.title}</h3>
            <div className="totals-list">
              {card.rows.map(([label, value]) => (
                <div className="totals-row" key={label}>
                  <span>{label}</span>
                  <strong className="mono-text">{value}</strong>
                </div>
              ))}
            </div>
          </article>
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
