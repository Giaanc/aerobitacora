import { formatMinutesAsTenths } from "@aerobitacora/shared";
import { useEffect, useState } from "react";
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import {
  buildEntryPatchFromForm,
  buildPageMetadataPatchFromForm,
  createEntryFormValues,
  createPageMetadataFormValues,
  type MobileLogbookEntryFormValues,
  type MobileLogbookPageMetadataFormValues
} from "../lib/logbook-mobile-forms";
import { useMobileEditor } from "../navigation/MobileEditorContext";
import type { SheetDetailScreenProps } from "../navigation/types";
import type { LogbookPage } from "@aerobitacora/shared";

const emptyEntryForm: MobileLogbookEntryFormValues = {
  date: "", aircraftModel: "", aircraftRegistration: "",
  from: "", to: "", totalTime: "", nightTime: "", crossCountryTime: "",
  ifrTime: "", dayLandings: "", nightLandings: "", approachesCount: "",
  approachesType: "", simulatorTime: "", soloTime: "", remarks: ""
};

const emptyMetaForm: MobileLogbookPageMetadataFormValues = {
  year: "", sheetNumber: "", bookNumber: "", previousTotalTime: "",
  previousMonoMotorTime: "", previousIfrTime: "", previousCrossCountryTime: "",
  previousPicTime: "", previousDayLandings: "", previousNightLandings: ""
};

const Field = ({
  label, value, onChangeText, placeholder, keyboardType = "default", multiline = false
}: Readonly<{
  label: string; value: string; onChangeText: (v: string) => void;
  placeholder?: string; keyboardType?: "default" | "numeric"; multiline?: boolean;
}>) => (
  <View style={styles.fieldBlock}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <TextInput
      multiline={multiline}
      numberOfLines={multiline ? 3 : 1}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor="#8a8f94"
      style={[styles.input, multiline ? styles.inputMultiline : null]}
      value={value}
      keyboardType={keyboardType}
    />
  </View>
);

const ActionButton = ({
  label, onPress, tone = "primary", disabled = false
}: Readonly<{
  label: string; onPress: () => void;
  tone?: "primary" | "secondary" | "danger"; disabled?: boolean;
}>) => (
  <Pressable
    disabled={disabled}
    onPress={onPress}
    style={({ pressed }) => [
      styles.button,
      tone === "secondary" ? styles.buttonSecondary : null,
      tone === "danger" ? styles.buttonDanger : null,
      disabled ? styles.buttonDisabled : null,
      pressed && !disabled ? styles.buttonPressed : null
    ]}
  >
    <Text style={[
      styles.buttonLabel,
      tone !== "primary" ? styles.buttonLabelAlt : null,
      tone === "danger" ? styles.buttonLabelDanger : null,
      disabled ? styles.buttonLabelDisabled : null
    ]}>
      {label}
    </Text>
  </Pressable>
);

