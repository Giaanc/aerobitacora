import { parseTimeInputToMinutes } from "@aerobitacora/shared";
import { z } from "zod";

const optionalTimeString = z
  .string()
  .trim()
  .refine((v) => v === "" || parseTimeInputToMinutes(v) !== null, {
    message: "Usa formato 1.3 o 1:18"
  });

const positiveIntegerString = z
  .string()
  .trim()
  .refine((v) => /^\d+$/.test(v) && Number(v) > 0, {
    message: "Debe ser un entero positivo"
  });

const optionalPositiveIntegerString = z
  .string()
  .trim()
  .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) > 0), {
    message: "Deja en blanco o usa un entero positivo"
  });

const nonNegativeIntegerString = z
  .string()
  .trim()
  .refine((v) => /^\d+$/.test(v), {
    message: "Debe ser un entero no negativo"
  });

export const logbookPageMetadataFormSchema = z.object({
  year: z
    .string()
    .trim()
    .refine(
      (v) => /^\d{4}$/.test(v) && Number(v) >= 1900 && Number(v) <= 2100,
      { message: "Debe ser un año entre 1900 y 2100" }
    ),
  sheetNumber: positiveIntegerString,
  bookNumber: optionalPositiveIntegerString,
  previousTotalTime: optionalTimeString,
  previousMonoMotorTime: optionalTimeString,
  previousIfrTime: optionalTimeString,
  previousCrossCountryTime: optionalTimeString,
  previousPicTime: optionalTimeString,
  previousDayLandings: nonNegativeIntegerString,
  previousNightLandings: nonNegativeIntegerString
});

export type LogbookPageMetadataFormValues = z.infer<typeof logbookPageMetadataFormSchema>;
