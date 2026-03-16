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
              <th className="group-header" colSpan={8}>
                Avion / categoria
              </th>
              <th className="group-header" colSpan={2}>
                Aterrizajes
              </th>
              <th className="group-header" colSpan={3}>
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
              <th className="group-header" colSpan={4}>
                Tipo de tiempo de vuelo
              </th>
              <th className="group-header" rowSpan={2}>
                Observaciones
              </th>
            </tr>
            <tr>
              {Object.values(flightCategoryLabels).map((label) => (
                <th key={label}>{label}</th>
              ))}
              <th>D</th>
              <th>N</th>
              {Object.values(flightConditionLabels).map((label) => (
                <th key={label}>{label}</th>
              ))}
              <th>No</th>
              <th>Tipo</th>
              {Object.values(flightRoleLabels).map((label) => (
                <th key={label}>{label}</th>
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
                  <td className="cell-mono" key={cell.key}>
                    {cell.value}
                  </td>
                ))}
                <td className="cell-mono">{totalsRow.landingsDia}</td>
                <td className="cell-mono">{totalsRow.landingsNoche}</td>
                {totalsRow.conditionCells.map((cell) => (
                  <td className="cell-mono" key={cell.key}>
                    {cell.value}
                  </td>
                ))}
                <td className="cell-mono">{totalsRow.approachesCount}</td>
                <td />
                <td className="cell-mono">{totalsRow.simulator}</td>
                <td className="cell-mono">{totalsRow.crossCountry}</td>
                <td className="cell-mono">{totalsRow.solo}</td>
                {totalsRow.roleCells.map((cell) => (
                  <td className="cell-mono" key={cell.key}>
                    {cell.value}
                  </td>
                ))}
                <td />
              </tr>
            ))}
          </tfoot>
        </table>
      </div>
    </section>
  );
}
