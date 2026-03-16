export function LogbookMetricChip({
  label,
  value,
  note
}: Readonly<{
  label: string;
  value: string;
  note: string;
}>) {
  return (
    <article className="metric-chip">
      <span className="metric-label">{label}</span>
      <strong className="metric-value">{value}</strong>
      <span className="metric-note">{note}</span>
    </article>
  );
}