export function SheetDetailScreen({ route, navigation }: Readonly<SheetDetailScreenProps>) {
  const { pageId } = route.params;
  const editor = useMobileEditor();
  const {
    page,
    selectedEntry,
    addEntry,
    applyEntryPatch,
    applyPageMetadataPatch,
    deleteActivePage,
    deleteSelectedEntry,
    openPage,
    selectEntry
  } = editor;

  const [metaForm, setMetaForm] = useState<MobileLogbookPageMetadataFormValues>(emptyMetaForm);
  const [entryForm, setEntryForm] = useState<MobileLogbookEntryFormValues>(emptyEntryForm);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [entryError, setEntryError] = useState<string | null>(null);

  useEffect(() => {
    void openPage(pageId);
  }, [pageId]); // intentional: only re-run when pageId changes

  useEffect(() => {
    setMetaForm(page ? createPageMetadataFormValues(page) : emptyMetaForm);
    setMetaError(null);
  }, [page?.id]); // intentional: reset form only when page identity changes

  useEffect(() => {
    setEntryForm(selectedEntry ? createEntryFormValues(selectedEntry) : emptyEntryForm);
    setEntryError(null);
  }, [selectedEntry?.id]); // intentional: reset form only when entry identity changes

  const handleMetaSave = () => {
    if (!page) return;
    const result = buildPageMetadataPatchFromForm(page, metaForm);
    if ("error" in result) { setMetaError(result.error); return; }
    const dup = applyPageMetadataPatch(result.patch as Partial<LogbookPage>);
    if (dup) { setMetaError(dup); return; }
    setMetaError(null);
  };

  const handleEntrySave = () => {
    if (!selectedEntry) return;
    const result = buildEntryPatchFromForm(selectedEntry, entryForm);
    if ("error" in result) { setEntryError(result.error); return; }
    applyEntryPatch(selectedEntry.id, result.patch);
    setEntryError(null);
  };

  const handleDeletePage = async () => {
    await deleteActivePage();
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {page ? (
          <View style={styles.pageHeader}>
            <Text style={styles.pageTitle}>
              {page.year} / Hoja {page.sheetNumber}
              {page.bookNumber ? ` / Libro ${page.bookNumber}` : ""}
            </Text>
            <Text style={styles.pageSubtitle}>
              {page.entries.length} vuelo{page.entries.length !== 1 ? "s" : ""}
            </Text>
          </View>
        ) : null}

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Vuelos</Text>
          <Text style={styles.sectionCopy}>Toca un vuelo para editarlo.</Text>

          {page ? (
            page.entries.map((entry) => (
              <Pressable
                key={entry.id}
                onPress={() => selectEntry(entry.id)}
                style={({ pressed }) => [
                  styles.entryRow,
                  selectedEntry?.id === entry.id ? styles.entryRowActive : null,
                  pressed ? styles.entryRowPressed : null
                ]}
              >
                <View style={styles.entryMain}>
                  <Text style={styles.entryTitle}>
                    #{entry.lineNumber} · {entry.aircraftModel} · {entry.aircraftRegistration}
                  </Text>
                  <Text style={styles.entrySub}>{entry.from} → {entry.to} · {entry.date}</Text>
                  {entry.remarks ? <Text style={styles.entryRemarks}>{entry.remarks}</Text> : null}
                </View>
                <Text style={styles.entryHours}>{formatMinutesAsTenths(entry.totalMinutes)} h</Text>
              </Pressable>
            ))
          ) : (
            <Text style={styles.emptyText}>Cargando hoja...</Text>
          )}

          <View style={styles.rowActions}>
            <ActionButton label="Agregar vuelo" onPress={addEntry} disabled={!page} />
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>
            Editor de vuelo{selectedEntry ? ` — Fila ${selectedEntry.lineNumber}` : ""}
          </Text>
          {!selectedEntry ? (
            <Text style={styles.sectionCopy}>Selecciona un vuelo de la lista para editarlo.</Text>
          ) : (
            <>
              <View style={styles.formGrid}>
                <Field label="Fecha" value={entryForm.date} onChangeText={(v) => setEntryForm((c) => ({ ...c, date: v }))} placeholder="YYYY-MM-DD" />
                <Field label="Modelo" value={entryForm.aircraftModel} onChangeText={(v) => setEntryForm((c) => ({ ...c, aircraftModel: v }))} />
                <Field label="Matrícula" value={entryForm.aircraftRegistration} onChangeText={(v) => setEntryForm((c) => ({ ...c, aircraftRegistration: v }))} />
                <Field label="Origen" value={entryForm.from} onChangeText={(v) => setEntryForm((c) => ({ ...c, from: v }))} />
                <Field label="Destino" value={entryForm.to} onChangeText={(v) => setEntryForm((c) => ({ ...c, to: v }))} />
                <Field label="Total (hrs)" value={entryForm.totalTime} onChangeText={(v) => setEntryForm((c) => ({ ...c, totalTime: v }))} placeholder="1.3" keyboardType="numeric" />
                <Field label="Nocturno" value={entryForm.nightTime} onChangeText={(v) => setEntryForm((c) => ({ ...c, nightTime: v }))} placeholder="0.5" keyboardType="numeric" />
                <Field label="Travesía" value={entryForm.crossCountryTime} onChangeText={(v) => setEntryForm((c) => ({ ...c, crossCountryTime: v }))} placeholder="0.8" keyboardType="numeric" />
                <Field label="IFR" value={entryForm.ifrTime} onChangeText={(v) => setEntryForm((c) => ({ ...c, ifrTime: v }))} placeholder="0.4" keyboardType="numeric" />
                <Field label="Simulador" value={entryForm.simulatorTime} onChangeText={(v) => setEntryForm((c) => ({ ...c, simulatorTime: v }))} placeholder="0.0" keyboardType="numeric" />
                <Field label="Solo" value={entryForm.soloTime} onChangeText={(v) => setEntryForm((c) => ({ ...c, soloTime: v }))} placeholder="0.0" keyboardType="numeric" />
                <Field label="Aterr. Día" value={entryForm.dayLandings} onChangeText={(v) => setEntryForm((c) => ({ ...c, dayLandings: v }))} keyboardType="numeric" />
                <Field label="Aterr. Noche" value={entryForm.nightLandings} onChangeText={(v) => setEntryForm((c) => ({ ...c, nightLandings: v }))} keyboardType="numeric" />
                <Field label="Aproximaciones" value={entryForm.approachesCount} onChangeText={(v) => setEntryForm((c) => ({ ...c, approachesCount: v }))} keyboardType="numeric" />
                <Field label="Tipo Aprox." value={entryForm.approachesType} onChangeText={(v) => setEntryForm((c) => ({ ...c, approachesType: v }))} />
                <Field label="Observaciones" value={entryForm.remarks} onChangeText={(v) => setEntryForm((c) => ({ ...c, remarks: v }))} multiline />
              </View>
              {entryError ? <Text style={styles.formError}>{entryError}</Text> : null}
              <View style={styles.rowActions}>
                <ActionButton label="Guardar vuelo" onPress={handleEntrySave} />
                <ActionButton label="Eliminar vuelo" onPress={deleteSelectedEntry} tone="danger" />
              </View>
            </>
          )}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Metadatos de hoja</Text>
          <Text style={styles.sectionCopy}>Numeración y totales previos de esta hoja.</Text>
          <View style={styles.formGrid}>
            <Field label="Año" value={metaForm.year} onChangeText={(v) => setMetaForm((c) => ({ ...c, year: v }))} keyboardType="numeric" />
            <Field label="Hoja #" value={metaForm.sheetNumber} onChangeText={(v) => setMetaForm((c) => ({ ...c, sheetNumber: v }))} keyboardType="numeric" />
            <Field label="Libro #" value={metaForm.bookNumber} onChangeText={(v) => setMetaForm((c) => ({ ...c, bookNumber: v }))} keyboardType="numeric" />
            <Field label="Total previo" value={metaForm.previousTotalTime} onChangeText={(v) => setMetaForm((c) => ({ ...c, previousTotalTime: v }))} placeholder="0.0" keyboardType="numeric" />
            <Field label="Mono previo" value={metaForm.previousMonoMotorTime} onChangeText={(v) => setMetaForm((c) => ({ ...c, previousMonoMotorTime: v }))} placeholder="0.0" keyboardType="numeric" />
            <Field label="IFR previo" value={metaForm.previousIfrTime} onChangeText={(v) => setMetaForm((c) => ({ ...c, previousIfrTime: v }))} placeholder="0.0" keyboardType="numeric" />
            <Field label="CC previo" value={metaForm.previousCrossCountryTime} onChangeText={(v) => setMetaForm((c) => ({ ...c, previousCrossCountryTime: v }))} placeholder="0.0" keyboardType="numeric" />
            <Field label="PIC previo" value={metaForm.previousPicTime} onChangeText={(v) => setMetaForm((c) => ({ ...c, previousPicTime: v }))} placeholder="0.0" keyboardType="numeric" />
            <Field label="Aterr. día previos" value={metaForm.previousDayLandings} onChangeText={(v) => setMetaForm((c) => ({ ...c, previousDayLandings: v }))} keyboardType="numeric" />
            <Field label="Aterr. noche previos" value={metaForm.previousNightLandings} onChangeText={(v) => setMetaForm((c) => ({ ...c, previousNightLandings: v }))} keyboardType="numeric" />
          </View>
          {metaError ? <Text style={styles.formError}>{metaError}</Text> : null}
          <View style={styles.rowActions}>
            <ActionButton label="Guardar metadatos" onPress={handleMetaSave} disabled={!page} />
            <ActionButton label="Eliminar hoja" onPress={() => { void handleDeletePage(); }} tone="danger" disabled={!page} />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#e8dfcf" },
  content: { padding: 18, gap: 16 },
  pageHeader: {
    paddingHorizontal: 4,
    paddingBottom: 6
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#17313e",
    letterSpacing: -0.3
  },
  pageSubtitle: {
    fontSize: 13,
    color: "#5c6a70",
    marginTop: 2
  },
  sectionCard: {
    padding: 18,
    borderRadius: 20,
    backgroundColor: "#f7f0e6",
    borderWidth: 1,
    borderColor: "rgba(23,49,62,0.07)",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#17313e",
    marginBottom: 4
  },
  sectionCopy: {
    fontSize: 12,
    color: "#7b8c94",
    marginBottom: 14,
    lineHeight: 18
  },
  entryRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(23,49,62,0.07)",
    backgroundColor: "#fdf8f2",
    marginBottom: 6
  },
  entryRowActive: {
    borderColor: "#0f6b73",
    backgroundColor: "rgba(15,107,115,0.06)"
  },
  entryRowPressed: { opacity: 0.75 },
  entryMain: { flex: 1 },
  entryTitle: { fontSize: 13, fontWeight: "600", color: "#17313e" },
  entrySub: { fontSize: 11, color: "#7b8c94", marginTop: 2 },
  entryRemarks: { fontSize: 10, color: "#aab4ba", marginTop: 2, fontStyle: "italic" },
  entryHours: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0f6b73",
    marginLeft: 10
  },
  emptyText: { fontSize: 13, color: "#9ba3a8", textAlign: "center", paddingVertical: 16 },
  rowActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
    flexWrap: "wrap"
  },
  formGrid: { gap: 10 },
  fieldBlock: { gap: 4 },
  fieldLabel: { fontSize: 11, fontWeight: "600", color: "#5c6a70", letterSpacing: 0.5, textTransform: "uppercase" },
  input: {
    borderWidth: 1,
    borderColor: "rgba(23,49,62,0.15)",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    color: "#17313e",
    backgroundColor: "#fdf8f2"
  },
  inputMultiline: { height: 72, textAlignVertical: "top" },
  formError: {
    fontSize: 12,
    color: "#c83232",
    fontWeight: "600",
    marginTop: 8
  },
  button: {
    flex: 1,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: "#0f6b73",
    alignItems: "center"
  },
  buttonSecondary: {
    backgroundColor: "transparent",
    borderWidth: 1.5,
    borderColor: "#0f6b73"
  },
  buttonDanger: {
    backgroundColor: "transparent",
    borderWidth: 1.5,
    borderColor: "#c83232"
  },
  buttonDisabled: { opacity: 0.4 },
  buttonPressed: { opacity: 0.75 },
  buttonLabel: { fontSize: 13, fontWeight: "700", color: "#fff", letterSpacing: 0.3 },
  buttonLabelAlt: { color: "#0f6b73" },
  buttonLabelDanger: { color: "#c83232" },
  buttonLabelDisabled: { color: "#9ba3a8" }
});
