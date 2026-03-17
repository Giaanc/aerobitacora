import { formatMinutesAsTenths } from "@aerobitacora/shared";
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";
import { useMobileEditor } from "../navigation/MobileEditorContext";
import { MetricCard } from "../ui/MetricCard";
import type { SheetListScreenProps } from "../navigation/types";
import type { MobileEditorSource, MobileEditorStatus, MobileSaveState, MobileSyncState } from "../lib/use-mobile-logbook-editor";

const syncStatusLabel = (syncState: MobileSyncState, lastSyncedAt: string | null) => {
  if (syncState === "syncing") return "Sincronizando...";
  if (syncState === "synced" && lastSyncedAt) {
    return `Sync: ${new Date(lastSyncedAt).toLocaleTimeString()}`;
  }
  if (syncState === "error") return "Error al sincronizar";
  return "Sin sincronizar";
};

const statusLabel = (status: MobileEditorStatus, source: MobileEditorSource) => {
  if (status === "loading") return "Cargando...";
  if (status === "error") return "Error al abrir base local.";
  if (source === "seed") return "Hoja demo inicial.";
  return "Bitácora local lista.";
};

const saveLabel = (saveState: MobileSaveState, lastSavedAt: string | null) => {
  if (saveState === "saving") return "Guardando...";
  if (saveState === "dirty") return "Cambios pendientes...";
  if (saveState === "error") return "Error al guardar.";
  if (lastSavedAt) return `Guardado: ${new Date(lastSavedAt).toLocaleTimeString()}`;
  return "Sin guardar confirmado";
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

export function SheetListScreen({ navigation }: Readonly<SheetListScreenProps>) {
  const editor = useMobileEditor();
  const {
    activePageId,
    createPage,
    errorMessage,
    lastSavedAt,
    lastSyncedAt,
    openPage,
    pages,
    rollups,
    saveState,
    source,
    status,
    syncNow,
    syncState
  } = editor;

  const handleOpenPage = (pageId: string) => {
    void openPage(pageId);
    navigation.navigate("SheetDetail", { pageId });
  };

  const handleCreatePage = async () => {
    await createPage();
    const updatedPageId = editor.activePageId;
    if (updatedPageId) {
      navigation.navigate("SheetDetail", { pageId: updatedPageId });
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.heroCard}>
          <Text style={styles.eyebrow}>✈ AeroBitacora</Text>
          <Text style={styles.heroTitle}>Bitácora Local</Text>
          <Text style={styles.heroSub}>{statusLabel(status, source)}</Text>

          <View style={styles.statusRow}>
            <Text style={styles.statusMeta}>{saveLabel(saveState, lastSavedAt)}</Text>
            {errorMessage ? <Text style={styles.statusError}>{errorMessage}</Text> : null}
          </View>

          <View style={styles.syncBar}>
            <View style={styles.syncStatus}>
              <Text style={[
                styles.syncDot,
                syncState === "synced" ? styles.syncDotOk : null,
                syncState === "error" ? styles.syncDotError : null,
                syncState === "syncing" ? styles.syncDotSyncing : null
              ]}>●</Text>
              <Text style={styles.syncLabel}>{syncStatusLabel(syncState, lastSyncedAt)}</Text>
            </View>
            <ActionButton
              label={syncState === "syncing" ? "Sincronizando..." : "Sincronizar"}
              onPress={() => { void syncNow(); }}
              disabled={syncState === "syncing" || status !== "ready"}
              tone="secondary"
            />
          </View>
        </View>

        <View style={styles.metricsGrid}>
          <MetricCard
            label="Total"
            value={rollups ? `${formatMinutesAsTenths(rollups.page.totalMinutes)} h` : "-"}
            note="Página activa"
          />
          <MetricCard
            label="IFR"
            value={rollups ? `${formatMinutesAsTenths(rollups.page.conditions.ifr)} h` : "-"}
            note="Instrumental"
          />
          <MetricCard
            label="Travesía"
            value={rollups ? `${formatMinutesAsTenths(rollups.page.crossCountryMinutes)} h` : "-"}
            note="Cross-country"
          />
          <MetricCard
            label="PIC"
            value={rollups ? `${formatMinutesAsTenths(rollups.page.roleMinutes.pic)} h` : "-"}
            note="Piloto al mando"
          />
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Hojas de bitácora</Text>
          <Text style={styles.sectionCopy}>
            Abre una hoja para editar sus vuelos o crea una nueva continuación.
          </Text>

          {pages.map((summary) => {
            const isActive = summary.id === activePageId;
            return (
              <Pressable
                key={summary.id}
                onPress={() => handleOpenPage(summary.id)}
                style={({ pressed }) => [
                  styles.sheetItem,
                  isActive ? styles.sheetItemActive : null,
                  pressed ? styles.sheetItemPressed : null
                ]}
              >
                <View style={styles.sheetItemContent}>
                  <Text style={[styles.sheetItemTitle, isActive ? styles.sheetItemTitleActive : null]}>
                    {summary.year} / Hoja {summary.sheetNumber}
                    {summary.bookNumber ? ` / Libro ${summary.bookNumber}` : ""}
                  </Text>
                  <Text style={styles.sheetItemMeta}>
                    {isActive ? "Activa · " : ""}
                    {new Date(summary.updatedAt).toLocaleDateString()}
                  </Text>
                </View>
                <Text style={styles.sheetItemArrow}>›</Text>
              </Pressable>
            );
          })}

          <View style={styles.sheetActions}>
            <ActionButton
              label="Nueva hoja"
              onPress={() => { void handleCreatePage(); }}
              disabled={status !== "ready"}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#e8dfcf" },
  content: { padding: 18, gap: 16 },
  heroCard: {
    padding: 20,
    borderRadius: 24,
    backgroundColor: "#f7f0e6",
    borderWidth: 1,
    borderColor: "rgba(23,49,62,0.08)",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4
  },
  eyebrow: {
    color: "#0f6b73",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
    marginBottom: 6
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: "#17313e",
    letterSpacing: -0.5
  },
  heroSub: {
    fontSize: 13,
    color: "#5c6a70",
    marginTop: 4
  },
  statusRow: { marginTop: 10, gap: 4 },
  statusMeta: { fontSize: 12, color: "#7b8c94" },
  statusError: { fontSize: 12, color: "#c83232", fontWeight: "600" },
  syncBar: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  syncStatus: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1 },
  syncDot: { fontSize: 10, color: "#9ba3a8" },
  syncDotOk: { color: "#2a8f5c" },
  syncDotError: { color: "#c83232" },
  syncDotSyncing: { color: "#0f6b73" },
  syncLabel: { fontSize: 12, color: "#5c6a70", flex: 1 },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10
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
  sheetItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(23,49,62,0.08)",
    backgroundColor: "#fdf8f2",
    marginBottom: 8
  },
  sheetItemActive: {
    borderColor: "#0f6b73",
    backgroundColor: "rgba(15,107,115,0.06)"
  },
  sheetItemPressed: { opacity: 0.75 },
  sheetItemContent: { flex: 1 },
  sheetItemTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#17313e"
  },
  sheetItemTitleActive: { color: "#0f6b73" },
  sheetItemMeta: { fontSize: 11, color: "#9ba3a8", marginTop: 2 },
  sheetItemArrow: { fontSize: 20, color: "#aab4ba", fontWeight: "300" },
  sheetActions: { marginTop: 10 },
  button: {
    paddingVertical: 11,
    paddingHorizontal: 18,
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
  buttonLabelDisabled: { color: "#9ba3a8" }
});
