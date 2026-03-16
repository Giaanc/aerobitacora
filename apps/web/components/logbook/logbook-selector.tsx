"use client";

import type { Logbook } from "@aerobitacora/shared";

export function LogbookSelector({
  logbooks,
  activeLogbookId,
  onSelectLogbook,
  onCreateLogbook
}: Readonly<{
  logbooks: Logbook[];
  activeLogbookId: string | null;
  onSelectLogbook: (logbookId: string) => void;
  onCreateLogbook: (title: string) => void;
}>) {
  if (logbooks.length === 0) {
    return null;
  }

  return (
    <section className="panel-card logbook-selector-card">
      <div className="editor-header">
        <div>
          <p className="editor-eyebrow">Bitácoras</p>
          <h3 className="editor-title">Seleccionar bitácora</h3>
        </div>
        <button
          className="primary-action"
          onClick={() => {
            const title = window.prompt("Nombre de la nueva bitácora:");
            if (title?.trim()) {
              onCreateLogbook(title.trim());
            }
          }}
          type="button"
        >
          Nueva
        </button>
      </div>

      <div className="sheet-list">
        {logbooks.map((logbook) => {
          const isActive = logbook.id === activeLogbookId;

          return (
            <button
              className={`sheet-item ${isActive ? "sheet-item-active" : ""}`}
              key={logbook.id}
              onClick={() => onSelectLogbook(logbook.id)}
              type="button"
            >
              <span className="sheet-item-title">{logbook.title}</span>
              <span className="sheet-item-meta">
                {new Date(logbook.updatedAt).toLocaleDateString("es-CL")}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
