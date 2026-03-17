import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import type { CompositeScreenProps } from "@react-navigation/native";

export type LogbookStackParamList = {
  SheetList: undefined;
  SheetDetail: { pageId: string };
};

export type AppTabsParamList = {
  LogbookTab: undefined;
  SettingsTab: undefined;
};

export type SheetListScreenProps = CompositeScreenProps<
  NativeStackScreenProps<LogbookStackParamList, "SheetList">,
  BottomTabScreenProps<AppTabsParamList>
>;

export type SheetDetailScreenProps = CompositeScreenProps<
  NativeStackScreenProps<LogbookStackParamList, "SheetDetail">,
  BottomTabScreenProps<AppTabsParamList>
>;

export type SettingsScreenProps = BottomTabScreenProps<AppTabsParamList, "SettingsTab">;
