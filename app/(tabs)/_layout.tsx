import { Tabs } from "expo-router";
import { Platform, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { LinearGradient } from "expo-linear-gradient";

function TabBarBackground() {
  return (
    <LinearGradient
      colors={["rgba(6,16,30,0.0)", "rgba(6,16,30,0.98)"]}
      style={{ position: "absolute", inset: 0 }}
      pointerEvents="none"
    />
  );
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const webBottomInset = Platform.OS === "web" ? 34 : 0;
  const tabBarHeight = 56 + (Platform.OS === "web" ? webBottomInset : insets.bottom);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.palette.gold,
        tabBarInactiveTintColor: Colors.dark.textMuted,
        tabBarBackground: () => <TabBarBackground />,
        tabBarStyle: {
          backgroundColor: "transparent",
          borderTopWidth: 1,
          borderTopColor: Colors.dark.border,
          height: tabBarHeight,
          paddingBottom: Platform.OS === "web" ? webBottomInset : insets.bottom,
          elevation: 0,
          shadowOpacity: 0,
          position: "absolute",
        },
        tabBarLabelStyle: {
          fontFamily: "Inter_500Medium",
          fontSize: 10,
          marginTop: -2,
        },
        tabBarIconStyle: { marginTop: 4 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size }) => <Feather name="home" size={size - 1} color={color} />,
        }}
      />
      <Tabs.Screen
        name="portfolio"
        options={{
          title: "Portfolio",
          tabBarIcon: ({ color, size }) => <Feather name="pie-chart" size={size - 1} color={color} />,
        }}
      />
      <Tabs.Screen
        name="gas"
        options={{
          title: "Gas",
          tabBarIcon: ({ color, size }) => <Feather name="zap" size={size - 1} color={color} />,
        }}
      />
      <Tabs.Screen
        name="activity"
        options={{
          title: "Activity",
          tabBarIcon: ({ color, size }) => <Feather name="list" size={size - 1} color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Vaults",
          tabBarIcon: ({ color, size }) => <Feather name="layers" size={size - 1} color={color} />,
        }}
      />
    </Tabs>
  );
}
