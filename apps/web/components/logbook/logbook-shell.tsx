"use client";

import type { ReactNode } from "react";

interface LogbookShellProps {
  header: ReactNode;
  aside: ReactNode;
  children: ReactNode;
  sidebarOpen?: boolean;
  onCloseSidebar?: () => void;
}

export function LogbookShell({
  header,
  aside,
  children,
  sidebarOpen = false,
  onCloseSidebar,
}: LogbookShellProps) {
  return (
    <>
      <section className={`logbook-shell${sidebarOpen ? " drawer-open" : ""}`}>
        {header}
        <div className="main-area">
          {children}
        </div>
      </section>
      <div
        className={`drawer-backdrop${sidebarOpen ? " drawer-backdrop-visible" : ""}`}
        onClick={onCloseSidebar}
      />
      <aside className={`editor-drawer${sidebarOpen ? " editor-drawer-open" : ""}`}>
        <div className="drawer-header">
          <span className="drawer-title">Editor</span>
          <button className="drawer-close-btn" onClick={onCloseSidebar} aria-label="Cerrar editor">✕</button>
        </div>
        <div className="sidebar-stack">
          {aside}
        </div>
      </aside>
    </>
  );
}
