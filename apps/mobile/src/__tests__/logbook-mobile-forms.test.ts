/** @jest-environment node */
import {
  createEntryFormValues,
  buildEntryPatchFromForm,
  createPageMetadataFormValues,
  buildPageMetadataPatchFromForm
} from "../lib/logbook-mobile-forms";
import {
  createSampleLogbookPageInstance,
  sampleLogbookPage,
  createUtcTimestamp,
  type FlightEntry
} from "@aerobitacora/shared";

const NOW = createUtcTimestamp();
const samplePage = createSampleLogbookPageInstance(sampleLogbookPage, NOW);
const sampleEntry = samplePage.entries[0] as FlightEntry;

describe("createEntryFormValues", () => {
  it("converts entry numeric totals to tenths string format", () => {
    const form = createEntryFormValues(sampleEntry);
    expect(form.date).toBe(sampleEntry.date);
    expect(form.aircraftModel).toBe(sampleEntry.aircraftModel);
    expect(typeof form.totalTime).toBe("string");
    expect(form.totalTime).toMatch(/^\d+\.\d$/);
  });

  it("returns empty string for zero-value optional fields", () => {
    const form = createEntryFormValues({
      ...sampleEntry,
      conditions: { ...sampleEntry.conditions, noche: 0 },
      crossCountryMinutes: 0
    });
    expect(form.nightTime).toBe("");
    expect(form.crossCountryTime).toBe("");
  });
});

describe("buildEntryPatchFromForm", () => {
  const validForm = {
    date: "2024-06-15",
    aircraftModel: "C172",
    aircraftRegistration: "cc-abc",
    from: "scan",
    to: "scer",
    totalTime: "1.3",
    nightTime: "",
    crossCountryTime: "1.3",
    ifrTime: "",
    dayLandings: "2",
    nightLandings: "",
    approachesCount: "",
    approachesType: "",
    simulatorTime: "",
    soloTime: "",
    remarks: "Test flight"
  };

  it("returns a valid patch for well-formed input", () => {
    const result = buildEntryPatchFromForm(sampleEntry, validForm);
    expect("patch" in result).toBe(true);
    if (!("patch" in result)) return;
    expect(result.patch.totalMinutes).toBe(78); // 1.3 = 1h 18min = 78min
    expect(result.patch.aircraftRegistration).toBe("CC-ABC");
    expect(result.patch.from).toBe("SCAN");
  });

  it("returns error for invalid date format", () => {
    const result = buildEntryPatchFromForm(sampleEntry, { ...validForm, date: "15/06/2024" });
    expect("error" in result).toBe(true);
    if ("error" in result) {
      expect(result.error).toContain("YYYY-MM-DD");
    }
  });

  it("returns error when nightTime exceeds totalTime", () => {
    const result = buildEntryPatchFromForm(sampleEntry, {
      ...validForm,
      totalTime: "0.5",
      nightTime: "1.0"
    });
    expect("error" in result).toBe(true);
    if ("error" in result) {
      expect(result.error).toContain("nocturno");
    }
  });

  it("returns error for invalid time format", () => {
    const result = buildEntryPatchFromForm(sampleEntry, { ...validForm, totalTime: "abc" });
    expect("error" in result).toBe(true);
  });

  it("returns error for missing required fields", () => {
    const result = buildEntryPatchFromForm(sampleEntry, { ...validForm, aircraftModel: "" });
    expect("error" in result).toBe(true);
  });

  it("handles colon format time (1:18)", () => {
    const result = buildEntryPatchFromForm(sampleEntry, { ...validForm, totalTime: "1:18" });
    expect("patch" in result).toBe(true);
    if ("patch" in result) {
      expect(result.patch.totalMinutes).toBe(78);
    }
  });
});

describe("createPageMetadataFormValues", () => {
  it("converts page year and sheetNumber to string", () => {
    const form = createPageMetadataFormValues(samplePage);
    expect(form.year).toBe(String(samplePage.year));
    expect(form.sheetNumber).toBe(String(samplePage.sheetNumber));
  });

  it("returns empty string for null bookNumber", () => {
    const pageNoBook = { ...samplePage, bookNumber: null };
    const form = createPageMetadataFormValues(pageNoBook);
    expect(form.bookNumber).toBe("");
  });
});

describe("buildPageMetadataPatchFromForm", () => {
  const baseForm = createPageMetadataFormValues(samplePage);

  it("returns a valid patch for well-formed metadata", () => {
    const result = buildPageMetadataPatchFromForm(samplePage, baseForm);
    expect("patch" in result).toBe(true);
    if ("patch" in result) {
      expect(result.patch.year).toBe(samplePage.year);
      expect(result.patch.sheetNumber).toBe(samplePage.sheetNumber);
    }
  });

  it("returns error for year out of range", () => {
    const result = buildPageMetadataPatchFromForm(samplePage, { ...baseForm, year: "1800" });
    expect("error" in result).toBe(true);
    if ("error" in result) {
      expect(result.error).toContain("1900");
    }
  });

  it("returns error for non-positive sheet number", () => {
    const result = buildPageMetadataPatchFromForm(samplePage, { ...baseForm, sheetNumber: "0" });
    expect("error" in result).toBe(true);
  });

  it("returns error for invalid time format in previousTotalTime", () => {
    const result = buildPageMetadataPatchFromForm(samplePage, { ...baseForm, previousTotalTime: "xyz" });
    expect("error" in result).toBe(true);
  });
});
