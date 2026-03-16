"use client";

import type { LogbookPage } from "@aerobitacora/shared";
import { useEffect, useState } from "react";
import {
  buildPageMetadataPatchFromForm,
  createPageMetadataFormValues,
  type LogbookPageMetadataFormValues
} from "../../lib/logbook-page-form";

export function LogbookPageMetadataEditor({
  disabled = false,
  onApplyMetadataPatch,
  page
}: Readonly<{
  disabled?: boolean;
  onApplyMetadataPatch: (patch: Partial<LogbookPage>) => string | null;
  page: LogbookPage | null;
}>) {
  const [formValues, setFormValues] = useState<LogbookPageMetadataFormValues | null>(null);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);

  useEffect(() => {
    setFormValues(page ? createPageMetadataFormValues(page) : null);
    setValidationMessage(null);
  }, [page]);

  const handleFieldChange = (field: keyof LogbookPageMetadataFormValues, value: string) => {
    setValidationMessage(null);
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

  const handleApply = () => {
    if (!page || !formValues) {
      return;
    }

    const result = buildPageMetadataPatchFromForm(page, formValues);

    if ("error" in result) {
      setValidationMessage(result.error);
      return;
    }

    const applyError = onApplyMetadataPatch(result.patch);
    setValidationMessage(applyError);
  };

  if (!page || !formValues) {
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

      <div className="editor-grid metadata-editor-grid">
        <label className="editor-field">
          <span>Ano</span>
          <input
            className="editor-input mono-text"
            disabled={disabled}
            onChange={(event) => handleFieldChange("year", event.target.value)}
            type="text"
            value={formValues.year}
          />
        </label>

        <label className="editor-field">
          <span>Hoja</span>
          <input
            className="editor-input mono-text"
            disabled={disabled}
            onChange={(event) => handleFieldChange("sheetNumber", event.target.value)}
            type="text"
            value={formValues.sheetNumber}
          />
        </label>

        <label className="editor-field">
          <span>Libro</span>
          <input
            className="editor-input mono-text"
            disabled={disabled}
            onChange={(event) => handleFieldChange("bookNumber", event.target.value)}
            type="text"
            value={formValues.bookNumber}
          />
        </label>

        <label className="editor-field">
          <span>Total anterior</span>
          <input
            className="editor-input mono-text"
            disabled={disabled}
            onChange={(event) => handleFieldChange("previousTotalTime", event.target.value)}
            type="text"
            value={formValues.previousTotalTime}
          />
        </label>

        <label className="editor-field">
          <span>Mono motor anterior</span>
          <input
            className="editor-input mono-text"
            disabled={disabled}
            onChange={(event) => handleFieldChange("previousMonoMotorTime", event.target.value)}
            type="text"
            value={formValues.previousMonoMotorTime}
          />
        </label>

        <label className="editor-field">
          <span>IFR anterior</span>
          <input
            className="editor-input mono-text"
            disabled={disabled}
            onChange={(event) => handleFieldChange("previousIfrTime", event.target.value)}
            type="text"
            value={formValues.previousIfrTime}
          />
        </label>

        <label className="editor-field">
          <span>Travesia anterior</span>
          <input
            className="editor-input mono-text"
            disabled={disabled}
            onChange={(event) => handleFieldChange("previousCrossCountryTime", event.target.value)}
            type="text"
            value={formValues.previousCrossCountryTime}
          />
        </label>

        <label className="editor-field">
          <span>PIC anterior</span>
          <input
            className="editor-input mono-text"
            disabled={disabled}
            onChange={(event) => handleFieldChange("previousPicTime", event.target.value)}
            type="text"
            value={formValues.previousPicTime}
          />
        </label>

        <label className="editor-field">
          <span>Aterrizajes dia prev.</span>
          <input
            className="editor-input mono-text"
            disabled={disabled}
            onChange={(event) => handleFieldChange("previousDayLandings", event.target.value)}
            type="text"
            value={formValues.previousDayLandings}
          />
        </label>

        <label className="editor-field">
          <span>Aterrizajes noche prev.</span>
          <input
            className="editor-input mono-text"
            disabled={disabled}
            onChange={(event) => handleFieldChange("previousNightLandings", event.target.value)}
            type="text"
            value={formValues.previousNightLandings}
          />
        </label>
      </div>

      {validationMessage ? <p className="editor-error">{validationMessage}</p> : null}

      <div className="editor-actions">
        <button className="primary-action" onClick={handleApply} type="button">
          {disabled ? "Metadata bloqueada por conflicto" : "Aplicar metadata"}
        </button>
      </div>
    </section>
  );
}
