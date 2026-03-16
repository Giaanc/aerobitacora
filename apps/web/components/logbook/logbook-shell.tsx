import type { ReactNode } from "react";

export function LogbookShell({
  header,
  aside,
  children
}: Readonly<{
  header: ReactNode;
  aside: ReactNode;
  children: ReactNode;
}>) {
  return (
    <section className="logbook-shell">
      {header}
      <div className="layout-grid">
        <div className="main-column">{children}</div>
        <aside className="sidebar-column">{aside}</aside>
      </div>
    </section>
  );
}
