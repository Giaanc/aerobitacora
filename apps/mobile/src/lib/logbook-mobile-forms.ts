import {
  cloneNumericTotals,
  createEmptyCategoryMinutes,
  createEmptyConditionMinutes,
  createEmptyRoleMinutes,
  formatMinutesAsTenths,
  parseTimeInputToMinutes,
  type EditablePageFields,
  type FlightCategoryKey,
  type FlightEntry,
  type FlightEntryPatch,
  type FlightRoleKey,
  type ISODateString,
  type LogbookPage
} from "@aerobitacora/shared";
import { flightCategoryKeys, flightRoleKeys } from "@aerobitacora/shared";

export interface MobileLogbookEntryFormValues {
  date: string;
  aircraftModel: string;
  aircraftRegistration: string;
  from: string;
  to: string;
  totalTime: string;
  nightTime: string;
  crossCountryTime: string;
  ifrTime: string;
  dayLandings: string;
  nightLandings: string;
  approachesCount: string;
  approachesType: string;
  simulatorTime: string;
  soloTime: string;
  remarks: string;
}

export interface MobileLogbookPageMetadataFormValues {
  year: string;
  sheetNumber: string;
  bookNumber: string;
  previousTotalTime: string;
  previousMonoMotorTime: string;
  previousIfrTime: string;
  previousCrossCountryTime: string;
  previousPicTime: string;
  previousDayLandings: string;
  previousNightLandings: string;
}

const parseCountInput = (input: string): number | null => {
  const normalizedInput = input.trim();

  if (!normalizedInput) {
    return 0;
  }

  if (!/^\d+$/.test(normalizedInput)) {
    return null;
  }

  return Number(normalizedInput);
};

const parsePositiveIntegerInput = (input: string, allowBlank: boolean = false) => {
  const normalizedInput = input.trim();

  if (!normalizedInput) {
    return allowBlank ? null : 0;
  }

  if (!/^\d+$/.test(normalizedInput)) {
    return Number.NaN;
  }

  return Number(normalizedInput);
};

const resolveActiveCategoryKeys = (entry: FlightEntry): FlightCategoryKey[] => {
  const activeKeys = flightCategoryKeys.filter((key) => entry.categoryMinutes[key] > 0);
  return activeKeys.length > 0 ? activeKeys : ["monoMotor"];
};

const resolveActiveRoleKeys = (entry: FlightEntry): FlightRoleKey[] => {
  const activeKeys = flightRoleKeys.filter((key) => entry.roleMinutes[key] > 0);
  return activeKeys.length > 0 ? activeKeys : ["pic"];
};

export const createEntryFormValues = (entry: FlightEntry): MobileLogbookEntryFormValues => ({
  date: entry.date,
  aircraftModel: entry.aircraftModel,
  aircraftRegistration: entry.aircraftRegistration,
  from: entry.from,
  to: entry.to,
  totalTime: formatMinutesAsTenths(entry.totalMinutes),
  nightTime: entry.conditions.noche > 0 ? formatMinutesAsTenths(entry.conditions.noche) : "",
  crossCountryTime:
    entry.crossCountryMinutes > 0 ? formatMinutesAsTenths(entry.crossCountryMinutes) : "",
  ifrTime: entry.conditions.ifr > 0 ? formatMinutesAsTenths(entry.conditions.ifr) : "",
  dayLandings: entry.landings.dia > 0 ? String(entry.landings.dia) : "",
  nightLandings: entry.landings.noche > 0 ? String(entry.landings.noche) : "",
  approachesCount: entry.approaches.count > 0 ? String(entry.approaches.count) : "",
  approachesType: entry.approaches.type ?? "",
  simulatorTime: entry.simulatorMinutes > 0 ? formatMinutesAsTenths(entry.simulatorMinutes) : "",
  soloTime: entry.soloMinutes > 0 ? formatMinutesAsTenths(entry.soloMinutes) : "",
  remarks: entry.remarks
});

