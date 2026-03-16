import { StyleSheet, Text, View } from "react-native";

export function MetricCard({
  label,
  value,
  note
}: Readonly<{
  label: string;
  value: string;
  note: string;
}>) {
  return (
    <View style={styles.card}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.note}>{note}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.72)",
    borderWidth: 1,
    borderColor: "rgba(23,49,62,0.08)"
  },
  label: {
    color: "#5c6a70",
    fontSize: 11,
    letterSpacing: 1.1,
    textTransform: "uppercase"
  },
  value: {
    marginTop: 8,
    color: "#17313e",
    fontSize: 24,
    fontWeight: "700"
  },
  note: {
    marginTop: 6,
    color: "#0f6b73",
    fontSize: 13
  }
});
