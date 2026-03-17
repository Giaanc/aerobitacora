import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";
import { useMobileEditor } from "../navigation/MobileEditorContext";
import { useMobileAuthInfo } from "../navigation/MobileAuthContext";
import type { SettingsScreenProps } from "../navigation/types";

interface SettingsItemProps {
  label: string;
  description: string;
  onPress: () => void;
  tone?: "primary" | "danger";
  disabled?: boolean;
}

const SettingsItem = ({ label, description, onPress, tone = "primary", disabled = false }: Readonly<SettingsItemProps>) => (
  <Pressable
    onPress={onPress}
    disabled={disabled}
    style={({ pressed }) => [
      styles.settingsItem,
      pressed && !disabled ? styles.settingsItemPressed : null,
      disabled ? styles.settingsItemDisabled : null
    ]}
  >
    <View style={styles.settingsItemContent}>
      <Text style={[styles.settingsItemLabel, tone === "danger" ? styles.labelDanger : null]}>
        {label}
      </Text>
      <Text style={styles.settingsItemDescription}>{description}</Text>
    </View>
    <Text style={[styles.settingsItemArrow, tone === "danger" ? styles.labelDanger : null]}>›</Text>
  </Pressable>
);

export function SettingsScreen(_props: Readonly<SettingsScreenProps>) {
  const editor = useMobileEditor();
  const { syncState, lastSyncedAt, syncNow, resetAllLocalData } = editor;
  const { pilotName, onLogout } = useMobileAuthInfo();

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>✈ AeroBitacora</Text>
          <Text style={styles.headerTitle}>Ajustes</Text>
          {pilotName ? <Text style={styles.pilotName}>{pilotName}</Text> : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>CUENTA</Text>
          <View style={styles.card}>
            <SettingsItem
              label="Cerrar sesión"
              description={pilotName ? `Sesión activa como ${pilotName}` : "Cerrar sesión de esta cuenta"}
              onPress={() => { void onLogout(); }}
              tone="danger"
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>SINCRONIZACIÓN</Text>
          <View style={styles.card}>
            <View style={styles.syncRow}>
              <View style={styles.syncInfo}>
                <Text style={styles.syncStateLabel}>
                  Estado:{" "}
                  <Text style={[
                    styles.syncStateValue,
                    syncState === "synced" ? styles.syncOk : null,
                    syncState === "error" ? styles.syncErr : null
                  ]}>
                    {syncState === "syncing" ? "Sincronizando..." :
                     syncState === "synced" ? "Sincronizado" :
                     syncState === "error" ? "Error" : "No sincronizado"}
                  </Text>
                </Text>
                {lastSyncedAt ? (
                  <Text style={styles.syncMeta}>
                    Última sync: {new Date(lastSyncedAt).toLocaleString()}
                  </Text>
                ) : null}
              </View>
            </View>
            <SettingsItem
              label="Sincronizar ahora"
              description="Sube y descarga cambios del servidor"
              onPress={() => { void syncNow(); }}
              disabled={syncState === "syncing"}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>DATOS LOCALES</Text>
          <View style={styles.card}>
            <SettingsItem
              label="Reiniciar datos locales"
              description="Elimina todos los vuelos locales y carga datos de demo. No afecta datos del servidor."
              onPress={() => { void resetAllLocalData(); }}
              tone="danger"
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>ACERCA DE</Text>
          <View style={styles.card}>
            <View style={styles.aboutRow}>
              <Text style={styles.aboutLabel}>Versión</Text>
              <Text style={styles.aboutValue}>0.1.0</Text>
            </View>
            <View style={[styles.aboutRow, styles.aboutRowLast]}>
              <Text style={styles.aboutLabel}>Plataforma</Text>
              <Text style={styles.aboutValue}>iOS / Android / Web</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#e8dfcf" },
  content: { padding: 18, gap: 20 },
  header: { paddingBottom: 4 },
  eyebrow: {
    color: "#0f6b73",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
    marginBottom: 4
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "#17313e",
    letterSpacing: -0.5
  },
  pilotName: {
    fontSize: 13,
    color: "#5c6a70",
    marginTop: 4
  },
  section: { gap: 8 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#7b8c94",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    paddingHorizontal: 4
  },
  card: {
    borderRadius: 16,
    backgroundColor: "#f7f0e6",
    borderWidth: 1,
    borderColor: "rgba(23,49,62,0.07)",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2
  },
  syncRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(23,49,62,0.06)"
  },
  syncInfo: { flex: 1 },
  syncStateLabel: { fontSize: 13, color: "#5c6a70" },
  syncStateValue: { fontWeight: "700", color: "#17313e" },
  syncOk: { color: "#2a8f5c" },
  syncErr: { color: "#c83232" },
  syncMeta: { fontSize: 11, color: "#9ba3a8", marginTop: 2 },
  settingsItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(23,49,62,0.04)"
  },
  settingsItemPressed: { backgroundColor: "rgba(15,107,115,0.06)" },
  settingsItemDisabled: { opacity: 0.4 },
  settingsItemContent: { flex: 1 },
  settingsItemLabel: { fontSize: 14, fontWeight: "600", color: "#17313e" },
  settingsItemDescription: { fontSize: 11, color: "#7b8c94", marginTop: 2, lineHeight: 16 },
  settingsItemArrow: { fontSize: 20, color: "#aab4ba", marginLeft: 8 },
  labelDanger: { color: "#c83232" },
  aboutRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(23,49,62,0.04)"
  },
  aboutRowLast: { borderBottomWidth: 0 },
  aboutLabel: { fontSize: 13, color: "#5c6a70" },
  aboutValue: { fontSize: 13, fontWeight: "600", color: "#17313e" }
});
