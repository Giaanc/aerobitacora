"use client";

import {
  parseTimeInputToMinutes,
  type EditablePageFields,
  type LogbookPage,
  type NumericTotals
} from "@aerobitacora/shared";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { logbookPageMetadataFormSchema, type LogbookPageMetadataFormValues } from "../../lib/logbook-page-form.schema";

const cloneNumericTotals = (totals: NumericTotals): NumericTotals => ({
  totalMinutes: totals.totalMinutes,
  categoryMinutes: { ...totals.categoryMinutes },
  landings: { ...totals.landings },
  conditions: { ...totals.conditions },
  approachesCount: totals.approachesCount,
  simulatorMinutes: totals.simulatorMinutes,
  crossCountryMinutes: totals.crossCountryMinutes,
  soloMinutes: totals.soloMinutes,
  roleMinutes: { ...totals.roleMinutes }
});

const pageToFormValues = (page: LogbookPage): LogbookPageMetadataFormValues => ({
  year: String(page.year),
  sheetNumber: String(page.sheetNumber),
  bookNumber: page.bookNumber ? String(page.bookNumber) : "",
  previousTotalTime: (page.previousTotals.totalMinutes / 60).toFixed(1),
  previousMonoMotorTime: (page.previousTotals.categoryMinutes.monoMotor / 60).toFixed(1),
  previousIfrTime: (page.previousTotals.conditions.ifr / 60).toFixed(1),
  previousCrossCountryTime: (page.previousTotals.crossCountryMinutes / 60).toFixed(1),
  previousPicTime: (page.previousTotals.roleMinutes.pic / 60).toFixed(1),
  previousDayLandings: String(page.previousTotals.landings.dia),
  previousNightLandings: String(page.previousTotals.landings.noche)
});

const formValuesToPatch = (
  page: LogbookPage,
  data: LogbookPageMetadataFormValues
): Partial<EditablePageFields> => {
  const previousTotals = cloneNumericTotals(page.previousTotals);
  previousTotals.totalMinutes = parseTimeInputToMinutes(data.previousTotalTime) ?? 0;
  previousTotals.categoryMinutes.monoMotor = parseTimeInputToMinutes(data.previousMonoMotorTime) ?? 0;
  previousTotals.conditions.ifr = parseTimeInputToMinutes(data.previousIfrTime) ?? 0;
  previousTotals.crossCountryMinutes = parseTimeInputToMinutes(data.previousCrossCountryTime) ?? 0;
  previousTotals.roleMinutes.pic = parseTimeInputToMinutes(data.previousPicTime) ?? 0;
  previousTotals.landings.dia = data.previousDayLandings.trim() ? Number(data.previousDayLandings) : 0;
  previousTotals.landings.noche = data.previousNightLandings.trim() ? Number(data.previousNightLandings) : 0;

  return {
    year: Number(data.year),
    sheetNumber: Number(data.sheetNumber),
    bookNumber: data.bookNumber.trim() ? Number(data.bookNumber) : null,
    previousTotals
  };
};

