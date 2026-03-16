import { StatusBar } from "expo-status-bar";
import { HomeScreen } from "../screens/HomeScreen";
import { useMobileLogbookEditor } from "../lib/use-mobile-logbook-editor";

export default function App() {
  const state = useMobileLogbookEditor();

  return (
    <>
      <StatusBar style="dark" />
      <HomeScreen {...state} />
    </>
  );
}
