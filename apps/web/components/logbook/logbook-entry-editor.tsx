"use client";

import {
  createEmptyCategoryMinutes,
  createEmptyConditionMinutes,
  createEmptyRoleMinutes,
  flightCategoryKeys,
  flightRoleKeys,
  parseTimeInputToMinutes,
  type FlightEntry,
  type FlightEntryPatch,
  type FlightCategoryKey,
  type FlightRoleKey,
  type ISODateString
} from "@aerobitacora/shared";
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { formatMinutesAsTenths } from "@aerobitacora/shared";
import { logbookEntryFormSchema, type LogbookEntryFormValues } from "../../lib/logbook-entry-form.schema";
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

const entryToFormValues = (entry: FlightEntry): LogbookEntryFormValues => ({
  date: entry.date,
  aircraftModel: entry.aircraftModel,
  aircraftRegistration: entry.aircraftRegistration,
  from: entry.from,
  to: entry.to,
  totalTime: formatMinutesAsTenths(entry.totalMinutes),
  nightTime: entry.conditions.noche > 0 ? formatMinutesAsTenths(entry.conditions.noche) : "",
  crossCountryTime: entry.crossCountryMinutes > 0 ? formatMinutesAsTenths(entry.crossCountryMinutes) : "",
  ifrTime: entry.conditions.ifr > 0 ? formatMinutesAsTenths(entry.conditions.ifr) : "",
  dayLandings: entry.landings.dia > 0 ? String(entry.landings.dia) : "",
  nightLandings: entry.landings.noche > 0 ? String(entry.landings.noche) : "",
  approachesCount: entry.approaches.count > 0 ? String(entry.approaches.count) : "",
  approachesType: entry.approaches.type ?? "",
  simulatorTime: entry.simulatorMinutes > 0 ? formatMinutesAsTenths(entry.simulatorMinutes) : "",
  soloTime: entry.soloMinutes > 0 ? formatMinutesAsTenths(entry.soloMinutes) : "",
  remarks: entry.remarks
});

const resolveActiveCategoryKeys = (entry: FlightEntry): FlightCategoryKey[] => {
  const activeKeys = flightCategoryKeys.filter((key) => entry.categoryMinutes[key] > 0);
  return activeKeys.length > 0 ? activeKeys : ["monoMotor"];
};

const resolveActiveRoleKeys = (entry: FlightEntry): FlightRoleKey[] => {
  const activeKeys = flightRoleKeys.filter((key) => entry.roleMinutes[key] > 0);
  return activeKeys.length > 0 ? activeKeys : ["pic"];
};