export function LogbookPageMetadataEditor({
  disabled = false,
  onApplyMetadataPatch,
  page
}: Readonly<{
  disabled?: boolean;
  onApplyMetadataPatch: (patch: Partial<LogbookPage>) => string | null;
  page: LogbookPage | null;
}>) {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors }
  } = useForm<LogbookPageMetadataFormValues>({
    resolver: zodResolver(logbookPageMetadataFormSchema),
    defaultValues: page ? pageToFormValues(page) : undefined
  });

  useEffect(() => {
    if (page) {
      reset(pageToFormValues(page));
    }
  }, [page, reset]);

  const onSubmit = (data: LogbookPageMetadataFormValues) => {
    if (!page) return;
    const applyError = onApplyMetadataPatch(formValuesToPatch(page, data));
    if (applyError) {
      setError("root", { message: applyError });
    }
  };

  if (!page) {
    return null;
  }

  return (
    <section className="panel-card metadata-card">
      <div className="metadata-card-header">
        <p className="editor-eyebrow">Datos de hoja</p>
        <h3 className="editor-title">Metadata y arrastre</h3>
        <p className="editor-hint metadata-card-copy">
          Mantiene juntos el encabezado de la hoja y el arrastre previo que alimenta la primera
          linea editable.
        </p>
      </div>

      <form noValidate onSubmit={handleSubmit(onSubmit)}>
        <div className="editor-grid metadata-editor-grid">
          <label className="editor-field">
            <span>Ano</span>
            <input
              className={`editor-input mono-text${errors.year ? " editor-input-error" : ""}`}
              disabled={disabled}
              type="text"
              {...register("year")}
            />
            {errors.year && <span className="editor-field-error">{errors.year.message}</span>}
          </label>

          <label className="editor-field">
            <span>Hoja</span>
            <input
              className={`editor-input mono-text${errors.sheetNumber ? " editor-input-error" : ""}`}
              disabled={disabled}
              type="text"
              {...register("sheetNumber")}
            />
            {errors.sheetNumber && <span className="editor-field-error">{errors.sheetNumber.message}</span>}
          </label>

          <label className="editor-field">
            <span>Libro</span>
            <input
              className={`editor-input mono-text${errors.bookNumber ? " editor-input-error" : ""}`}
              disabled={disabled}
              type="text"
              {...register("bookNumber")}
            />
            {errors.bookNumber && <span className="editor-field-error">{errors.bookNumber.message}</span>}
          </label>

          <label className="editor-field">
            <span>Total anterior</span>
            <input
              className={`editor-input mono-text${errors.previousTotalTime ? " editor-input-error" : ""}`}
              disabled={disabled}
              type="text"
              {...register("previousTotalTime")}
            />
            {errors.previousTotalTime && <span className="editor-field-error">{errors.previousTotalTime.message}</span>}
          </label>

          <label className="editor-field">
            <span>Mono motor anterior</span>
            <input
              className={`editor-input mono-text${errors.previousMonoMotorTime ? " editor-input-error" : ""}`}
              disabled={disabled}
              type="text"
              {...register("previousMonoMotorTime")}
            />
            {errors.previousMonoMotorTime && <span className="editor-field-error">{errors.previousMonoMotorTime.message}</span>}
          </label>

          <label className="editor-field">
            <span>IFR anterior</span>
            <input
              className={`editor-input mono-text${errors.previousIfrTime ? " editor-input-error" : ""}`}
              disabled={disabled}
              type="text"
              {...register("previousIfrTime")}
            />
            {errors.previousIfrTime && <span className="editor-field-error">{errors.previousIfrTime.message}</span>}
          </label>

          <label className="editor-field">
            <span>Travesia anterior</span>
            <input
              className={`editor-input mono-text${errors.previousCrossCountryTime ? " editor-input-error" : ""}`}
              disabled={disabled}
              type="text"
              {...register("previousCrossCountryTime")}
            />
            {errors.previousCrossCountryTime && <span className="editor-field-error">{errors.previousCrossCountryTime.message}</span>}
          </label>

          <label className="editor-field">
            <span>PIC anterior</span>
            <input
              className={`editor-input mono-text${errors.previousPicTime ? " editor-input-error" : ""}`}
              disabled={disabled}
              type="text"
              {...register("previousPicTime")}
            />
            {errors.previousPicTime && <span className="editor-field-error">{errors.previousPicTime.message}</span>}
          </label>

          <label className="editor-field">
            <span>Aterrizajes dia prev.</span>
            <input
              className={`editor-input mono-text${errors.previousDayLandings ? " editor-input-error" : ""}`}
              disabled={disabled}
              type="text"
              {...register("previousDayLandings")}
            />
            {errors.previousDayLandings && <span className="editor-field-error">{errors.previousDayLandings.message}</span>}
          </label>

          <label className="editor-field">
            <span>Aterrizajes noche prev.</span>
            <input
              className={`editor-input mono-text${errors.previousNightLandings ? " editor-input-error" : ""}`}
              disabled={disabled}
              type="text"
              {...register("previousNightLandings")}
            />
            {errors.previousNightLandings && <span className="editor-field-error">{errors.previousNightLandings.message}</span>}
          </label>
        </div>

        {errors.root && <p className="editor-error">{errors.root.message}</p>}

        <div className="editor-actions">
          <button className="primary-action" type="submit">
            {disabled ? "Metadata bloqueada por conflicto" : "Aplicar metadata"}
          </button>
        </div>
      </form>
    </section>
  );
}
