import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useMobileAuth } from "../lib/use-mobile-auth";
import { useMobileLogbookEditor } from "../lib/use-mobile-logbook-editor";
import { MobileEditorContext } from "../navigation/MobileEditorContext";
import { MobileAuthContext } from "../navigation/MobileAuthContext";
import { AppNavigator } from "../navigation/AppNavigator";
import { LoginScreen } from "../screens/LoginScreen";

export default function App() {
  const { status: authStatus, user, error: authError, login, register, logout, getToken, getDeviceId } = useMobileAuth();
  const editorState = useMobileLogbookEditor(getToken, getDeviceId);

  if (authStatus === "loading") {
    return (
      <View style={styles.loading}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color="#0f6b73" />
      </View>
    );
  }

  if (authStatus === "unauthenticated") {
    return (
      <>
        <StatusBar style="dark" />
        <LoginScreen
          authError={authError}
          onLogin={login}
          onRegister={register}
        />
      </>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <MobileAuthContext.Provider value={{ pilotName: user?.name ?? user?.email ?? null, onLogout: logout }}>
        <MobileEditorContext.Provider value={editorState}>
          <AppNavigator />
        </MobileEditorContext.Provider>
      </MobileAuthContext.Provider>
    </>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#ebe4d6"
  }
});

