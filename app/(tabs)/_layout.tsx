import { Tabs } from "expo-router";
import { Platform, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { LinearGradient } from "expo-linear-gradient";

function TabBarBackground() {
  return (
    <LinearGradient
      colors={["rgba(6,16,30,0.0)", "rgba(11,25,41,0.97)"]}
      style={{ position: "absolute", inset: 0 }}
      pointerEvents="none"
    />
  );
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const webBottomInset = Platform.OS === "web" ? 34 : 0;
  const tabBarHeight = 58 + (Platform.OS === "web" ? webBottomInset : insets.bottom);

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
          borderTopColor: "rgba(30,50,80,0.7)",
          height: tabBarHeight,
          paddingBottom: Platform.OS === "web" ? webBottomInset : insets.bottom,
          elevation: 0,
          shadowOpacity: 0,
          position: "absolute",
        },
        tabBarLabelStyle: {
          fontFamily: "Inter_600SemiBold",
          fontSize: 10,
          marginTop: -2,
        },
        tabBarIconStyle: { marginTop: 4 },
        tabBarItemStyle: {
          borderRadius: 12,
          marginHorizontal: 2,
          marginVertical: 4,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, focused }) => (
            <View style={{ alignItems: "center" }}>
              <Feather name="home" size={20} color={color} />
              {focused && (
                <View style={{
                  position: "absolute", bottom: -6,
                  width: 4, height: 4, borderRadius: 2,
                  backgroundColor: Colors.palette.gold,
                }} />
              )}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="portfolio"
        options={{
          title: "Portfolio",
          tabBarIcon: ({ color, focused }) => (
            <View style={{ alignItems: "center" }}>
              <Feather name="pie-chart" size={20} color={color} />
              {focused && (
                <View style={{
                  position: "absolute", bottom: -6,
                  width: 4, height: 4, borderRadius: 2,
                  backgroundColor: Colors.palette.gold,
                }} />
              )}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="gas"
        options={{
          title: "Gas",
          tabBarIcon: ({ color, focused }) => (
            <View style={{ alignItems: "center" }}>
              <Feather name="zap" size={20} color={color} />
              {focused && (
                <View style={{
                  position: "absolute", bottom: -6,
                  width: 4, height: 4, borderRadius: 2,
                  backgroundColor: Colors.palette.gold,
                }} />
              )}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="activity"
        options={{
          title: "Activity",
          tabBarIcon: ({ color, focused }) => (
            <View style={{ alignItems: "center" }}>
              <Feather name="list" size={20} color={color} />
              {focused && (
                <View style={{
                  position: "absolute", bottom: -6,
                  width: 4, height: 4, borderRadius: 2,
                  backgroundColor: Colors.palette.gold,
                }} />
              )}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="vaults"
        options={{
          title: "Vaults",
          tabBarIcon: ({ color, focused }) => (
            <View style={{ alignItems: "center" }}>
              <MaterialCommunityIcons name="shield-crown" size={21} color={color} />
              {focused && (
                <View style={{
                  position: "absolute", bottom: -6,
                  width: 4, height: 4, borderRadius: 2,
                  backgroundColor: Colors.palette.gold,
                }} />
              )}
            </View>
          ),
        }}
      />
    </Tabs>
  );
}
