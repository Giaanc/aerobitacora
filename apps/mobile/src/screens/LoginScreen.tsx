import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";

const ERROR_LABELS: Record<string, string> = {
  invalid_credentials: "Correo o contraseña incorrectos.",
  email_and_password_required: "El correo y la contraseña son requeridos.",
  email_already_registered: "Este correo ya está registrado.",
  login_failed: "Error al iniciar sesión. Intenta de nuevo.",
  register_failed: "Error al crear la cuenta. Intenta de nuevo.",
  passwords_mismatch: "Las contraseñas no coinciden.",
  password_too_short: "La contraseña debe tener al menos 8 caracteres.",
  network_error: "No se puede conectar con el servidor. Verifica tu conexión."
};

function label(code: string) {
  return ERROR_LABELS[code] ?? code;
}

type LoginScreenProps = Readonly<{
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (email: string, password: string, name: string) => Promise<void>;
  authError: string | null;
}>;

export function LoginScreen({ onLogin, onRegister, authError }: LoginScreenProps) {
  const [tab, setTab] = useState<"login" | "register">("login");
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // login fields
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // register fields
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirm, setRegConfirm] = useState("");

  const error = localError ?? authError;

  const handleLogin = async () => {
    setLocalError(null);
    if (!loginEmail.trim() || !loginPassword) {
      setLocalError("email_and_password_required");
      return;
    }
    setLoading(true);
    try {
      await onLogin(loginEmail.trim(), loginPassword);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "login_failed");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    setLocalError(null);
    if (!regEmail.trim() || !regPassword || !regName.trim()) {
      setLocalError("email_and_password_required");
      return;
    }
    if (regPassword.length < 8) {
      setLocalError("password_too_short");
      return;
    }
    if (regPassword !== regConfirm) {
      setLocalError("passwords_mismatch");
      return;
    }
    setLoading(true);
    try {
      await onRegister(regEmail.trim(), regPassword, regName.trim());
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "register_failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Text style={styles.kicker}>✈ AeroBitacora</Text>
            <Text style={styles.title}>Bitácora de vuelo</Text>
            <Text style={styles.subtitle}>Accede a tu cuenta de piloto</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.tabs}>
              <Pressable
                onPress={() => { setTab("login"); setLocalError(null); }}
                style={[styles.tab, tab === "login" && styles.tabActive]}
              >
                <Text style={[styles.tabLabel, tab === "login" && styles.tabLabelActive]}>
                  Iniciar sesión
                </Text>
              </Pressable>
              <Pressable
                onPress={() => { setTab("register"); setLocalError(null); }}
                style={[styles.tab, tab === "register" && styles.tabActive]}
              >
                <Text style={[styles.tabLabel, tab === "register" && styles.tabLabelActive]}>
                  Registrarse
                </Text>
              </Pressable>
            </View>

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{label(error)}</Text>
              </View>
            ) : null}

            {tab === "login" ? (
              <View style={styles.form}>
                <Field
                  label="Correo electrónico"
                  value={loginEmail}
                  onChangeText={setLoginEmail}
                  placeholder="piloto@ejemplo.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                <Field
                  label="Contraseña"
                  value={loginPassword}
                  onChangeText={setLoginPassword}
                  placeholder="••••••••"
                  secureTextEntry
                />
                <Pressable
                  disabled={loading}
                  onPress={() => { void handleLogin(); }}
                  style={({ pressed }) => [
                    styles.btn,
                    loading && styles.btnDisabled,
                    pressed && !loading && styles.btnPressed
                  ]}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.btnLabel}>Iniciar sesión</Text>
                  )}
                </Pressable>
              </View>
            ) : (
              <View style={styles.form}>
                <Field
                  label="Nombre completo"
                  value={regName}
                  onChangeText={setRegName}
                  placeholder="Juan Pérez"
                />
                <Field
                  label="Correo electrónico"
                  value={regEmail}
                  onChangeText={setRegEmail}
                  placeholder="piloto@ejemplo.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                <Field
                  label="Contraseña (mín. 8 caracteres)"
                  value={regPassword}
                  onChangeText={setRegPassword}
                  placeholder="••••••••"
                  secureTextEntry
                />
                <Field
                  label="Confirmar contraseña"
                  value={regConfirm}
                  onChangeText={setRegConfirm}
                  placeholder="••••••••"
                  secureTextEntry
                />
                <Pressable
                  disabled={loading}
                  onPress={() => { void handleRegister(); }}
                  style={({ pressed }) => [
                    styles.btn,
                    loading && styles.btnDisabled,
                    pressed && !loading && styles.btnPressed
                  ]}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.btnLabel}>Crear cuenta</Text>
                  )}
                </Pressable>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

type FieldProps = Readonly<{
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "email-address";
  autoCapitalize?: "none" | "sentences";
  secureTextEntry?: boolean;
}>;

function Field({ label: fieldLabel, value, onChangeText, placeholder, keyboardType = "default", autoCapitalize = "sentences", secureTextEntry = false }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{fieldLabel}</Text>
      <TextInput
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9ba3a8"
        secureTextEntry={secureTextEntry}
        style={styles.input}
        value={value}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#ebe4d6"
  },
  keyboardView: {
    flex: 1
  },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24
  },
  header: {
    alignItems: "center",
    marginBottom: 28
  },
  kicker: {
    fontFamily: Platform.OS === "ios" ? "Courier New" : "monospace",
    fontSize: 13,
    color: "#95723b",
    letterSpacing: 2,
    marginBottom: 8
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#17313e",
    marginBottom: 6
  },
  subtitle: {
    fontSize: 14,
    color: "#5c6a70"
  },
  card: {
    backgroundColor: "rgba(252, 247, 238, 0.95)",
    borderRadius: 20,
    padding: 24,
    shadowColor: "#363123",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 8,
    borderWidth: 1,
    borderColor: "rgba(23,49,62,0.1)"
  },
  tabs: {
    flexDirection: "row",
    backgroundColor: "rgba(23,49,62,0.06)",
    borderRadius: 10,
    padding: 3,
    marginBottom: 20
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center"
  },
  tabActive: {
    backgroundColor: "#0f6b73"
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#5c6a70"
  },
  tabLabelActive: {
    color: "#fff"
  },
  errorBox: {
    backgroundColor: "rgba(200, 50, 50, 0.1)",
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(200, 50, 50, 0.25)"
  },
  errorText: {
    color: "#c83232",
    fontSize: 13,
    textAlign: "center"
  },
  form: {
    gap: 14
  },
  field: {
    gap: 4
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#5c6a70",
    letterSpacing: 0.5,
    textTransform: "uppercase"
  },
  input: {
    backgroundColor: "rgba(255,255,255,0.7)",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: "#17313e",
    borderWidth: 1,
    borderColor: "rgba(23,49,62,0.14)"
  },
  btn: {
    backgroundColor: "#0f6b73",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 6
  },
  btnDisabled: {
    opacity: 0.6
  },
  btnPressed: {
    opacity: 0.85
  },
  btnLabel: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.5
  }
});
