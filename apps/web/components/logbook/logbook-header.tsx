import { LogbookMetricChip } from "./logbook-metric-chip";
import type { LogbookViewModel } from "../../lib/logbook-view-model";

export function LogbookHeader({
  viewModel
}: Readonly<{
  viewModel: LogbookViewModel;
}>) {
  return (
    <header className="compact-header">
      <div className="compact-header-top">
        <div className="compact-brand">
          <span aria-hidden="true" className="brand-indicator" />
          <span className="brand-name">AeroBitacora</span>
          <span aria-hidden="true" className="brand-divider">/</span>
          <span className="brand-context">hoja operativa</span>
        </div>
        <div className="compact-stats">
          {viewModel.hero.meta.map((item) => (
            <article className="compact-stat" key={item.label}>
              <span className="compact-stat-label">{item.label}</span>
              <strong className="compact-stat-value">{item.value}</strong>
            </article>
          ))}
        </div>
      </div>
      <div className="compact-metrics">
        {viewModel.hero.metrics.map((metric) => (
          <LogbookMetricChip key={metric.label} {...metric} />
        ))}
      </div>
    </header>
  );
}