export const buildEntryPatchFromForm = (
  entry: FlightEntry,
  formValues: MobileLogbookEntryFormValues
): { patch: FlightEntryPatch } | { error: string } => {
  const date = formValues.date.trim();
  const aircraftModel = formValues.aircraftModel.trim();
  const aircraftRegistration = formValues.aircraftRegistration.trim().toUpperCase();
  const from = formValues.from.trim().toUpperCase();
  const to = formValues.to.trim().toUpperCase();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { error: "La fecha debe tener formato YYYY-MM-DD." };
  }

  if (!aircraftModel || !aircraftRegistration || !from || !to) {
    return { error: "Completa modelo, matricula, origen y destino antes de guardar." };
  }

  const totalMinutes = parseTimeInputToMinutes(formValues.totalTime);
  const nightMinutes = parseTimeInputToMinutes(formValues.nightTime);
  const crossCountryMinutes = parseTimeInputToMinutes(formValues.crossCountryTime);
  const ifrMinutes = parseTimeInputToMinutes(formValues.ifrTime);
  const simulatorMinutes = parseTimeInputToMinutes(formValues.simulatorTime);
  const soloMinutes = parseTimeInputToMinutes(formValues.soloTime);
  const dayLandings = parseCountInput(formValues.dayLandings);
  const nightLandings = parseCountInput(formValues.nightLandings);
  const approachesCount = parseCountInput(formValues.approachesCount);

  if (totalMinutes === null) {
    return { error: "Tiempo total invalido. Usa 1.3 o 1:18." };
  }

  if (nightMinutes === null) {
    return { error: "El tiempo nocturno debe usar formato 1.3 o 1:18." };
  }

  if (crossCountryMinutes === null) {
    return { error: "La travesia debe usar formato 1.3 o 1:18." };
  }

  if (ifrMinutes === null) {
    return { error: "El tiempo IFR debe usar formato 1.3 o 1:18." };
  }

  if (simulatorMinutes === null) {
    return { error: "El tiempo de simulador debe usar formato 1.3 o 1:18." };
  }

  if (soloMinutes === null) {
    return { error: "El tiempo solo debe usar formato 1.3 o 1:18." };
  }

  if (dayLandings === null) {
    return { error: "Los aterrizajes de dia deben ser un numero entero." };
  }

  if (nightLandings === null) {
    return { error: "Los aterrizajes de noche deben ser un numero entero." };
  }

  if (approachesCount === null) {
    return { error: "Las aproximaciones deben ser un numero entero." };
  }

  if (nightMinutes > totalMinutes) {
    return { error: "El tiempo nocturno no puede exceder el tiempo total." };
  }

  if (crossCountryMinutes > totalMinutes) {
    return { error: "La travesia no puede exceder el tiempo total." };
  }

  if (ifrMinutes > totalMinutes) {
    return { error: "El tiempo IFR no puede exceder el tiempo total." };
  }

  if (soloMinutes > totalMinutes) {
    return { error: "El tiempo solo no puede exceder el tiempo total." };
  }

  const categoryMinutes = createEmptyCategoryMinutes();

  for (const key of resolveActiveCategoryKeys(entry)) {
    categoryMinutes[key] = totalMinutes;
  }

  const roleMinutes = createEmptyRoleMinutes();

  for (const key of resolveActiveRoleKeys(entry)) {
    roleMinutes[key] = totalMinutes;
  }

  const conditions = createEmptyConditionMinutes();
  conditions.noche = nightMinutes;
  conditions.ifr = ifrMinutes;
  conditions.dia = Math.max(totalMinutes - nightMinutes, 0);

  return {
    patch: {
      date: date as ISODateString,
      aircraftModel,
      aircraftRegistration,
      from,
      to,
      totalMinutes,
      categoryMinutes,
      landings: {
        dia: dayLandings,
        noche: nightLandings
      },
      conditions,
      approaches: {
        count: approachesCount,
        type: formValues.approachesType.trim() || null
      },
      simulatorMinutes,
      crossCountryMinutes,
      soloMinutes,
      roleMinutes,
      remarks: formValues.remarks.trim()
    }
  };
};

