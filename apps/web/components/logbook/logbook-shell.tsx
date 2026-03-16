import type { ReactNode } from "react";

export function LogbookShell({
  header,
  aside,
  children,
  sidebarOpen = true
}: Readonly<{
  header: ReactNode;
  aside: ReactNode;
  children: ReactNode;
  sidebarOpen?: boolean;
}>) {
  return (
    <section className="logbook-shell">
      {header}
      <div className={`layout-grid${sidebarOpen ? "" : " sidebar-hidden"}`}>
        <div className="main-column">{children}</div>
        {sidebarOpen && <aside className="sidebar-column">{aside}</aside>}
      </div>
    </section>
  );
}
