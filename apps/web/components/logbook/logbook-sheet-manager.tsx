"use client";

import type { LogbookPageSummary } from "@aerobitacora/shared";
import type { BrowserLogbookPageConflict } from "../../lib/repositories/browser-logbook-repository";
import type { LogbookSyncOverview } from "../../lib/use-logbook-page-editor";

const formatUpdatedAt = (value: string) => {
  return new Intl.DateTimeFormat("es-CL", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
};

const buildSheetSyncLabel = (value: LogbookPageSummary["syncState"]) => {
  switch (value) {
    case "synced":
      return "synced";
    case "conflict":
      return "conflicto";
    case "error":
      return "error";
    default:
      return "pendiente";
  }
};

const formatLastSyncAt = (value: string | null) => {
  return value ? formatUpdatedAt(value) : "sin sync remoto aun";
};

export function LogbookSheetManager({
  activePageConflict,
  activePageId,
  onCreatePage,
  onDeleteActivePage,
  onOpenPage,
  onRetrySync,
  onResetAllLocalData,
  pages,
  syncOverview
}: Readonly<{
  activePageConflict: BrowserLogbookPageConflict | null;
  activePageId: string | null;
  onCreatePage: () => void;
  onDeleteActivePage: () => void;
  onOpenPage: (pageId: string) => void;
  onRetrySync: () => void;
  onResetAllLocalData: () => void;
  pages: LogbookPageSummary[];
  syncOverview: LogbookSyncOverview | null;
}>) {
  const isSheetLocked = activePageConflict !== null;

  return (
    <section className="panel-card sheet-manager-card">
      <div className="editor-header">
        <div>
          <p className="editor-eyebrow">Hojas locales</p>
          <h3 className="editor-title">Gestion de bitacoras</h3>
        </div>
        <button className="primary-action" disabled={isSheetLocked} onClick={onCreatePage} type="button">
          Nueva hoja
        </button>
      </div>

      <div className="sheet-list">
        {pages.map((sheet) => {
          const isActive = sheet.id === activePageId;

          return (
            <button
              className={`sheet-item ${isActive ? "sheet-item-active" : ""}`}
              key={sheet.id}
              onClick={() => onOpenPage(sheet.id)}
              type="button"
            >
              <span className="sheet-item-title">
                {sheet.year} · hoja {String(sheet.sheetNumber).padStart(2, "0")}
              </span>
              <span className="sheet-item-meta">
                Libro {sheet.bookNumber ?? "-"} · {formatUpdatedAt(sheet.updatedAt)}
              </span>
              <span className="sheet-item-sync">
                Sync: {buildSheetSyncLabel(sheet.syncState)}
                {isActive && activePageConflict ? " · resolver" : ""}
              </span>
            </button>
          );
        })}
      </div>

      <div className="status-note">
        Device {syncOverview?.deviceId ?? "-"} · ultimo sync {formatLastSyncAt(syncOverview?.lastSyncAt ?? null)}
      </div>
      <div className="status-note">
        {syncOverview?.pendingMutationCount ?? 0} pendientes remotos
        {syncOverview?.conflictCount ? ` · conflictos ${syncOverview.conflictCount}` : ""}
      </div>

      <div className="editor-actions">
        <button
          className="ghost-action"
          disabled={syncOverview?.status === "syncing"}
          onClick={onRetrySync}
          type="button"
        >
          {syncOverview?.status === "syncing" ? "Sincronizando..." : "Sincronizar ahora"}
        </button>
        <button
          className="danger-action"
          disabled={isSheetLocked}
          onClick={() => {
            if (window.confirm("Se eliminara la hoja activa del almacenamiento local.")) {
              onDeleteActivePage();
            }
          }}
          type="button"
        >
          Eliminar hoja activa
        </button>
        <button
          className="ghost-action"
          onClick={() => {
            if (window.confirm("Se borraran todas las hojas locales. Esta accion no se puede deshacer.")) {
              onResetAllLocalData();
            }
          }}
          type="button"
        >
          Restablecer almacenamiento local
        </button>
      </div>
    </section>
  );
}
