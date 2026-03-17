import {
  flightCategoryKeys,
  flightCategoryLabels,
  flightConditionKeys,
  flightConditionLabels,
  flightRoleKeys,
  flightRoleLabels,
  formatMinutesAsTenths,
  formatMinutes,
  type NumericTotals,
  type LogbookPage,
  type PageRollups
} from "@aerobitacora/shared";
import { formatDateLabel } from "../components/logbook/formatters";

const nonZeroText = (value: number, formatter: (input: number) => string) => {
  return value > 0 ? formatter(value) : "-";
};

const buildTotalsRow = (label: string, rollup: NumericTotals) => ({
  label,
  total: formatMinutesAsTenths(rollup.totalMinutes),
  categoryCells: flightCategoryKeys.map((key) => ({
    key,
    value: nonZeroText(rollup.categoryMinutes[key], formatMinutesAsTenths)
  })),
  landingsDia: rollup.landings.dia > 0 ? String(rollup.landings.dia) : "-",
  landingsNoche: rollup.landings.noche > 0 ? String(rollup.landings.noche) : "-",
  conditionCells: flightConditionKeys.map((key) => ({
    key,
    value: nonZeroText(rollup.conditions[key], formatMinutesAsTenths)
  })),
  approachesCount: rollup.approachesCount > 0 ? String(rollup.approachesCount) : "-",
  simulator: nonZeroText(rollup.simulatorMinutes, formatMinutesAsTenths),
  crossCountry: nonZeroText(rollup.crossCountryMinutes, formatMinutesAsTenths),
  solo: nonZeroText(rollup.soloMinutes, formatMinutesAsTenths),
  roleCells: flightRoleKeys.map((key) => ({
    key,
    value: nonZeroText(rollup.roleMinutes[key], formatMinutesAsTenths)
  }))
});

export const createLogbookViewModel = (page: LogbookPage, rollups: PageRollups) => {
  const pageHours = formatMinutes(rollups.page.totalMinutes);
  const cumulativeHours = formatMinutes(rollups.cumulative.totalMinutes);

  return {
    page,
    rollups,
    hero: {
      title: "Bitacora de vuelo con base operativa real",
      copy:
        "Replica operativa de la hoja fisica, pensada para editar rapido, validar arrastres y seguir el acumulado real.",
      meta: [
        { label: "Ano operativo", value: String(page.year) },
        { label: "Hoja", value: String(page.sheetNumber).padStart(2, "0") },
        { label: "Acumulado", value: cumulativeHours }
      ],
      metrics: [
        {
          label: "Tiempo pagina",
          value: pageHours,
          note: `${formatMinutesAsTenths(rollups.page.totalMinutes)} h`
        },
        {
          label: "IFR pagina",
          value: nonZeroText(rollups.page.conditions.ifr, formatMinutes),
          note: `${formatMinutesAsTenths(rollups.page.conditions.ifr)} h`
        },
        {
          label: "Aterrizajes",
          value: String(rollups.page.landings.dia + rollups.page.landings.noche),
          note: `${rollups.page.landings.dia} dia / ${rollups.page.landings.noche} noche`
        },
        {
          label: "Travesia",
          value: nonZeroText(rollups.page.crossCountryMinutes, formatMinutes),
          note: `${formatMinutesAsTenths(rollups.page.crossCountryMinutes)} h`
        }
      ]
    },
    rows: page.entries.map((entry) => ({
      id: entry.id,
      lineNumber: entry.lineNumber,
      date: formatDateLabel(entry.date),
      aircraftTitle: entry.aircraftModel,
      aircraftSubtitle: entry.aircraftRegistration,
      from: entry.from,
      to: entry.to,
      total: formatMinutesAsTenths(entry.totalMinutes),
      categoryCells: flightCategoryKeys.map((key) => ({
        key,
        label: flightCategoryLabels[key],
        value: nonZeroText(entry.categoryMinutes[key], formatMinutesAsTenths)
      })),
      landingsDia: entry.landings.dia > 0 ? String(entry.landings.dia) : "-",
      landingsNoche: entry.landings.noche > 0 ? String(entry.landings.noche) : "-",
      conditionCells: flightConditionKeys.map((key) => ({
        key,
        label: flightConditionLabels[key],
        value: nonZeroText(entry.conditions[key], formatMinutesAsTenths)
      })),
      approachesCount: entry.approaches.count > 0 ? String(entry.approaches.count) : "-",
      approachesType: entry.approaches.type ?? "-",
      simulator: nonZeroText(entry.simulatorMinutes, formatMinutesAsTenths),
      crossCountry: nonZeroText(entry.crossCountryMinutes, formatMinutesAsTenths),
      solo: nonZeroText(entry.soloMinutes, formatMinutesAsTenths),
      roleCells: flightRoleKeys.map((key) => ({
        key,
        label: flightRoleLabels[key],
        value: nonZeroText(entry.roleMinutes[key], formatMinutesAsTenths)
      })),
      remarks: entry.remarks || "-"
    })),
    totalsCards: [
      {
        title: "Total pagina",
        rows: [
          ["Tiempo total", formatMinutesAsTenths(rollups.page.totalMinutes)],
          ["Mono motor", formatMinutesAsTenths(rollups.page.categoryMinutes.monoMotor)],
          ["IFR", formatMinutesAsTenths(rollups.page.conditions.ifr)],
          ["Travesia", formatMinutesAsTenths(rollups.page.crossCountryMinutes)],
          ["PIC", formatMinutesAsTenths(rollups.page.roleMinutes.pic)]
        ]
      },
      {
        title: "Total anterior",
        rows: [
          ["Tiempo total", formatMinutesAsTenths(rollups.previous.totalMinutes)],
          ["Mono motor", formatMinutesAsTenths(rollups.previous.categoryMinutes.monoMotor)],
          ["IFR", formatMinutesAsTenths(rollups.previous.conditions.ifr)],
          ["Travesia", formatMinutesAsTenths(rollups.previous.crossCountryMinutes)],
          ["PIC", formatMinutesAsTenths(rollups.previous.roleMinutes.pic)]
        ]
      },
      {
        title: "Total a la fecha",
        rows: [
          ["Tiempo total", formatMinutesAsTenths(rollups.cumulative.totalMinutes)],
          ["Mono motor", formatMinutesAsTenths(rollups.cumulative.categoryMinutes.monoMotor)],
          ["IFR", formatMinutesAsTenths(rollups.cumulative.conditions.ifr)],
          ["Travesia", formatMinutesAsTenths(rollups.cumulative.crossCountryMinutes)],
          ["PIC", formatMinutesAsTenths(rollups.cumulative.roleMinutes.pic)]
        ]
      }
    ],
    tableFooter: [
      buildTotalsRow("Total hoja", rollups.page),
      buildTotalsRow("Total anterior", rollups.previous),
      buildTotalsRow("Total a la fecha", rollups.cumulative)
    ]
  };
};

export type LogbookViewModel = ReturnType<typeof createLogbookViewModel>;
