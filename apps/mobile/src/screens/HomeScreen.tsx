import {
  formatMinutesAsTenths,
  type FlightEntry,
  type FlightEntryPatch,
  type LogbookPage,
  type LogbookPageSummary,
  type PageRollups
} from "@aerobitacora/shared";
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
import type {
  MobileEditorSource,
  MobileEditorStatus,
  MobileSaveState,
  MobileSyncState
} from "../lib/use-mobile-logbook-editor";
import { MetricCard } from "../ui/MetricCard";

const buildStatusLabel = (status: MobileEditorStatus, source: MobileEditorSource) => {
  if (status === "loading") {
    return "Cargando editor local...";
  }

  if (status === "error") {
    return "No se pudo abrir la base local; se cargo una hoja de respaldo.";
  }

  if (source === "seed") {
    return "Hoja demo inicial cargada en el almacenamiento local.";
  }

  if (source === "local") {
    return "Bitacora local lista para editar sin conectividad.";
  }

  return "Modo fallback para web/export.";
};

const buildSaveStateLabel = (saveState: MobileSaveState, lastSavedAt: string | null) => {
  if (saveState === "saving") {
    return "Guardando cambios locales...";
  }

  if (saveState === "dirty") {
    return "Cambios pendientes por guardar...";
  }

  if (saveState === "error") {
    return "El ultimo guardado local fallo.";
  }

  if (lastSavedAt) {
    return `Guardado local: ${new Date(lastSavedAt).toLocaleString()}`;
  }

  return "Aun no hay un guardado confirmado.";
};

const emptyEntryFormValues: MobileLogbookEntryFormValues = {
  date: "",
  aircraftModel: "",
  aircraftRegistration: "",
  from: "",
  to: "",
  totalTime: "",
  nightTime: "",
  crossCountryTime: "",
  ifrTime: "",
  dayLandings: "",
  nightLandings: "",
  approachesCount: "",
  approachesType: "",
  simulatorTime: "",
  soloTime: "",
  remarks: ""
};

const emptyPageMetadataFormValues: MobileLogbookPageMetadataFormValues = {
  year: "",
  sheetNumber: "",
  bookNumber: "",
  previousTotalTime: "",
  previousMonoMotorTime: "",
  previousIfrTime: "",
  previousCrossCountryTime: "",
  previousPicTime: "",
  previousDayLandings: "",
  previousNightLandings: ""
};

