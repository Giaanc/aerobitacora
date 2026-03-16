import { LogbookMetricChip } from "./logbook-metric-chip";
import type { LogbookViewModel } from "../../lib/logbook-view-model";

export function LogbookHeader({
  viewModel
}: Readonly<{
  viewModel: LogbookViewModel;
}>) {
  return (
    <header className="hero-card">
      <div className="hero-grid">
        <div className="hero-copy-stack">
          <div>
            <span className="hero-kicker">AeroBitacora / hoja operativa</span>
            <h1 className="hero-title">{viewModel.hero.title}</h1>
            <p className="hero-copy">{viewModel.hero.copy}</p>
          </div>

          <div className="hero-data-stack">
            <div className="hero-meta-grid">
              {viewModel.hero.meta.map((item) => (
                <article className="hero-meta-card" key={item.label}>
                  <span className="meta-label">{item.label}</span>
                  <strong className="meta-value">{item.value}</strong>
                </article>
              ))}
            </div>

            <div className="metrics-grid">
              {viewModel.hero.metrics.map((metric) => (
                <LogbookMetricChip key={metric.label} {...metric} />
              ))}
            </div>
          </div>
        </div>

        <div className="hero-reference">
          <img
            src="/reference/logbook-page.png"
            alt="Referencia fisica de la bitacora de vuelo"
          />
        </div>
      </div>
    </header>
  );
}
