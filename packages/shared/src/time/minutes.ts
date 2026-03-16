import type { Minutes } from "../domain/common";

export const hoursTenthsToMinutes = (decimalHours: number): Minutes => {
  return Math.round(decimalHours * 60);
};

export const splitTenthsToMinutes = (hours: number, tenths: number): Minutes => {
  return hoursTenthsToMinutes(hours + tenths / 10);
};

export const formatMinutes = (minutes: Minutes): string => {
  const normalized = Math.max(0, Math.round(minutes));
  const hours = Math.floor(normalized / 60);
  const remainingMinutes = normalized % 60;
  return `${hours}:${String(remainingMinutes).padStart(2, "0")}`;
};

export const formatMinutesAsTenths = (minutes: Minutes): string => {
  return (minutes / 60).toFixed(1);
};

export const parseTimeInputToMinutes = (input: string): Minutes | null => {
  const normalizedInput = input.trim().replace(",", ".");

  if (!normalizedInput) {
    return 0;
  }

  const hourMinuteMatch = normalizedInput.match(/^(\d+):(\d{1,2})$/);

  if (hourMinuteMatch) {
    const hours = Number(hourMinuteMatch[1]);
    const minutes = Number(hourMinuteMatch[2]);

    if (minutes >= 60) {
      return null;
    }

    return hours * 60 + minutes;
  }

  const tenthsMatch = normalizedInput.match(/^(\d+)(?:\.(\d))?$/);

  if (tenthsMatch) {
    const hours = Number(tenthsMatch[1]);
    const tenths = Number(tenthsMatch[2] ?? "0");
    return splitTenthsToMinutes(hours, tenths);
  }

  return null;
};

export const sumMinutes = (values: readonly Minutes[]): Minutes => {
  return values.reduce((carry, value) => carry + value, 0);
};