const Field = ({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = "default",
  multiline = false
}: Readonly<{
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "numeric";
  multiline?: boolean;
}>) => {
  return (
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
};

const ActionButton = ({
  label,
  onPress,
  tone = "primary",
  disabled = false
}: Readonly<{
  label: string;
  onPress: () => void;
  tone?: "primary" | "secondary" | "danger";
  disabled?: boolean;
}>) => {
  return (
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
      <Text
        style={[
          styles.buttonLabel,
          tone !== "primary" ? styles.buttonLabelAlt : null,
          disabled ? styles.buttonLabelDisabled : null
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
};

type HomeScreenProps = Readonly<{
  activePageId: string | null;
  addEntry: () => void;
  applyEntryPatch: (entryId: string, patch: FlightEntryPatch) => void;
  applyPageMetadataPatch: (patch: Partial<LogbookPage>) => string | null;
  createPage: () => void;
  deleteActivePage: () => void;
  deleteSelectedEntry: () => void;
  errorMessage: string | null;
  lastSavedAt: string | null;
  lastSyncedAt: string | null;
  onLogout: () => Promise<void>;
  openPage: (pageId: string) => Promise<void>;
  page: LogbookPage | null;
  pages: readonly LogbookPageSummary[];
  pilotName: string | null;
  resetAllLocalData: () => void;
  rollups: PageRollups | null;
  saveState: MobileSaveState;
  selectEntry: (entryId: string) => void;
  selectedEntry: FlightEntry | null;
  source: MobileEditorSource;
  status: MobileEditorStatus;
  syncNow: () => Promise<void>;
  syncState: MobileSyncState;
}>;

export function HomeScreen({
  activePageId,
  addEntry,
  applyEntryPatch,
  applyPageMetadataPatch,
  createPage,
  deleteActivePage,
  deleteSelectedEntry,
  errorMessage,
  lastSavedAt,
  lastSyncedAt,
  onLogout,
  openPage,
  page,
  pages,
  pilotName,
  resetAllLocalData,
  rollups,
  saveState,
  selectEntry,
  selectedEntry,
  source,
  status,
  syncNow,
  syncState
}: HomeScreenProps) {
  const resolvedPage = page;
  const [pageFormValues, setPageFormValues] = useState<MobileLogbookPageMetadataFormValues>(
    emptyPageMetadataFormValues
  );
  const [entryFormValues, setEntryFormValues] = useState<MobileLogbookEntryFormValues>(emptyEntryFormValues);
  const [pageFormError, setPageFormError] = useState<string | null>(null);
  const [entryFormError, setEntryFormError] = useState<string | null>(null);

  useEffect(() => {
    setPageFormValues(resolvedPage ? createPageMetadataFormValues(resolvedPage) : emptyPageMetadataFormValues);
    setPageFormError(null);
  }, [resolvedPage]);

  useEffect(() => {
    setEntryFormValues(selectedEntry ? createEntryFormValues(selectedEntry) : emptyEntryFormValues);
    setEntryFormError(null);
  }, [selectedEntry]);

  const selectedEntryLineLabel = selectedEntry ? `Fila ${selectedEntry.lineNumber}` : "Sin fila activa";

  const handleMetadataSave = () => {
    if (!resolvedPage) {
      return;
    }

    const result = buildPageMetadataPatchFromForm(resolvedPage, pageFormValues);

    if ("error" in result) {
      setPageFormError(result.error);
      return;
    }

    const duplicateMessage = applyPageMetadataPatch(result.patch as Partial<LogbookPage>);

    if (duplicateMessage) {
      setPageFormError(duplicateMessage);
      return;
    }

    setPageFormError(null);
  };

  const handleEntrySave = () => {
    if (!selectedEntry) {
      return;
    }

    const result = buildEntryPatchFromForm(selectedEntry, entryFormValues);

    if ("error" in result) {
      setEntryFormError(result.error);
      return;
    }

    applyEntryPatch(selectedEntry.id, result.patch);
    setEntryFormError(null);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <Text style={styles.eyebrow}>✈ AeroBitacora</Text>
            {pilotName ? (
              <View style={styles.pilotBadge}>
                <Text style={styles.pilotName}>{pilotName}</Text>
                <Pressable
                  onPress={() => { void onLogout(); }}
                  style={({ pressed }) => [styles.logoutBtn, pressed && styles.logoutBtnPressed]}
                >
                  <Text style={styles.logoutLabel}>Salir</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
          <Text style={styles.title}>Bitácora local — opera sin conectividad.</Text>

          <View style={styles.statusBanner}>
            <Text style={styles.statusText}>{buildStatusLabel(status, source)}</Text>
            <Text style={styles.statusMeta}>{buildSaveStateLabel(saveState, lastSavedAt)}</Text>
            {errorMessage ? <Text style={styles.statusError}>{errorMessage}</Text> : null}
          </View>

          <View style={styles.metaRow}>
            <View style={styles.metaCard}>
              <Text style={styles.metaLabel}>Ano</Text>
              <Text style={styles.metaValue}>{resolvedPage?.year ?? "-"}</Text>
            </View>
            <View style={styles.metaCard}>
              <Text style={styles.metaLabel}>Hoja</Text>
              <Text style={styles.metaValue}>{resolvedPage?.sheetNumber ?? "-"}</Text>
            </View>
            <View style={styles.metaCard}>
              <Text style={styles.metaLabel}>Activa</Text>
              <Text style={styles.metaValue}>{selectedEntry ? selectedEntry.lineNumber : "-"}</Text>
            </View>
          </View>

          <View style={styles.syncBar}>
            <View style={styles.syncStatus}>
              <Text style={[
                styles.syncDot,
                syncState === "synced" && styles.syncDotOk,
                syncState === "error" && styles.syncDotError,
                syncState === "syncing" && styles.syncDotSyncing
              ]}>●</Text>
              <Text style={styles.syncLabel}>
                {syncState === "syncing"
                  ? "Sincronizando..."
                  : syncState === "synced" && lastSyncedAt
                  ? `Sync: ${new Date(lastSyncedAt).toLocaleTimeString()}`
                  : syncState === "error"
                  ? "Error al sincronizar"
                  : "Sin sincronizar"}
              </Text>
            </View>
            <ActionButton
              label={syncState === "syncing" ? "Sincronizando..." : "Sincronizar"}
              onPress={() => { void syncNow(); }}
              disabled={syncState === "syncing" || status !== "ready"}
              tone="secondary"
            />
          </View>

          <View style={styles.buttonRowWrap}>
            <ActionButton label="Nueva hoja" onPress={createPage} disabled={!resolvedPage} />
            <ActionButton label="Nueva fila" onPress={addEntry} disabled={!resolvedPage} />
            <ActionButton label="Reset local" onPress={resetAllLocalData} tone="secondary" />
          </View>
        </View>

        <View style={styles.metricsGrid}>
          <MetricCard
            label="Total pagina"
            value={rollups ? `${formatMinutesAsTenths(rollups.page.totalMinutes)} h` : "-"}
            note="Tiempo consolidado"
          />
          <MetricCard
            label="IFR"
            value={rollups ? `${formatMinutesAsTenths(rollups.page.conditions.ifr)} h` : "-"}
            note="Condiciones instrumentales"
          />
          <MetricCard
            label="Travesia"
            value={rollups ? `${formatMinutesAsTenths(rollups.page.crossCountryMinutes)} h` : "-"}
            note="Tiempo en ruta"
          />
          <MetricCard
            label="PIC"
            value={rollups ? `${formatMinutesAsTenths(rollups.page.roleMinutes.pic)} h` : "-"}
            note="Piloto al mando"
          />
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Hojas disponibles</Text>
          <Text style={styles.sectionCopy}>
            Cambia de hoja, continua la secuencia local o elimina la hoja activa cuando ya fue
            transcrita.
          </Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.sheetScroller}>
            <View style={styles.sheetRow}>
              {pages.map((summary) => {
                const isActive = summary.id === activePageId;

                return (
                  <Pressable
                    key={summary.id}
                    onPress={() => {
                      void openPage(summary.id);
                    }}
                    style={[styles.sheetChip, isActive ? styles.sheetChipActive : null]}
                  >
                    <Text style={[styles.sheetChipLabel, isActive ? styles.sheetChipLabelActive : null]}>
                      {summary.year} / hoja {summary.sheetNumber}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <View style={styles.inlineActions}>
            <ActionButton label="Eliminar hoja activa" onPress={deleteActivePage} tone="danger" disabled={!resolvedPage} />
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Metadata de la hoja</Text>
          <Text style={styles.sectionCopy}>Ajusta numeracion y totales previos antes de seguir capturando vuelos.</Text>

          <View style={styles.formGrid}>
            <Field label="Ano" value={pageFormValues.year} onChangeText={(value) => setPageFormValues((current) => ({ ...current, year: value }))} keyboardType="numeric" />
            <Field label="Hoja" value={pageFormValues.sheetNumber} onChangeText={(value) => setPageFormValues((current) => ({ ...current, sheetNumber: value }))} keyboardType="numeric" />
            <Field label="Libro" value={pageFormValues.bookNumber} onChangeText={(value) => setPageFormValues((current) => ({ ...current, bookNumber: value }))} keyboardType="numeric" />
            <Field label="Total previo" value={pageFormValues.previousTotalTime} onChangeText={(value) => setPageFormValues((current) => ({ ...current, previousTotalTime: value }))} placeholder="1.3" keyboardType="numeric" />
            <Field label="Mono previo" value={pageFormValues.previousMonoMotorTime} onChangeText={(value) => setPageFormValues((current) => ({ ...current, previousMonoMotorTime: value }))} placeholder="1.3" keyboardType="numeric" />
            <Field label="IFR previo" value={pageFormValues.previousIfrTime} onChangeText={(value) => setPageFormValues((current) => ({ ...current, previousIfrTime: value }))} placeholder="1.3" keyboardType="numeric" />
            <Field label="Travesia previa" value={pageFormValues.previousCrossCountryTime} onChangeText={(value) => setPageFormValues((current) => ({ ...current, previousCrossCountryTime: value }))} placeholder="1.3" keyboardType="numeric" />
            <Field label="PIC previo" value={pageFormValues.previousPicTime} onChangeText={(value) => setPageFormValues((current) => ({ ...current, previousPicTime: value }))} placeholder="1.3" keyboardType="numeric" />
            <Field label="Aterrizajes dia" value={pageFormValues.previousDayLandings} onChangeText={(value) => setPageFormValues((current) => ({ ...current, previousDayLandings: value }))} keyboardType="numeric" />
            <Field label="Aterrizajes noche" value={pageFormValues.previousNightLandings} onChangeText={(value) => setPageFormValues((current) => ({ ...current, previousNightLandings: value }))} keyboardType="numeric" />
          </View>

          {pageFormError ? <Text style={styles.formError}>{pageFormError}</Text> : null}
          <View style={styles.inlineActions}>
            <ActionButton label="Guardar metadata" onPress={handleMetadataSave} disabled={!resolvedPage} />
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Ultimos movimientos</Text>
          <Text style={styles.sectionCopy}>
            Selecciona una fila para editarla, o crea una nueva si sigues capturando tiempo de vuelo.
          </Text>

          <View style={styles.entriesList}>
            {resolvedPage ? (
              resolvedPage.entries.map((entry) => (
                <Pressable
                  key={entry.id}
                  onPress={() => selectEntry(entry.id)}
                  style={[
                    styles.entryRow,
                    selectedEntry?.id === entry.id ? styles.entryRowActive : null
                  ]}
                >
                  <View style={styles.entryMain}>
                    <Text style={styles.entryTitle}>
                      #{entry.lineNumber} · {entry.aircraftModel} · {entry.aircraftRegistration}
                    </Text>
                    <Text style={styles.entrySubtitle}>
                      {entry.from} → {entry.to} · {entry.date}
                    </Text>
                    <Text style={styles.entrySubtitleMuted}>
                      {entry.remarks || "Sin observaciones"}
                    </Text>
                  </View>
                  <Text style={styles.entryValue}>{formatMinutesAsTenths(entry.totalMinutes)} h</Text>
                </Pressable>
              ))
            ) : (
              <Text style={styles.emptyText}>
                Todavia no hay una hoja cargada en esta instalacion local.
              </Text>
            )}
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Editor de fila</Text>
          <Text style={styles.sectionCopy}>{selectedEntryLineLabel}. Guarda cambios y el editor los persiste localmente.</Text>

          <View style={styles.formGrid}>
            <Field label="Fecha" value={entryFormValues.date} onChangeText={(value) => setEntryFormValues((current) => ({ ...current, date: value }))} placeholder="YYYY-MM-DD" />
            <Field label="Modelo" value={entryFormValues.aircraftModel} onChangeText={(value) => setEntryFormValues((current) => ({ ...current, aircraftModel: value }))} />
            <Field label="Matricula" value={entryFormValues.aircraftRegistration} onChangeText={(value) => setEntryFormValues((current) => ({ ...current, aircraftRegistration: value }))} />
            <Field label="Origen" value={entryFormValues.from} onChangeText={(value) => setEntryFormValues((current) => ({ ...current, from: value }))} />
            <Field label="Destino" value={entryFormValues.to} onChangeText={(value) => setEntryFormValues((current) => ({ ...current, to: value }))} />
            <Field label="Total" value={entryFormValues.totalTime} onChangeText={(value) => setEntryFormValues((current) => ({ ...current, totalTime: value }))} placeholder="1.3" keyboardType="numeric" />
            <Field label="Nocturno" value={entryFormValues.nightTime} onChangeText={(value) => setEntryFormValues((current) => ({ ...current, nightTime: value }))} placeholder="0.5" keyboardType="numeric" />
            <Field label="Travesia" value={entryFormValues.crossCountryTime} onChangeText={(value) => setEntryFormValues((current) => ({ ...current, crossCountryTime: value }))} placeholder="0.8" keyboardType="numeric" />
            <Field label="IFR" value={entryFormValues.ifrTime} onChangeText={(value) => setEntryFormValues((current) => ({ ...current, ifrTime: value }))} placeholder="0.4" keyboardType="numeric" />
            <Field label="Simulador" value={entryFormValues.simulatorTime} onChangeText={(value) => setEntryFormValues((current) => ({ ...current, simulatorTime: value }))} placeholder="0.0" keyboardType="numeric" />
            <Field label="Solo" value={entryFormValues.soloTime} onChangeText={(value) => setEntryFormValues((current) => ({ ...current, soloTime: value }))} placeholder="0.0" keyboardType="numeric" />
            <Field label="Aterrizajes dia" value={entryFormValues.dayLandings} onChangeText={(value) => setEntryFormValues((current) => ({ ...current, dayLandings: value }))} keyboardType="numeric" />
            <Field label="Aterrizajes noche" value={entryFormValues.nightLandings} onChangeText={(value) => setEntryFormValues((current) => ({ ...current, nightLandings: value }))} keyboardType="numeric" />
            <Field label="Aproximaciones" value={entryFormValues.approachesCount} onChangeText={(value) => setEntryFormValues((current) => ({ ...current, approachesCount: value }))} keyboardType="numeric" />
            <Field label="Tipo aproximacion" value={entryFormValues.approachesType} onChangeText={(value) => setEntryFormValues((current) => ({ ...current, approachesType: value }))} />
            <Field label="Observaciones" value={entryFormValues.remarks} onChangeText={(value) => setEntryFormValues((current) => ({ ...current, remarks: value }))} multiline />
          </View>

          {entryFormError ? <Text style={styles.formError}>{entryFormError}</Text> : null}
          <View style={styles.inlineActions}>
            <ActionButton label="Guardar fila" onPress={handleEntrySave} disabled={!selectedEntry} />
            <ActionButton label="Eliminar fila" onPress={deleteSelectedEntry} tone="danger" disabled={!selectedEntry} />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#e8dfcf"
  },
  content: {
    padding: 18,
    gap: 16
  },
  heroCard: {
    padding: 20,
    borderRadius: 28,
    backgroundColor: "#f7f0e6",
    borderWidth: 1,
    borderColor: "rgba(23,49,62,0.08)",
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: {
      width: 0,
      height: 10
    },
    elevation: 4
  },
  eyebrow: {
    color: "#0f6b73",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.3,
    textTransform: "uppercase"
  },
  heroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  pilotBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  pilotName: {
    fontSize: 12,
    color: "#5c6a70",
    fontWeight: "600"
  },
  logoutBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#0f6b73"
  },
  logoutBtnPressed: {
    backgroundColor: "#0f6b73"
  },
  logoutLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#0f6b73",
    letterSpacing: 0.5,
    textTransform: "uppercase"
  },
  syncBar: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  syncStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1
  },
  syncDot: {
    fontSize: 10,
    color: "#9ba3a8"
  },
  syncDotOk: {
    color: "#2a8f5c"
  },
  syncDotError: {
    color: "#c83232"
  },
  syncDotSyncing: {
    color: "#0f6b73"
  },
  syncLabel: {
    fontSize: 12,
    color: "#5c6a70"
  },
  title: {
    marginTop: 12,
    color: "#17313e",
    fontSize: 32,
    lineHeight: 34,
    fontWeight: "700"
  },
  copy: {
    marginTop: 12,
    color: "#5c6a70",
    fontSize: 15,
    lineHeight: 24
  },
  statusBanner: {
    marginTop: 16,
    padding: 14,
    borderRadius: 16,
    backgroundColor: "rgba(15,107,115,0.08)",
    borderWidth: 1,
    borderColor: "rgba(15,107,115,0.14)",
    gap: 6
  },
  statusText: {
    color: "#134f58",
    fontSize: 14,
    fontWeight: "600"
  },
  statusMeta: {
    color: "#315d64",
    fontSize: 13,
    lineHeight: 18
  },
  statusError: {
    color: "#8d3030",
    fontSize: 13,
    lineHeight: 18
  },
  metaRow: {
    marginTop: 20,
    flexDirection: "row",
    gap: 12
  },
  metaCard: {
    flex: 1,
    padding: 14,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.68)"
  },
  metaLabel: {
    color: "#5c6a70",
    fontSize: 11,
    letterSpacing: 1.1,
    textTransform: "uppercase"
  },
  metaValue: {
    marginTop: 6,
    color: "#17313e",
    fontSize: 18,
    fontWeight: "700"
  },
  buttonRowWrap: {
    marginTop: 18,
    flexDirection: "row",
    gap: 10,
    flexWrap: "wrap"
  },
  metricsGrid: {
    gap: 12
  },
  sectionCard: {
    padding: 18,
    borderRadius: 24,
    backgroundColor: "rgba(248,242,231,0.94)",
    borderWidth: 1,
    borderColor: "rgba(23,49,62,0.08)"
  },
  sectionTitle: {
    color: "#17313e",
    fontSize: 20,
    fontWeight: "700"
  },
  sectionCopy: {
    marginTop: 8,
    color: "#5c6a70",
    lineHeight: 22
  },
  sheetScroller: {
    marginTop: 16
  },
  sheetRow: {
    flexDirection: "row",
    gap: 10
  },
  sheetChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "rgba(15,107,115,0.08)",
    borderWidth: 1,
    borderColor: "rgba(15,107,115,0.14)"
  },
  sheetChipActive: {
    backgroundColor: "#17313e",
    borderColor: "#17313e"
  },
  sheetChipLabel: {
    color: "#134f58",
    fontSize: 13,
    fontWeight: "700"
  },
  sheetChipLabelActive: {
    color: "#f7f0e6"
  },
  formGrid: {
    marginTop: 16,
    gap: 12
  },
  fieldBlock: {
    gap: 6
  },
  fieldLabel: {
    color: "#17313e",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase"
  },
  input: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(23,49,62,0.12)",
    backgroundColor: "rgba(255,255,255,0.8)",
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: "#17313e",
    fontSize: 15
  },
  inputMultiline: {
    minHeight: 92,
    textAlignVertical: "top"
  },
  inlineActions: {
    marginTop: 16,
    flexDirection: "row",
    gap: 10,
    flexWrap: "wrap"
  },
  button: {
    minHeight: 44,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 11,
    backgroundColor: "#17313e",
    justifyContent: "center",
    alignItems: "center"
  },
  buttonSecondary: {
    backgroundColor: "rgba(15,107,115,0.08)",
    borderWidth: 1,
    borderColor: "rgba(15,107,115,0.14)"
  },
  buttonDanger: {
    backgroundColor: "rgba(141,48,48,0.08)",
    borderWidth: 1,
    borderColor: "rgba(141,48,48,0.18)"
  },
  buttonPressed: {
    opacity: 0.88
  },
  buttonDisabled: {
    opacity: 0.45
  },
  buttonLabel: {
    color: "#f7f0e6",
    fontSize: 14,
    fontWeight: "700"
  },
  buttonLabelAlt: {
    color: "#17313e"
  },
  buttonLabelDisabled: {
    color: "#6d7478"
  },
  entriesList: {
    marginTop: 18,
    gap: 12
  },
  entryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(23,49,62,0.08)"
  },
  entryRowActive: {
    paddingHorizontal: 12,
    paddingTop: 10,
    borderRadius: 16,
    backgroundColor: "rgba(15,107,115,0.08)",
    borderBottomColor: "transparent"
  },
  entryMain: {
    flex: 1,
    gap: 4
  },
  entryTitle: {
    color: "#17313e",
    fontSize: 16,
    fontWeight: "700"
  },
  entrySubtitle: {
    color: "#5c6a70",
    fontSize: 14,
    lineHeight: 20
  },
  entrySubtitleMuted: {
    color: "#748187",
    fontSize: 13,
    lineHeight: 18
  },
  entryValue: {
    color: "#0f6b73",
    fontSize: 16,
    fontWeight: "700"
  },
  formError: {
    marginTop: 12,
    color: "#8d3030",
    lineHeight: 20
  },
  emptyText: {
    color: "#5c6a70",
    lineHeight: 21
  }
});
