"use client";

import type {
  BrowserLogbookPageConflict,
  BrowserLogbookPageConflictResolution
} from "../../lib/repositories/browser-logbook-repository";
import type { LogbookSyncOverview } from "../../lib/use-logbook-page-editor";

const formatTimestamp = (value: string | null) => {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("es-CL", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
};

const getLatestEntryTimestamp = (entries: Array<{ audit: { updatedAt: string } }>) => {
  return entries.reduce<string | null>((latest, entry) => {
    if (latest === null || entry.audit.updatedAt > latest) {
      return entry.audit.updatedAt;
    }

    return latest;
  }, null);
};

const describeConflict = (type: string) => {
  switch (type) {
    case "stale-local-page":
      return {
        eyebrow: "Conflicto de edicion",
        title: "La hoja cambio en otro dispositivo.",
        copy:
          "Tus cambios locales partieron desde una revision antigua. Puedes tomar la version remota o reenviar tu version local."
      };
    case "stale-local-delete":
      return {
        eyebrow: "Conflicto de borrado",
        title: "La hoja reaparecio en remoto.",
        copy:
          "Otro dispositivo actualizo la hoja antes de que tu borrado local llegara al servidor. Decide si recuperarla o eliminarla otra vez."
      };
    default:
      return {
        eyebrow: "Conflicto remoto",
        title: "La hoja fue borrada en remoto.",
        copy:
          "Conserva tu copia local para volver a subirla o acepta el borrado remoto para retirarla de este dispositivo."
      };
  }
};

const actionLabels: Record<BrowserLogbookPageConflictResolution, string> = {
  server_wins: "Usar version remota",
  keep_local_and_resync: "Conservar local y resincronizar",
  keep_page: "Recuperar hoja remota",
  delete_locally_again: "Eliminar otra vez y resincronizar",
  accept_remote_delete: "Aceptar borrado remoto"
};

export function LogbookConflictPanel({
  conflict,
  isResolving,
  onResolve,
  syncOverview
}: Readonly<{
  conflict: BrowserLogbookPageConflict | null;
  isResolving: boolean;
  onResolve: (resolution: BrowserLogbookPageConflictResolution) => void;
  syncOverview: LogbookSyncOverview | null;
}>) {
  if (!conflict) {
    return null;
  }

  const copy = describeConflict(conflict.type);
  const hasLocalPage = conflict.type === "stale-local-page" || conflict.type === "remote-delete";
  const hasRemotePage = conflict.type === "stale-local-page" || conflict.type === "stale-local-delete";
  const hasDeletedAt = conflict.type === "stale-local-delete";

  return (
    <section className="panel-card conflict-card">
      <div className="editor-header conflict-header">
        <div>
          <p className="editor-eyebrow">{copy.eyebrow}</p>
          <h3 className="editor-title">{copy.title}</h3>
        </div>
        <span className="conflict-chip">Atencion requerida</span>
      </div>

      <p className="editor-hint">{copy.copy}</p>

      <div className="conflict-grid">
        {hasLocalPage ? (
          <article className="conflict-metric-card">
            <span className="conflict-metric-label">Local</span>
            <strong className="conflict-metric-value">{conflict.localPage.entries.length} filas</strong>
            <span className="sheet-item-meta">
              Rev {conflict.localServerRevision ?? "sin revision"}
            </span>
            <span className="sheet-item-meta">
              Actualizada {formatTimestamp(getLatestEntryTimestamp(conflict.localPage.entries))}
            </span>
          </article>
        ) : null}

        {hasRemotePage ? (
          <article className="conflict-metric-card">
            <span className="conflict-metric-label">Remoto</span>
            <strong className="conflict-metric-value">{conflict.remotePage.entries.length} filas</strong>
            <span className="sheet-item-meta">
              Rev {conflict.remoteServerRevision ?? (conflict.type === "stale-local-delete" ? conflict.previousServerRevision : null) ?? "sin revision"}
            </span>
            <span className="sheet-item-meta">
              Actualizada {formatTimestamp(getLatestEntryTimestamp(conflict.remotePage.entries))}
            </span>
          </article>
        ) : null}

        {hasDeletedAt ? (
          <article className="conflict-metric-card">
            <span className="conflict-metric-label">Borrado local</span>
            <strong className="conflict-metric-value">Pendiente</strong>
            <span className="sheet-item-meta">Marcado {formatTimestamp(conflict.deletedAt)}</span>
          </article>
        ) : null}
      </div>

      <div className="status-note conflict-note">
        Estado remoto {syncOverview?.status ?? "idle"}
        {syncOverview?.conflictCount ? ` · conflictos activos ${syncOverview.conflictCount}` : ""}
      </div>

      <div className="editor-actions">
        {conflict.resolutionOptions.map((resolution) => (
          <button
            className={resolution === "server_wins" || resolution === "accept_remote_delete" ? "ghost-action" : "primary-action"}
            disabled={isResolving}
            key={resolution}
            onClick={() => {
              onResolve(resolution);
            }}
            type="button"
          >
            {isResolving ? "Resolviendo..." : actionLabels[resolution]}
          </button>
        ))}
      </div>
    </section>
  );
}
