import {
  createEmptyCategoryMinutes,
  createEmptyConditionMinutes,
  createEmptyRoleMinutes,
  flightCategoryKeys,
  flightRoleKeys,
  formatMinutesAsTenths,
  parseTimeInputToMinutes,
  type FlightCategoryKey,
  type FlightEntry,
  type FlightEntryPatch,
  type FlightRoleKey,
  type ISODateString
} from "@aerobitacora/shared";

export interface LogbookEntryFormValues {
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

const resolveActiveCategoryKeys = (entry: FlightEntry): FlightCategoryKey[] => {
  const activeKeys = flightCategoryKeys.filter((key) => entry.categoryMinutes[key] > 0);
  return activeKeys.length > 0 ? activeKeys : ["monoMotor"];
};

const resolveActiveRoleKeys = (entry: FlightEntry): FlightRoleKey[] => {
  const activeKeys = flightRoleKeys.filter((key) => entry.roleMinutes[key] > 0);
  return activeKeys.length > 0 ? activeKeys : ["pic"];
};

export const createEntryFormValues = (entry: FlightEntry): LogbookEntryFormValues => ({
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
  simulatorTime:
    entry.simulatorMinutes > 0 ? formatMinutesAsTenths(entry.simulatorMinutes) : "",
  soloTime: entry.soloMinutes > 0 ? formatMinutesAsTenths(entry.soloMinutes) : "",
  remarks: entry.remarks
});

export const buildEntryPatchFromForm = (
  entry: FlightEntry,
  formValues: LogbookEntryFormValues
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