export const createPageMetadataFormValues = (
  page: LogbookPage
): MobileLogbookPageMetadataFormValues => ({
  year: String(page.year),
  sheetNumber: String(page.sheetNumber),
  bookNumber: page.bookNumber ? String(page.bookNumber) : "",
  previousTotalTime: (page.previousTotals.totalMinutes / 60).toFixed(1),
  previousMonoMotorTime: (page.previousTotals.categoryMinutes.monoMotor / 60).toFixed(1),
  previousIfrTime: (page.previousTotals.conditions.ifr / 60).toFixed(1),
  previousCrossCountryTime: (page.previousTotals.crossCountryMinutes / 60).toFixed(1),
  previousPicTime: (page.previousTotals.roleMinutes.pic / 60).toFixed(1),
  previousDayLandings: String(page.previousTotals.landings.dia),
  previousNightLandings: String(page.previousTotals.landings.noche)
});

export const buildPageMetadataPatchFromForm = (
  page: LogbookPage,
  formValues: MobileLogbookPageMetadataFormValues
): { patch: Partial<EditablePageFields> } | { error: string } => {
  const year = parsePositiveIntegerInput(formValues.year);
  const sheetNumber = parsePositiveIntegerInput(formValues.sheetNumber);
  const bookNumber = parsePositiveIntegerInput(formValues.bookNumber, true);
  const previousTotalMinutes = parseTimeInputToMinutes(formValues.previousTotalTime);
  const previousMonoMotorMinutes = parseTimeInputToMinutes(formValues.previousMonoMotorTime);
  const previousIfrMinutes = parseTimeInputToMinutes(formValues.previousIfrTime);
  const previousCrossCountryMinutes = parseTimeInputToMinutes(formValues.previousCrossCountryTime);
  const previousPicMinutes = parseTimeInputToMinutes(formValues.previousPicTime);
  const previousDayLandings = parsePositiveIntegerInput(formValues.previousDayLandings);
  const previousNightLandings = parsePositiveIntegerInput(formValues.previousNightLandings);

  if (year === null || !Number.isInteger(year) || year < 1900 || year > 2100) {
    return { error: "El ano debe estar entre 1900 y 2100." };
  }

  if (sheetNumber === null || !Number.isInteger(sheetNumber) || sheetNumber <= 0) {
    return { error: "El numero de hoja debe ser un entero positivo." };
  }

  if ((bookNumber !== null && Number.isNaN(bookNumber)) || (bookNumber !== null && bookNumber <= 0)) {
    return { error: "El numero de libro debe estar vacio o ser un entero positivo." };
  }

  if (
    previousTotalMinutes === null ||
    previousMonoMotorMinutes === null ||
    previousIfrMinutes === null ||
    previousCrossCountryMinutes === null ||
    previousPicMinutes === null
  ) {
    return { error: "Los totales anteriores deben usar formato 1.3 o 1:18." };
  }

  if (
    previousDayLandings === null ||
    previousNightLandings === null ||
    !Number.isInteger(previousDayLandings) ||
    previousDayLandings < 0 ||
    !Number.isInteger(previousNightLandings) ||
    previousNightLandings < 0
  ) {
    return { error: "Los aterrizajes anteriores deben ser enteros no negativos." };
  }

  const previousTotals = cloneNumericTotals(page.previousTotals);
  previousTotals.totalMinutes = previousTotalMinutes;
  previousTotals.categoryMinutes.monoMotor = previousMonoMotorMinutes;
  previousTotals.conditions.ifr = previousIfrMinutes;
  previousTotals.crossCountryMinutes = previousCrossCountryMinutes;
  previousTotals.roleMinutes.pic = previousPicMinutes;
  previousTotals.landings.dia = previousDayLandings;
  previousTotals.landings.noche = previousNightLandings;

  return {
    patch: {
      year,
      sheetNumber,
      bookNumber: bookNumber ?? null,
      previousTotals
    }
  };
};
