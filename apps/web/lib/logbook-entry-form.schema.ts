import { parseTimeInputToMinutes } from "@aerobitacora/shared";
import { z } from "zod";

const optionalTimeString = z
  .string()
  .trim()
  .refine((v) => v === "" || parseTimeInputToMinutes(v) !== null, {
    message: "Usa formato 1.3 o 1:18"
  });

const requiredTimeString = z
  .string()
  .trim()
  .min(1, "Requerido")
  .refine((v) => parseTimeInputToMinutes(v) !== null, {
    message: "Usa formato 1.3 o 1:18"
  });

const countString = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d+$/.test(v), {
    message: "Debe ser un número entero"
  });

export const logbookEntryFormSchema = z
  .object({
    date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato YYYY-MM-DD"),
    aircraftModel: z.string().trim().min(1, "Requerido"),
    aircraftRegistration: z.string().trim().min(1, "Requerido"),
    from: z.string().trim().min(1, "Requerido"),
    to: z.string().trim().min(1, "Requerido"),
    totalTime: requiredTimeString,
    nightTime: optionalTimeString,
    crossCountryTime: optionalTimeString,
    ifrTime: optionalTimeString,
    dayLandings: countString,
    nightLandings: countString,
    approachesCount: countString,
    approachesType: z.string().trim(),
    simulatorTime: optionalTimeString,
    soloTime: optionalTimeString,
    remarks: z.string()
  })
  .superRefine((data, ctx) => {
    const total = parseTimeInputToMinutes(data.totalTime) ?? 0;
    const subfields = [
      { field: "nightTime", label: "Noche" },
      { field: "crossCountryTime", label: "Travesía" },
      { field: "ifrTime", label: "IFR" },
      { field: "soloTime", label: "Solo" }
    ] as const;

    for (const { field } of subfields) {
      const minutes = parseTimeInputToMinutes(data[field]) ?? 0;
      if (minutes > total) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [field],
          message: "No puede exceder el tiempo total"
        });
      }
    }
  });

export type LogbookEntryFormValues = z.infer<typeof logbookEntryFormSchema>;
