import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Text } from "react-native";
import { SheetListScreen } from "../screens/SheetListScreen";
import { SheetDetailScreen } from "../screens/SheetDetailScreen";
import { SettingsScreen } from "../screens/SettingsScreen";
import type { LogbookStackParamList, AppTabsParamList } from "./types";

const LogbookStack = createNativeStackNavigator<LogbookStackParamList>();
const AppTabs = createBottomTabNavigator<AppTabsParamList>();

function LogbookStackNavigator() {
  return (
    <LogbookStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: "#f7f0e6" },
        headerTintColor: "#17313e",
        headerTitleStyle: { fontWeight: "700" },
        contentStyle: { backgroundColor: "#e8dfcf" }
      }}
    >
      <LogbookStack.Screen
        name="SheetList"
        component={SheetListScreen}
        options={{ title: "Bitácora" }}
      />
      <LogbookStack.Screen
        name="SheetDetail"
        component={SheetDetailScreen}
        options={{ title: "Hoja de vuelo" }}
      />
    </LogbookStack.Navigator>
  );
}

export function AppNavigator() {
  return (
    <NavigationContainer>
      <AppTabs.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarStyle: {
            backgroundColor: "#f7f0e6",
            borderTopColor: "rgba(23,49,62,0.1)",
            elevation: 8
          },
          tabBarActiveTintColor: "#0f6b73",
          tabBarInactiveTintColor: "#9ba3a8",
          tabBarIcon: ({ color }) => (
            <Text style={{ fontSize: 18, color }}>
              {route.name === "LogbookTab" ? "✈" : "⚙"}
            </Text>
          )
        })}
      >
        <AppTabs.Screen
          name="LogbookTab"
          component={LogbookStackNavigator}
          options={{ tabBarLabel: "Bitácora" }}
        />
        <AppTabs.Screen
          name="SettingsTab"
          component={SettingsScreen}
          options={{ tabBarLabel: "Ajustes", headerShown: false }}
        />
      </AppTabs.Navigator>
    </NavigationContainer>
  );
}
