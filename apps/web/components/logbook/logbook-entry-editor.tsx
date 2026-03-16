"use client";

import type { FlightEntry, FlightEntryPatch } from "@aerobitacora/shared";
import { useEffect, useMemo, useState } from "react";
import {
  buildEntryPatchFromForm,
  createEntryFormValues,
  type LogbookEntryFormValues
} from "../../lib/logbook-entry-form";
import type {
  LogbookPageSource,
  LogbookSaveState,
  LogbookSyncOverview
} from "../../lib/use-logbook-page-editor";

const buildSaveStateLabel = (saveState: LogbookSaveState) => {
  switch (saveState) {
    case "dirty":
      return "Pendientes locales";
    case "saving":
      return "Guardando local";
    case "saved":
      return "Guardado local";
    case "error":
      return "Error local";
    default:
      return "Listo para editar";
  }
};

const formatLastSavedAt = (value: string | null) => {
  if (!value) {
    return "Aun no se registra una escritura local.";
  }

  return new Intl.DateTimeFormat("es-CL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
};

const buildSyncLabel = (syncOverview: LogbookSyncOverview | null) => {
  if (!syncOverview) {
    return "Sync aun no inicializado";
  }

  switch (syncOverview.status) {
    case "syncing":
      return "Sincronizando API";
    case "synced":
      return syncOverview.pendingMutationCount > 0
        ? `Pendientes por subir: ${syncOverview.pendingMutationCount}`
        : "Sync al dia";
    case "error":
      return syncOverview.pendingMutationCount > 0
        ? `API no disponible, pendientes: ${syncOverview.pendingMutationCount}`
        : "Sync con incidencias";
    default:
      return syncOverview.pendingMutationCount > 0
        ? `Pendientes por subir: ${syncOverview.pendingMutationCount}`
        : "Listo para sync";
  }
};

export function LogbookEntryEditor({
  disabled = false,
  entry,
  errorMessage,
  lastSavedAt,
  onAddEntry,
  onApplyEntryPatch,
  onDeleteEntry,
  onResetDemo,
  pageSource,
  saveState,
  syncOverview
}: Readonly<{
  disabled?: boolean;
  entry: FlightEntry | null;
  errorMessage: string | null;
  lastSavedAt: string | null;
  onAddEntry: () => void;
  onApplyEntryPatch: (entryId: string, patch: FlightEntryPatch) => void;
  onDeleteEntry: () => void;
  onResetDemo: () => void;
  pageSource: LogbookPageSource;
  saveState: LogbookSaveState;
  syncOverview: LogbookSyncOverview | null;
}>) {
  const [formValues, setFormValues] = useState<LogbookEntryFormValues | null>(null);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);

  useEffect(() => {
    setFormValues(entry ? createEntryFormValues(entry) : null);
    setValidationMessage(null);
  }, [entry]);

  const storageHint = useMemo(() => {
    return pageSource === "seed"
      ? "La demo inicial ya fue copiada a IndexedDB y desde aqui queda guardada localmente."
      : "Estas trabajando sobre una hoja local persistida en IndexedDB.";
  }, [pageSource]);

  const handleFieldChange = (field: keyof LogbookEntryFormValues, value: string) => {
    setFormValues((current) => {
      if (!current) {
        return current;
      }

      return {
        ...current,
        [field]: value
      };
    });
  };

  const handleApplyChanges = () => {
    if (!entry || !formValues) {
      return;
    }

    const result = buildEntryPatchFromForm(entry, formValues);

    if ("error" in result) {
      setValidationMessage(result.error);
      return;
    }

    setValidationMessage(null);
    onApplyEntryPatch(entry.id, result.patch);
  };

  return (
    <section className="panel-card editor-card">
      <div className="editor-header">
        <div>
          <p className="editor-eyebrow">Editor local</p>
          <h3 className="editor-title">
            {entry ? `Linea ${String(entry.lineNumber).padStart(2, "0")}` : "Sin fila activa"}
          </h3>
        </div>

        <button className="primary-action" onClick={onAddEntry} type="button">
          {disabled ? "Editor bloqueado por conflicto" : "Nueva entrada"}
        </button>
      </div>

      <div className="editor-status-stack">
        <div className={`save-chip save-chip-${saveState}`}>
          <span>{buildSaveStateLabel(saveState)}</span>
        </div>
        <div className={`save-chip save-chip-sync save-chip-sync-${syncOverview?.status ?? "idle"}`}>
          <span>{buildSyncLabel(syncOverview)}</span>
        </div>
        <p className="editor-meta">Ultimo guardado: {formatLastSavedAt(lastSavedAt)}</p>
        <p className="editor-hint">{storageHint}</p>
        {syncOverview?.lastSyncError ? (
          <p className="editor-hint">Ultimo error sync: {syncOverview.lastSyncError}</p>
        ) : null}
      </div>

      {entry && formValues ? (
        <>
          <div className="editor-grid">
            <label className="editor-field">
              <span>Fecha</span>
              <input
                className="editor-input mono-text"
                disabled={disabled}
                onChange={(event) => handleFieldChange("date", event.target.value)}
                type="date"
                value={formValues.date}
              />
            </label>

            <label className="editor-field">
              <span>Modelo</span>
              <input
                className="editor-input"
                disabled={disabled}
                onChange={(event) => handleFieldChange("aircraftModel", event.target.value)}
                placeholder="C172"
                type="text"
                value={formValues.aircraftModel}
              />
            </label>

            <label className="editor-field">
              <span>Matricula</span>
              <input
                className="editor-input mono-text"
                disabled={disabled}
                onChange={(event) =>
                  handleFieldChange("aircraftRegistration", event.target.value.toUpperCase())
                }
                placeholder="CCAK"
                type="text"
                value={formValues.aircraftRegistration}
              />
            </label>

            <label className="editor-field">
              <span>Tiempo total</span>
              <input
                className="editor-input mono-text"
                disabled={disabled}
                onChange={(event) => handleFieldChange("totalTime", event.target.value)}
                placeholder="1.3 o 1:18"
                type="text"
                value={formValues.totalTime}
              />
            </label>

            <label className="editor-field">
              <span>Desde</span>
              <input
                className="editor-input mono-text"
                disabled={disabled}
                onChange={(event) => handleFieldChange("from", event.target.value.toUpperCase())}
                placeholder="SCAN"
                type="text"
                value={formValues.from}
              />
            </label>

            <label className="editor-field">
              <span>Hasta</span>
              <input
                className="editor-input mono-text"
                disabled={disabled}
                onChange={(event) => handleFieldChange("to", event.target.value.toUpperCase())}
                placeholder="SCCH"
                type="text"
                value={formValues.to}
              />
            </label>

            <label className="editor-field">
              <span>Travesia</span>
              <input
                className="editor-input mono-text"
                disabled={disabled}
                onChange={(event) => handleFieldChange("crossCountryTime", event.target.value)}
                placeholder="0.5"
                type="text"
                value={formValues.crossCountryTime}
              />
            </label>

            <label className="editor-field">
              <span>Noche</span>
              <input
                className="editor-input mono-text"
                disabled={disabled}
                onChange={(event) => handleFieldChange("nightTime", event.target.value)}
                placeholder="0.4"
                type="text"
                value={formValues.nightTime}
              />
            </label>

            <label className="editor-field">
              <span>IFR</span>
              <input
                className="editor-input mono-text"
                disabled={disabled}
                onChange={(event) => handleFieldChange("ifrTime", event.target.value)}
                placeholder="2.4"
                type="text"
                value={formValues.ifrTime}
              />
            </label>

            <label className="editor-field">
              <span>Aterrizajes dia</span>
              <input
                className="editor-input mono-text"
                disabled={disabled}
                onChange={(event) => handleFieldChange("dayLandings", event.target.value)}
                placeholder="4"
                type="text"
                value={formValues.dayLandings}
              />
            </label>

            <label className="editor-field">
              <span>Aterrizajes noche</span>
              <input
                className="editor-input mono-text"
                disabled={disabled}
                onChange={(event) => handleFieldChange("nightLandings", event.target.value)}
                placeholder="1"
                type="text"
                value={formValues.nightLandings}
              />
            </label>

            <label className="editor-field">
              <span>Aproximaciones</span>
              <input
                className="editor-input mono-text"
                disabled={disabled}
                onChange={(event) => handleFieldChange("approachesCount", event.target.value)}
                placeholder="2"
                type="text"
                value={formValues.approachesCount}
              />
            </label>

            <label className="editor-field">
              <span>Tipo APP</span>
              <input
                className="editor-input"
                disabled={disabled}
                onChange={(event) => handleFieldChange("approachesType", event.target.value)}
                placeholder="ILS / VOR"
                type="text"
                value={formValues.approachesType}
              />
            </label>

            <label className="editor-field">
              <span>Simulador</span>
              <input
                className="editor-input mono-text"
                disabled={disabled}
                onChange={(event) => handleFieldChange("simulatorTime", event.target.value)}
                placeholder="1.0"
                type="text"
                value={formValues.simulatorTime}
              />
            </label>

            <label className="editor-field">
              <span>Solo</span>
              <input
                className="editor-input mono-text"
                disabled={disabled}
                onChange={(event) => handleFieldChange("soloTime", event.target.value)}
                placeholder="0.8"
                type="text"
                value={formValues.soloTime}
              />
            </label>

            <label className="editor-field editor-field-full">
              <span>Observaciones</span>
              <textarea
                className="editor-input editor-textarea"
                disabled={disabled}
                onChange={(event) => handleFieldChange("remarks", event.target.value)}
                placeholder="Notas del vuelo"
                rows={4}
                value={formValues.remarks}
              />
            </label>
          </div>

          <div className="editor-callout">
            Los tiempos siguen guardandose como minutos enteros en dominio. Aqui puedes escribir
            `1.3` o `1:18` y AeroBitacora lo convierte internamente.
          </div>

          {validationMessage ? <p className="editor-error">{validationMessage}</p> : null}
          {errorMessage ? <p className="editor-error">{errorMessage}</p> : null}

          <div className="editor-actions">
            <button className="primary-action" onClick={handleApplyChanges} type="button">
              {disabled ? "Resuelve el conflicto para editar" : "Aplicar cambios"}
            </button>
            <button
              className="danger-action"
              disabled={disabled}
              onClick={() => {
                if (window.confirm("Se eliminara la fila seleccionada de esta hoja local.")) {
                  onDeleteEntry();
                }
              }}
              type="button"
            >
              Eliminar fila
            </button>
            <button
              className="ghost-action"
              onClick={() => {
                if (window.confirm("Se restablecera todo el almacenamiento local con una demo nueva.")) {
                  onResetDemo();
                }
              }}
              type="button"
            >
              Restablecer datos locales
            </button>
          </div>
        </>
      ) : (
        <div className="editor-empty-state">
          <p>No hay una fila activa para editar todavia.</p>
          <button className="primary-action" onClick={onAddEntry} type="button">
            {disabled ? "Resuelve el conflicto para editar" : "Crear primera entrada"}
          </button>
        </div>
      )}
    </section>
  );
}
