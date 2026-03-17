"use client";

import type { LogbookViewModel } from "../../lib/logbook-view-model";

type LogbookRowViewModel = LogbookViewModel["rows"][number];

export function LogbookRow({
  row,
  isSelected,
  onSelect
}: Readonly<{
  row: LogbookRowViewModel;
  isSelected: boolean;
  onSelect: (entryId: string) => void;
}>) {
  return (
    <tr
      aria-selected={isSelected}
      className={isSelected ? "row-selected" : "row-clickable"}
      onClick={() => onSelect(row.id)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(row.id);
        }
      }}
      tabIndex={0}
    >
      <td className="cell-mono">{row.lineNumber}</td>
      <td className="cell-mono">{row.date}</td>
      <td className="aircraft-cell">
        <strong>{row.aircraftTitle}</strong>
        <span className="mono-text">{row.aircraftSubtitle}</span>
      </td>
      <td className="route-cell">
        <strong className="mono-text">{row.from}</strong>
        <span>{row.to}</span>
      </td>
      <td className="cell-mono">{row.total}</td>

      {row.categoryCells.map((cell) => (
        <td className="cell-mono col-category-detail" key={cell.key}>
          {cell.value}
        </td>
      ))}

      <td className="cell-mono">{row.landingsDia}</td>
      <td className="cell-mono">{row.landingsNoche}</td>

      {row.conditionCells.map((cell) => (
        <td className="cell-mono col-condition-detail" key={cell.key}>
          {cell.value}
        </td>
      ))}

      <td className="cell-mono">{row.approachesCount}</td>
      <td>{row.approachesType}</td>
      <td className="cell-mono">{row.simulator}</td>
      <td className="cell-mono">{row.crossCountry}</td>
      <td className="cell-mono">{row.solo}</td>

      {row.roleCells.map((cell) => (
        <td className="cell-mono col-role-detail" key={cell.key}>
          {cell.value}
        </td>
      ))}

      <td className="remarks-cell">{row.remarks}</td>
    </tr>
  );
}