const formValuesToPatch = (entry: FlightEntry, data: LogbookEntryFormValues): FlightEntryPatch => {
  const totalMinutes = parseTimeInputToMinutes(data.totalTime) ?? 0;
  const nightMinutes = parseTimeInputToMinutes(data.nightTime) ?? 0;
  const crossCountryMinutes = parseTimeInputToMinutes(data.crossCountryTime) ?? 0;
  const ifrMinutes = parseTimeInputToMinutes(data.ifrTime) ?? 0;
  const simulatorMinutes = parseTimeInputToMinutes(data.simulatorTime) ?? 0;
  const soloMinutes = parseTimeInputToMinutes(data.soloTime) ?? 0;
  const dayLandings = data.dayLandings.trim() ? Number(data.dayLandings) : 0;
  const nightLandings = data.nightLandings.trim() ? Number(data.nightLandings) : 0;
  const approachesCount = data.approachesCount.trim() ? Number(data.approachesCount) : 0;

  const categoryMinutes = createEmptyCategoryMinutes();
  for (const key of resolveActiveCategoryKeys(entry)) {
    categoryMinutes[key] = totalMinutes;
  }

  const roleMinutes = createEmptyRoleMinutes();
  for (const key of resolveActiveRoleKeys(entry)) {
    roleMinutes[key] = totalMinutes;
  }

  const conditions = createEmptyConditionMinutes();
  conditions.noche = nightMinutes;
  conditions.ifr = ifrMinutes;
  conditions.dia = Math.max(totalMinutes - nightMinutes, 0);

  return {
    date: data.date as ISODateString,
    aircraftModel: data.aircraftModel.trim(),
    aircraftRegistration: data.aircraftRegistration.trim().toUpperCase(),
    from: data.from.trim().toUpperCase(),
    to: data.to.trim().toUpperCase(),
    totalMinutes,
    categoryMinutes,
    landings: { dia: dayLandings, noche: nightLandings },
    conditions,
    approaches: {
      count: approachesCount,
      type: data.approachesType.trim() || null
    },
    simulatorMinutes,
    crossCountryMinutes,
    soloMinutes,
    roleMinutes,
    remarks: data.remarks.trim()
  };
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
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<LogbookEntryFormValues>({
    resolver: zodResolver(logbookEntryFormSchema),
    defaultValues: entry ? entryToFormValues(entry) : undefined
  });

  useEffect(() => {
    if (entry) {
      reset(entryToFormValues(entry));
    }
  }, [entry, reset]);

  const storageHint = useMemo(() => {
    return pageSource === "seed"
      ? "La demo inicial ya fue copiada a IndexedDB y desde aqui queda guardada localmente."
      : "Estas trabajando sobre una hoja local persistida en IndexedDB.";
  }, [pageSource]);

  const onSubmit = (data: LogbookEntryFormValues) => {
    if (!entry) return;
    onApplyEntryPatch(entry.id, formValuesToPatch(entry, data));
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

      {entry ? (
        <form noValidate onSubmit={handleSubmit(onSubmit)}>
          <div className="editor-grid">
            <label className="editor-field">
              <span>Fecha</span>
              <input
                className={`editor-input mono-text${errors.date ? " editor-input-error" : ""}`}
                disabled={disabled}
                type="date"
                {...register("date")}
              />
              {errors.date && <span className="editor-field-error">{errors.date.message}</span>}
            </label>

            <label className="editor-field">
              <span>Modelo</span>
              <input
                className={`editor-input${errors.aircraftModel ? " editor-input-error" : ""}`}
                disabled={disabled}
                placeholder="C172"
                type="text"
                {...register("aircraftModel")}
              />
              {errors.aircraftModel && <span className="editor-field-error">{errors.aircraftModel.message}</span>}
            </label>

            <label className="editor-field">
              <span>Matricula</span>
              <input
                className={`editor-input mono-text${errors.aircraftRegistration ? " editor-input-error" : ""}`}
                disabled={disabled}
                placeholder="CCAK"
                type="text"
                {...register("aircraftRegistration", {
                  setValueAs: (v: string) => v.toUpperCase()
                })}
              />
              {errors.aircraftRegistration && <span className="editor-field-error">{errors.aircraftRegistration.message}</span>}
            </label>

            <label className="editor-field">
              <span>Tiempo total</span>
              <input
                className={`editor-input mono-text${errors.totalTime ? " editor-input-error" : ""}`}
                disabled={disabled}
                placeholder="1.3 o 1:18"
                type="text"
                {...register("totalTime")}
              />
              {errors.totalTime && <span className="editor-field-error">{errors.totalTime.message}</span>}
            </label>

            <label className="editor-field">
              <span>Desde</span>
              <input
                className={`editor-input mono-text${errors.from ? " editor-input-error" : ""}`}
                disabled={disabled}
                placeholder="SCAN"
                type="text"
                {...register("from", {
                  setValueAs: (v: string) => v.toUpperCase()
                })}
              />
              {errors.from && <span className="editor-field-error">{errors.from.message}</span>}
            </label>

            <label className="editor-field">
              <span>Hasta</span>
              <input
                className={`editor-input mono-text${errors.to ? " editor-input-error" : ""}`}
                disabled={disabled}
                placeholder="SCCH"
                type="text"
                {...register("to", {
                  setValueAs: (v: string) => v.toUpperCase()
                })}
              />
              {errors.to && <span className="editor-field-error">{errors.to.message}</span>}
            </label>

            <label className="editor-field">
              <span>Travesia</span>
              <input
                className={`editor-input mono-text${errors.crossCountryTime ? " editor-input-error" : ""}`}
                disabled={disabled}
                placeholder="0.5"
                type="text"
                {...register("crossCountryTime")}
              />
              {errors.crossCountryTime && <span className="editor-field-error">{errors.crossCountryTime.message}</span>}
            </label>

            <label className="editor-field">
              <span>Noche</span>
              <input
                className={`editor-input mono-text${errors.nightTime ? " editor-input-error" : ""}`}
                disabled={disabled}
                placeholder="0.4"
                type="text"
                {...register("nightTime")}
              />
              {errors.nightTime && <span className="editor-field-error">{errors.nightTime.message}</span>}
            </label>

            <label className="editor-field">
              <span>IFR</span>
              <input
                className={`editor-input mono-text${errors.ifrTime ? " editor-input-error" : ""}`}
                disabled={disabled}
                placeholder="2.4"
                type="text"
                {...register("ifrTime")}
              />
              {errors.ifrTime && <span className="editor-field-error">{errors.ifrTime.message}</span>}
            </label>

            <label className="editor-field">
              <span>Aterrizajes dia</span>
              <input
                className={`editor-input mono-text${errors.dayLandings ? " editor-input-error" : ""}`}
                disabled={disabled}
                placeholder="4"
                type="text"
                {...register("dayLandings")}
              />
              {errors.dayLandings && <span className="editor-field-error">{errors.dayLandings.message}</span>}
            </label>

            <label className="editor-field">
              <span>Aterrizajes noche</span>
              <input
                className={`editor-input mono-text${errors.nightLandings ? " editor-input-error" : ""}`}
                disabled={disabled}
                placeholder="1"
                type="text"
                {...register("nightLandings")}
              />
              {errors.nightLandings && <span className="editor-field-error">{errors.nightLandings.message}</span>}
            </label>

            <label className="editor-field">
              <span>Aproximaciones</span>
              <input
                className={`editor-input mono-text${errors.approachesCount ? " editor-input-error" : ""}`}
                disabled={disabled}
                placeholder="2"
                type="text"
                {...register("approachesCount")}
              />
              {errors.approachesCount && <span className="editor-field-error">{errors.approachesCount.message}</span>}
            </label>

            <label className="editor-field">
              <span>Tipo APP</span>
              <input
                className="editor-input"
                disabled={disabled}
                placeholder="ILS / VOR"
                type="text"
                {...register("approachesType")}
              />
            </label>

            <label className="editor-field">
              <span>Simulador</span>
              <input
                className={`editor-input mono-text${errors.simulatorTime ? " editor-input-error" : ""}`}
                disabled={disabled}
                placeholder="1.0"
                type="text"
                {...register("simulatorTime")}
              />
              {errors.simulatorTime && <span className="editor-field-error">{errors.simulatorTime.message}</span>}
            </label>

            <label className="editor-field">
              <span>Solo</span>
              <input
                className={`editor-input mono-text${errors.soloTime ? " editor-input-error" : ""}`}
                disabled={disabled}
                placeholder="0.8"
                type="text"
                {...register("soloTime")}
              />
              {errors.soloTime && <span className="editor-field-error">{errors.soloTime.message}</span>}
            </label>

            <label className="editor-field editor-field-full">
              <span>Observaciones</span>
              <textarea
                className="editor-input editor-textarea"
                disabled={disabled}
                placeholder="Notas del vuelo"
                rows={4}
                {...register("remarks")}
              />
            </label>
          </div>

          <div className="editor-callout">
            Los tiempos siguen guardandose como minutos enteros en dominio. Aqui puedes escribir
            `1.3` o `1:18` y AeroBitacora lo convierte internamente.
          </div>

          {errorMessage ? <p className="editor-error">{errorMessage}</p> : null}

          <div className="editor-actions">
            <button className="primary-action" type="submit">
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
        </form>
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
