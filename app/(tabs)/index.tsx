import React, { useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  RefreshControl,
  ActivityIndicator,
  Platform,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { GradientCard } from "@/components/GradientCard";
import { StatusBadge } from "@/components/StatusBadge";
import { MetricTile } from "@/components/MetricTile";
import { getApiUrl } from "@/lib/query-client";
import { useSafeContext } from "@/contexts/SafeContext";

interface SafeInfo {
  address: string;
  owners: string[];
  threshold: number;
  balance: string;
  nonce: number;
  chain: string;
  chainId: number;
}

interface ChainStatus {
  chain: string;
  chainId: number;
  blockNumber: number;
  gasPriceGwei: string;
  rpcConnected: boolean;
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const { activeSafe } = useSafeContext();

  const safeAddress = activeSafe?.address ?? "";
  const truncatedAddr = safeAddress ? `${safeAddress.slice(0, 6)}...${safeAddress.slice(-4)}` : "";

  const safeQuery = useQuery<SafeInfo>({
    queryKey: ["/api/safe/info", safeAddress],
    queryFn: async () => {
      const base = getApiUrl();
      const url = new URL(`/api/safe/info?address=${safeAddress}`, base);
      const res = await fetch(url.toString());
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: !!safeAddress,
    retry: 2,
    staleTime: 30000,
  });

  const chainQuery = useQuery<ChainStatus>({
    queryKey: ["/api/chain/status"],
    queryFn: async () => {
      const base = getApiUrl();
      const url = new URL("/api/chain/status", base);
      const res = await fetch(url.toString());
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    retry: 2,
    staleTime: 60000,
  });

  const onRefresh = useCallback(() => {
    safeQuery.refetch();
    chainQuery.refetch();
  }, []);

  const handleNav = (route: string) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    router.push(route as any);
  };

  const safe = safeQuery.data;
  const chain = chainQuery.data;
  const balanceFormatted = safe ? parseFloat(safe.balance).toFixed(4) : "0.0000";

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        refreshControl={
          <RefreshControl
            refreshing={safeQuery.isFetching || chainQuery.isFetching}
            onRefresh={onRefresh}
            tintColor={Colors.palette.gold}
          />
        }
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>SafeVault</Text>
            <Text style={styles.subtitle}>BNB Safe Migration</Text>
          </View>
          <View style={styles.chainBadge}>
            <View style={[styles.chainDot, { backgroundColor: chain?.rpcConnected ? Colors.palette.green : Colors.palette.red }]} />
            <Text style={styles.chainText}>BSC</Text>
          </View>
        </View>

        <GradientCard style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={styles.heroLabel}>
              <MaterialCommunityIcons name="shield-check" size={16} color={Colors.palette.goldLight} />
              <Text style={styles.heroLabelText}>{activeSafe?.label ?? "Current Safe"}</Text>
            </View>
            <StatusBadge label="Active" variant="success" />
          </View>
          <Text style={styles.heroBalance}>{balanceFormatted} BNB</Text>
          <Text style={styles.heroAddress}>{truncatedAddr}</Text>
          <View style={styles.heroMeta}>
            <View style={styles.heroMetaItem}>
              <Feather name="users" size={14} color={Colors.palette.gray400} />
              <Text style={styles.heroMetaText}>{safe?.owners.length ?? "-"} owners</Text>
            </View>
            <View style={styles.heroMetaItem}>
              <Feather name="lock" size={14} color={Colors.palette.gray400} />
              <Text style={styles.heroMetaText}>{safe?.threshold ?? "-"} of {safe?.owners.length ?? "-"}</Text>
            </View>
            <View style={styles.heroMetaItem}>
              <Feather name="hash" size={14} color={Colors.palette.gray400} />
              <Text style={styles.heroMetaText}>Nonce {safe?.nonce ?? "-"}</Text>
            </View>
          </View>
          {safeQuery.isLoading && (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator color={Colors.palette.gold} />
            </View>
          )}
        </GradientCard>

        <View style={styles.metricsRow}>
          <MetricTile
            icon="box"
            label="Block"
            value={chain?.blockNumber ? chain.blockNumber.toLocaleString() : "--"}
            subtitle="Latest block"
            accentColor={Colors.palette.teal}
          />
          <MetricTile
            icon="zap"
            label="Gas"
            value={chain?.gasPriceGwei ? `${chain.gasPriceGwei} Gwei` : "--"}
            subtitle="Current price"
            accentColor={Colors.palette.gold}
          />
        </View>

        <Text style={styles.sectionTitle}>Quick Actions</Text>

        <Pressable
          onPress={() => handleNav("/safe-details")}
          style={({ pressed }) => [styles.actionCard, pressed && styles.actionCardPressed]}
        >
          <LinearGradient
            colors={["#1A2D52", "#0A1628"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.actionGradient}
          >
            <View style={styles.actionIconWrap}>
              <Feather name="shield" size={22} color={Colors.palette.gold} />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Safe Details</Text>
              <Text style={styles.actionDesc}>View owners, tokens & configuration</Text>
            </View>
            <Feather name="chevron-right" size={20} color={Colors.palette.gray400} />
          </LinearGradient>
        </Pressable>

        <Pressable
          onPress={() => handleNav("/migration")}
          style={({ pressed }) => [styles.actionCard, pressed && styles.actionCardPressed]}
        >
          <LinearGradient
            colors={["#1A2D52", "#0A1628"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.actionGradient}
          >
            <View style={[styles.actionIconWrap, { backgroundColor: Colors.palette.teal + "20" }]}>
              <Feather name="send" size={22} color={Colors.palette.teal} />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Migrate Safe</Text>
              <Text style={styles.actionDesc}>Clone owners & transfer funds</Text>
            </View>
            <Feather name="chevron-right" size={20} color={Colors.palette.gray400} />
          </LinearGradient>
        </Pressable>

        <Pressable
          onPress={() => handleNav("/verify")}
          style={({ pressed }) => [styles.actionCard, pressed && styles.actionCardPressed]}
        >
          <LinearGradient
            colors={["#1A2D52", "#0A1628"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.actionGradient}
          >
            <View style={[styles.actionIconWrap, { backgroundColor: Colors.palette.green + "20" }]}>
              <Feather name="check-circle" size={22} color={Colors.palette.green} />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Verify Migration</Text>
              <Text style={styles.actionDesc}>Compare old & new Safe configs</Text>
            </View>
            <Feather name="chevron-right" size={20} color={Colors.palette.gray400} />
          </LinearGradient>
        </Pressable>

        {safeQuery.isError && (
          <View style={styles.errorBanner}>
            <Feather name="alert-triangle" size={18} color={Colors.palette.red} />
            <Text style={styles.errorText}>
              Could not connect to BNB Smart Chain. Pull to refresh.
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  scrollContent: {
    padding: 20,
    gap: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  greeting: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    color: Colors.palette.gray900,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.gray500,
    marginTop: 2,
  },
  chainBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.palette.gray100,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  chainDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  chainText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.palette.gray700,
  },
  heroCard: {
    position: "relative" as const,
  },
  heroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  heroLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  heroLabelText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.goldLight,
  },
  heroBalance: {
    fontFamily: "Inter_700Bold",
    fontSize: 36,
    color: Colors.palette.white,
    marginBottom: 4,
  },
  heroAddress: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.gray400,
    marginBottom: 16,
  },
  heroMeta: {
    flexDirection: "row",
    gap: 16,
  },
  heroMetaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  heroMetaText: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.gray400,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(10,22,40,0.6)",
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  metricsRow: {
    flexDirection: "row",
    gap: 12,
  },
  sectionTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: Colors.palette.gray900,
    marginTop: 8,
  },
  actionCard: {
    borderRadius: 16,
    overflow: "hidden",
  },
  actionCardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  actionGradient: {
    flexDirection: "row",
    alignItems: "center",
    padding: 18,
    gap: 14,
  },
  actionIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.palette.gold + "20",
    alignItems: "center",
    justifyContent: "center",
  },
  actionContent: {
    flex: 1,
    gap: 2,
  },
  actionTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.palette.white,
  },
  actionDesc: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.gray400,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.palette.red + "10",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.palette.red + "20",
  },
  errorText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.red,
    flex: 1,
  },
});
