"use client";

import { useState } from "react";
import { LogbookHeader } from "./logbook-header";
import { LogbookConflictPanel } from "./logbook-conflict-panel";
import { LogbookEntryEditor } from "./logbook-entry-editor";
import { LogbookPageMetadataEditor } from "./logbook-page-metadata-editor";
import { LogbookSelector } from "./logbook-selector";
import { LogbookSheetManager } from "./logbook-sheet-manager";
import { LogbookShell } from "./logbook-shell";
import { LogbookTable } from "./logbook-table";
import { LogbookTotalsPanel } from "./logbook-totals-panel";
import { useLogbookPageEditor } from "../../lib/use-logbook-page-editor";
import { useAuth } from "../../lib/auth-context";

export function LogbookEditor() {
  const { user } = useAuth();
  const editor = useLogbookPageEditor(user?.pilotId ?? null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  if (editor.status === "loading") {
    return (
      <main className="page-shell">
        <section className="hero-card state-card">
          <span className="hero-kicker">AeroBitacora / local-first</span>
          <h1 className="hero-title">Cargando tu hoja operativa...</h1>
          <p className="hero-copy">
            Estamos abriendo la bitacora local del navegador y preparando la hoja base para
            editarla sin depender de backend.
          </p>
        </section>
      </main>
    );
  }

  if (editor.status === "error") {
    return (
      <main className="page-shell">
        <section className="hero-card state-card">
          <span className="hero-kicker">AeroBitacora / error local</span>
          <h1 className="hero-title">No pudimos abrir la bitacora local.</h1>
          <p className="hero-copy">{editor.errorMessage ?? "Intenta recargar la pagina."}</p>
        </section>
      </main>
    );
  }

  const { viewModel } = editor;

  if (editor.status === "ready" && !viewModel) {
    return (
      <main className="page-shell">
        <section className="hero-card state-card">
          <span className="hero-kicker">AeroBitacora / sin hojas</span>
          <h1 className="hero-title">Tu bitacora esta vacia.</h1>
          <p className="hero-copy">
            Crea tu primera hoja para comenzar a registrar tus vuelos.
          </p>
          <button
            className="primary-action"
            onClick={() => { void editor.createPage(); }}
            type="button"
          >
            Crear primera hoja
          </button>
        </section>
      </main>
    );
  }

  if (!viewModel) return null;

  return (
    <main className="page-shell">
      <LogbookShell
        header={<LogbookHeader viewModel={viewModel} onExportExcel={editor.exportToExcel} />}
        sidebarOpen={drawerOpen}
        onCloseSidebar={() => setDrawerOpen(false)}
        aside={
          <>
            <LogbookConflictPanel
              conflict={editor.activePageConflict}
              isResolving={editor.isResolvingConflict}
              onResolve={(resolution) => {
                void editor.resolveActivePageConflict(resolution);
              }}
              syncOverview={editor.syncOverview}
            />
            <LogbookEntryEditor
              disabled={editor.activePageConflict !== null}
              entry={editor.selectedEntry}
              errorMessage={editor.errorMessage}
              lastSavedAt={editor.lastSavedAt}
              onAddEntry={editor.addEntry}
              onApplyEntryPatch={editor.applyEntryPatch}
              onDeleteEntry={editor.deleteSelectedEntry}
              onResetDemo={() => {
                void editor.resetAllLocalData();
              }}
              pageSource={editor.pageSource}
              saveState={editor.saveState}
              syncOverview={editor.syncOverview}
            />
          </>
        }
      >
        <div className="main-stack">
          <LogbookTable
            disabled={editor.activePageConflict !== null}
            lastSavedAt={editor.lastSavedAt}
            onAddEntry={editor.addEntry}
            onSelectEntry={(id) => {
              editor.selectEntry(id);
              setDrawerOpen(true);
            }}
            onToggleSidebar={() => setDrawerOpen((prev) => !prev)}
            saveState={editor.saveState}
            selectedEntryId={editor.selectedEntry?.id ?? null}
            sidebarOpen={drawerOpen}
            syncOverview={editor.syncOverview}
            viewModel={viewModel}
          />
          <div className="below-table-panels">
            <LogbookPageMetadataEditor
              disabled={editor.activePageConflict !== null}
              onApplyMetadataPatch={editor.applyPageMetadataPatch}
              page={editor.page}
            />
            <LogbookTotalsPanel
              pageSource={editor.pageSource}
              syncOverview={editor.syncOverview}
              viewModel={viewModel}
            />
            <LogbookSheetManager
              activePageConflict={editor.activePageConflict}
              activePageId={editor.activePageId}
              onCreatePage={() => {
                void editor.createPage();
              }}
              onDeleteActivePage={() => {
                void editor.deleteActivePage();
              }}
              onOpenPage={(pageId) => {
                void editor.openPage(pageId);
              }}
              onRetrySync={() => {
                void editor.syncNow();
              }}
              onResetAllLocalData={() => {
                void editor.resetAllLocalData();
              }}
              pages={editor.pages}
              syncOverview={editor.syncOverview}
            />
            {editor.logbooks.length > 0 && (
              <LogbookSelector
                logbooks={editor.logbooks}
                activeLogbookId={editor.activeLogbookId}
                onSelectLogbook={(id) => { void editor.selectLogbook(id); }}
                onCreateLogbook={(title) => { void editor.createNewLogbook(title, user?.pilotId ?? "local"); }}
              />
            )}
          </div>
        </div>
      </LogbookShell>
    </main>
  );
}
