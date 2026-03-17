"use client";

import { flightCategoryLabels, flightConditionLabels, flightRoleLabels } from "@aerobitacora/shared";
import type { LogbookSyncOverview } from "../../lib/use-logbook-page-editor";
import type { LogbookViewModel } from "../../lib/logbook-view-model";
import { LogbookRow } from "./logbook-row";

const buildSaveStateLabel = (saveState: "idle" | "dirty" | "saving" | "saved" | "error") => {
  switch (saveState) {
    case "dirty":
      return "Pendiente";
    case "saving":
      return "Guardando";
    case "saved":
      return "Guardado";
    case "error":
      return "Error";
    default:
      return "Listo";
  }
};

const formatLastSavedAt = (lastSavedAt: string | null) => {
  if (!lastSavedAt) {
    return "Sin escrituras locales todavia";
  }

  return new Intl.DateTimeFormat("es-CL", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit"
  }).format(new Date(lastSavedAt));
};

export function LogbookTable({
  disabled = false,
  lastSavedAt,
  onAddEntry,
  onSelectEntry,
  onToggleSidebar,
  saveState,
  selectedEntryId,
  sidebarOpen = true,
  syncOverview,
  viewModel
}: Readonly<{
  disabled?: boolean;
  lastSavedAt: string | null;
  onAddEntry: () => void;
  onSelectEntry: (entryId: string) => void;
  onToggleSidebar?: () => void;
  saveState: "idle" | "dirty" | "saving" | "saved" | "error";
  selectedEntryId: string | null;
  sidebarOpen?: boolean;
  syncOverview: LogbookSyncOverview | null;
  viewModel: LogbookViewModel;
}>) {
  return (
    <section className="table-card">
      <div className="table-toolbar">
        <div>
          <h2 className="section-title">Hoja digital operativa</h2>
          <p className="section-copy">
            Encabezados basados en la bitacora fisica, con lectura optimizada para desktop y
            validacion rapida de totales.
          </p>
        </div>
        <div className="toolbar-actions">
          <div className="toolbar-statuses">
            <span className={`save-chip save-chip-${saveState}`}>
              {buildSaveStateLabel(saveState)}
            </span>
            <span className={`save-chip save-chip-sync save-chip-sync-${syncOverview?.status ?? "idle"}`}>
              {syncOverview?.pendingMutationCount ?? 0} sync pendientes
            </span>
            <span className="toolbar-meta">{formatLastSavedAt(lastSavedAt)}</span>
          </div>
          <button className="primary-action" disabled={disabled} onClick={onAddEntry} type="button">
            Nueva entrada
          </button>
          <span className="section-badge">{viewModel.rows.length} movimientos</span>
          {onToggleSidebar && (
            <button
              aria-label={sidebarOpen ? "Ocultar panel lateral" : "Mostrar panel lateral"}
              className="sidebar-toggle-btn"
              onClick={onToggleSidebar}
              title={sidebarOpen ? "Ocultar panel" : "Mostrar panel"}
              type="button"
            >
              {sidebarOpen ? "▶" : "◀"}
            </button>
          )}
        </div>
      </div>

      <div className="table-scroll">
        <table className="logbook-table">
          <thead>
            <tr>
              <th className="group-header" rowSpan={2}>
                Linea
              </th>
              <th className="group-header" rowSpan={2}>
                Fecha
              </th>
              <th className="group-header" rowSpan={2}>
                Aeronave
              </th>
              <th className="group-header" rowSpan={2}>
                Ruta
              </th>
              <th className="group-header" rowSpan={2}>
                Total
              </th>
              <th className="group-header col-category-detail" colSpan={8}>
                Avion / categoria
              </th>
              <th className="group-header" colSpan={2}>
                Aterrizajes
              </th>
              <th className="group-header col-condition-detail" colSpan={3}>
                Condiciones de vuelo
              </th>
              <th className="group-header" colSpan={2}>
                APP
              </th>
              <th className="group-header" rowSpan={2}>
                Sim
              </th>
              <th className="group-header" rowSpan={2}>
                Travesia
              </th>
              <th className="group-header" rowSpan={2}>
                Solo
              </th>
              <th className="group-header col-role-detail" colSpan={4}>
                Tipo de tiempo de vuelo
              </th>
              <th className="group-header" rowSpan={2}>
                Observaciones
              </th>
            </tr>
            <tr>
              {Object.values(flightCategoryLabels).map((label) => (
                <th className="col-category-detail" key={label}>{label}</th>
              ))}
              <th>D</th>
              <th>N</th>
              {Object.values(flightConditionLabels).map((label) => (
                <th className="col-condition-detail" key={label}>{label}</th>
              ))}
              <th>No</th>
              <th>Tipo</th>
              {Object.values(flightRoleLabels).map((label) => (
                <th className="col-role-detail" key={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {viewModel.rows.length > 0 ? (
              viewModel.rows.map((row) => (
                <LogbookRow
                  isSelected={row.id === selectedEntryId}
                  key={row.id}
                  onSelect={onSelectEntry}
                  row={row}
                />
              ))
            ) : (
              <tr>
                <td className="empty-table-cell" colSpan={28}>
                  Aun no hay movimientos en esta hoja. Usa `Nueva entrada` para comenzar.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            {viewModel.tableFooter.map((totalsRow) => (
              <tr key={totalsRow.label}>
                <td className="tfoot-label" colSpan={2}>
                  {totalsRow.label}
                </td>
                <td />
                <td />
                <td className="cell-mono">{totalsRow.total}</td>
                {totalsRow.categoryCells.map((cell) => (
                  <td className="cell-mono col-category-detail" key={cell.key}>
                    {cell.value}
                  </td>
                ))}
                <td className="cell-mono">{totalsRow.landingsDia}</td>
                <td className="cell-mono">{totalsRow.landingsNoche}</td>
                {totalsRow.conditionCells.map((cell) => (
                  <td className="cell-mono col-condition-detail" key={cell.key}>
                    {cell.value}
                  </td>
                ))}
                <td className="cell-mono">{totalsRow.approachesCount}</td>
                <td />
                <td className="cell-mono">{totalsRow.simulator}</td>
                <td className="cell-mono">{totalsRow.crossCountry}</td>
                <td className="cell-mono">{totalsRow.solo}</td>
                {totalsRow.roleCells.map((cell) => (
                  <td className="cell-mono col-role-detail" key={cell.key}>
                    {cell.value}
                  </td>
                ))}
                <td />
              </tr>
            ))}
          </tfoot>
        </table>
      </div>

      {/* Mobile card view */}
      <div className="flight-cards">
        {viewModel.rows.map((row) => (
          <div
            key={row.id}
            className={`flight-card${row.id === selectedEntryId ? " expanded" : ""}`}
            onClick={() => onSelectEntry(row.id)}
            role="button"
            tabIndex={0}
          >
            <div className="flight-card-header">
              <span className="flight-card-date mono-text">{row.date}</span>
              <span className="flight-card-total mono-text">{row.total}</span>
            </div>
            <div className="flight-card-body">
              <span className="flight-card-aircraft">
                <strong>{row.aircraftTitle}</strong> {row.aircraftSubtitle}
              </span>
              <span className="flight-card-route">
                <strong>{row.from}</strong> → {row.to}
              </span>
            </div>
            <div className="flight-card-stats">
              {row.landingsDia !== "-" && (
                <div className="flight-card-stat">
                  <span className="flight-card-stat-label">Aterr.</span>
                  <span className="mono-text">{row.landingsDia}</span>
                </div>
              )}
              {row.crossCountry !== "-" && (
                <div className="flight-card-stat">
                  <span className="flight-card-stat-label">Trav.</span>
                  <span className="mono-text">{row.crossCountry}</span>
                </div>
              )}
              {row.remarks && (
                <div className="flight-card-stat flight-card-remark">
                  <span className="flight-card-stat-label">Obs.</span>
                  <span>{row.remarks}</span>
                </div>
              )}
            </div>
            {row.id === selectedEntryId && (
              <div className="flight-card-detail">
                <div className="flight-card-detail-grid">
                  {row.categoryCells.filter(c => c.value !== "-").map(c => (
                    <div key={c.key} className="flight-card-detail-item">
                      <span className="flight-card-stat-label">{c.label}</span>
                      <span className="mono-text">{c.value}</span>
                    </div>
                  ))}
                  {row.conditionCells.filter(c => c.value !== "-").map(c => (
                    <div key={c.key} className="flight-card-detail-item">
                      <span className="flight-card-stat-label">{c.label}</span>
                      <span className="mono-text">{c.value}</span>
                    </div>
                  ))}
                  {row.roleCells.filter(c => c.value !== "-").map(c => (
                    <div key={c.key} className="flight-card-detail-item">
                      <span className="flight-card-stat-label">{c.label}</span>
                      <span className="mono-text">{c.value}</span>
                    </div>
                  ))}
                  {row.simulator !== "-" && (
                    <div className="flight-card-detail-item">
                      <span className="flight-card-stat-label">Simulador</span>
                      <span className="mono-text">{row.simulator}</span>
                    </div>
                  )}
                  {row.solo !== "-" && (
                    <div className="flight-card-detail-item">
                      <span className="flight-card-stat-label">Solo</span>
                      <span className="mono-text">{row.solo}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
