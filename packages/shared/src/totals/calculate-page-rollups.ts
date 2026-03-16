import {
  createEmptyTotals,
  type FlightEntry,
  type LogbookPage,
  type NumericTotals,
  type PageRollups
} from "../domain/logbook";
import { flightCategoryKeys, flightConditionKeys, flightRoleKeys } from "../domain/common";

const cloneTotals = (totals: NumericTotals): NumericTotals => ({
  totalMinutes: totals.totalMinutes,
  categoryMinutes: { ...totals.categoryMinutes },
  landings: { ...totals.landings },
  conditions: { ...totals.conditions },
  approachesCount: totals.approachesCount,
  simulatorMinutes: totals.simulatorMinutes,
  crossCountryMinutes: totals.crossCountryMinutes,
  soloMinutes: totals.soloMinutes,
  roleMinutes: { ...totals.roleMinutes }
});

const accumulateEntry = (totals: NumericTotals, entry: FlightEntry) => {
  totals.totalMinutes += entry.totalMinutes;

  for (const key of flightCategoryKeys) {
    totals.categoryMinutes[key] += entry.categoryMinutes[key];
  }

  totals.landings.dia += entry.landings.dia;
  totals.landings.noche += entry.landings.noche;

  for (const key of flightConditionKeys) {
    totals.conditions[key] += entry.conditions[key];
  }

  totals.approachesCount += entry.approaches.count;
  totals.simulatorMinutes += entry.simulatorMinutes;
  totals.crossCountryMinutes += entry.crossCountryMinutes;
  totals.soloMinutes += entry.soloMinutes;

  for (const key of flightRoleKeys) {
    totals.roleMinutes[key] += entry.roleMinutes[key];
  }
};

const addTotals = (left: NumericTotals, right: NumericTotals): NumericTotals => {
  const result = cloneTotals(left);
  result.totalMinutes += right.totalMinutes;

  for (const key of flightCategoryKeys) {
    result.categoryMinutes[key] += right.categoryMinutes[key];
  }

  result.landings.dia += right.landings.dia;
  result.landings.noche += right.landings.noche;

  for (const key of flightConditionKeys) {
    result.conditions[key] += right.conditions[key];
  }

  result.approachesCount += right.approachesCount;
  result.simulatorMinutes += right.simulatorMinutes;
  result.crossCountryMinutes += right.crossCountryMinutes;
  result.soloMinutes += right.soloMinutes;

  for (const key of flightRoleKeys) {
    result.roleMinutes[key] += right.roleMinutes[key];
  }

  return result;
};

export const calculatePageTotals = (entries: readonly FlightEntry[]): NumericTotals => {
  const totals = createEmptyTotals();

  for (const entry of entries) {
    accumulateEntry(totals, entry);
  }

  return totals;
};

export const calculatePageRollups = (
  page: Pick<LogbookPage, "entries" | "previousTotals">
): PageRollups => {
  const pageTotals = calculatePageTotals(page.entries);
  const previousTotals = cloneTotals(page.previousTotals);

  return {
    page: pageTotals,
    previous: previousTotals,
    cumulative: addTotals(previousTotals, pageTotals)
  };
};
