import {
  parseTimeInputToMinutes,
  type EditablePageFields,
  type NumericTotals,
  type LogbookPage
} from "@aerobitacora/shared";

interface LogbookPageMetadataFormValues {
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

const cloneNumericTotals = (totals: NumericTotals): NumericTotals => ({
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

export const createPageMetadataFormValues = (
  page: LogbookPage
): LogbookPageMetadataFormValues => ({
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
  formValues: LogbookPageMetadataFormValues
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

export type { LogbookPageMetadataFormValues };
