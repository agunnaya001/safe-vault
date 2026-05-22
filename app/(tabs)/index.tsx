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
import Animated, { FadeInDown, FadeInRight } from "react-native-reanimated";
import Colors from "@/constants/colors";
import { GradientCard } from "@/components/GradientCard";
import { StatusBadge } from "@/components/StatusBadge";
import { MetricTile } from "@/components/MetricTile";
import { getApiUrl } from "@/lib/query-client";
import { useSafeContext } from "@/contexts/SafeContext";
import { getChain } from "@/constants/chains";

interface SafeInfo {
  address: string;
  owners: string[];
  threshold: number;
  balance: string;
  nonce: number;
  chain: string;
  chainId: number;
  symbol: string;
}

interface ChainStatus {
  chain: string;
  chainId: number;
  blockNumber: number;
  gasPriceGwei: string;
  rpcConnected: boolean;
}

const QUICK_ACTIONS = [
  { icon: "shield" as const, title: "Safe Details", desc: "Owners, tokens & config", route: "/safe-details", color: Colors.palette.gold },
  { icon: "send" as const, title: "Migrate Safe", desc: "Clone & transfer to new Safe", route: "/migration", color: Colors.palette.teal },
  { icon: "check-circle" as const, title: "Verify Migration", desc: "Compare old & new Safe", route: "/verify", color: Colors.palette.green },
];

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const { activeSafe } = useSafeContext();

  const safeAddress = activeSafe?.address ?? "";
  const chainId = activeSafe?.chainId ?? 56;
  const chain = getChain(chainId);
  const truncatedAddr = safeAddress ? `${safeAddress.slice(0, 6)}...${safeAddress.slice(-4)}` : "";

  const safeQuery = useQuery<SafeInfo>({
    queryKey: ["/api/safe/info", safeAddress, chainId],
    queryFn: async () => {
      const base = getApiUrl();
      const url = new URL(`/api/safe/info?address=${safeAddress}&chainId=${chainId}`, base);
      const res = await fetch(url.toString());
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: !!safeAddress,
    retry: 2,
    staleTime: 30000,
  });

  const chainQuery = useQuery<ChainStatus>({
    queryKey: ["/api/chain/status", chainId],
    queryFn: async () => {
      const base = getApiUrl();
      const url = new URL(`/api/chain/status?chainId=${chainId}`, base);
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
  }, [safeQuery, chainQuery]);

  const handleNav = (route: string) => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(route as any);
  };

  const safe = safeQuery.data;
  const status = chainQuery.data;
  const balanceFormatted = safe ? parseFloat(safe.balance).toFixed(4) : "—";

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
        refreshControl={
          <RefreshControl
            refreshing={safeQuery.isFetching || chainQuery.isFetching}
            onRefresh={onRefresh}
            tintColor={Colors.palette.gold}
          />
        }
      >
        {/* Header / Logo */}
        <Animated.View entering={FadeInDown.delay(0).duration(500)} style={styles.header}>
          <View style={styles.logoRow}>
            <View style={styles.logoIcon}>
              <MaterialCommunityIcons name="shield-crown" size={22} color={Colors.palette.gold} />
            </View>
            <View>
              <Text style={styles.logoName}>SafeVault</Text>
              <Text style={styles.logoTagline}>Multi-Chain Safe Manager</Text>
            </View>
          </View>
          <Pressable
            onPress={() => handleNav("/(tabs)/settings")}
            style={[styles.chainBadge, { borderColor: chain.color + "40" }]}
          >
            <View style={[styles.chainDot, { backgroundColor: status?.rpcConnected ? Colors.palette.green : Colors.palette.red }]} />
            <Text style={[styles.chainText, { color: chain.color }]}>{chain.shortName}</Text>
          </Pressable>
        </Animated.View>

        {/* Hero Safe Card */}
        <Animated.View entering={FadeInDown.delay(80).duration(500)}>
          <GradientCard style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={styles.heroLabelRow}>
                <MaterialCommunityIcons name="shield-check" size={14} color={Colors.palette.goldLight} />
                <Text style={styles.heroLabelText}>{activeSafe?.label ?? "Current Safe"}</Text>
              </View>
              <StatusBadge label="Active" variant="success" />
            </View>

            <View style={styles.heroBalanceRow}>
              <Text style={styles.heroBalance}>{balanceFormatted}</Text>
              <Text style={styles.heroSymbol}>{chain.symbol}</Text>
            </View>
            <Text style={styles.heroAddress}>{truncatedAddr || "No Safe selected"}</Text>

            <View style={styles.heroChainStrip}>
              <View style={[styles.chainTag, { backgroundColor: chain.color + "20", borderColor: chain.color + "30" }]}>
                <View style={[styles.chainTagDot, { backgroundColor: chain.color }]} />
                <Text style={[styles.chainTagText, { color: chain.color }]}>{chain.name}</Text>
              </View>
              <View style={styles.heroMeta}>
                <View style={styles.heroMetaItem}>
                  <Feather name="users" size={12} color={Colors.dark.textSub} />
                  <Text style={styles.heroMetaText}>{safe?.owners.length ?? "—"} owners</Text>
                </View>
                <View style={styles.heroMetaItem}>
                  <Feather name="lock" size={12} color={Colors.dark.textSub} />
                  <Text style={styles.heroMetaText}>{safe?.threshold ?? "—"}/{safe?.owners.length ?? "—"}</Text>
                </View>
                <View style={styles.heroMetaItem}>
                  <Feather name="hash" size={12} color={Colors.dark.textSub} />
                  <Text style={styles.heroMetaText}>#{safe?.nonce ?? "—"}</Text>
                </View>
              </View>
            </View>

            {safeQuery.isLoading && (
              <View style={styles.loadingOverlay}>
                <ActivityIndicator color={Colors.palette.gold} />
              </View>
            )}
          </GradientCard>
        </Animated.View>

        {/* Metrics Row */}
        <Animated.View entering={FadeInDown.delay(160).duration(500)} style={styles.metricsRow}>
          <MetricTile
            icon="box"
            label="Block"
            value={status?.blockNumber ? `#${(status.blockNumber % 1000000).toLocaleString()}` : "—"}
            subtitle="Latest"
            accentColor={Colors.palette.teal}
          />
          <MetricTile
            icon="zap"
            label="Gas"
            value={status?.gasPriceGwei ? `${status.gasPriceGwei}` : "—"}
            subtitle="Gwei"
            accentColor={Colors.palette.gold}
          />
        </Animated.View>

        {/* Supported Chains strip */}
        <Animated.View entering={FadeInDown.delay(220).duration(500)}>
          <Text style={styles.sectionTitle}>Supported Networks</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chainsScroll}
          >
            {[
              { id: 56, name: "BNB Chain", color: "#F0B90B", short: "BSC" },
              { id: 1, name: "Ethereum", color: "#627EEA", short: "ETH" },
              { id: 137, name: "Polygon", color: "#8247E5", short: "POL" },
              { id: 42161, name: "Arbitrum", color: "#28A0F0", short: "ARB" },
              { id: 10, name: "Optimism", color: "#FF0420", short: "OP" },
              { id: 8453, name: "Base", color: "#0052FF", short: "BASE" },
            ].map(c => (
              <View
                key={c.id}
                style={[
                  styles.chainPill,
                  chainId === c.id && { borderColor: c.color + "60", backgroundColor: c.color + "12" },
                ]}
              >
                <View style={[styles.chainPillDot, { backgroundColor: c.color }]} />
                <Text style={[styles.chainPillText, chainId === c.id && { color: c.color }]}>{c.short}</Text>
                {chainId === c.id && (
                  <View style={[styles.activeIndicator, { backgroundColor: c.color }]} />
                )}
              </View>
            ))}
          </ScrollView>
        </Animated.View>

        {/* Quick Actions */}
        <Animated.View entering={FadeInDown.delay(300).duration(500)}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionsGrid}>
            {QUICK_ACTIONS.map((action, i) => (
              <Animated.View key={action.route} entering={FadeInRight.delay(300 + i * 60).duration(400)} style={styles.actionWrap}>
                <Pressable
                  onPress={() => handleNav(action.route)}
                  style={({ pressed }) => [styles.actionCard, pressed && styles.actionCardPressed]}
                >
                  <View style={[styles.actionIconWrap, { backgroundColor: action.color + "18" }]}>
                    <Feather name={action.icon} size={20} color={action.color} />
                  </View>
                  <Text style={styles.actionTitle}>{action.title}</Text>
                  <Text style={styles.actionDesc}>{action.desc}</Text>
                  <Feather name="arrow-right" size={14} color={Colors.dark.textMuted} style={{ marginTop: "auto" }} />
                </Pressable>
              </Animated.View>
            ))}
          </View>
        </Animated.View>

        {safeQuery.isError && (
          <View style={styles.errorBanner}>
            <Feather name="alert-triangle" size={16} color={Colors.palette.red} />
            <Text style={styles.errorText}>Could not connect to {chain.name} RPC. Pull to refresh.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.bg },
  scrollContent: { padding: 20, gap: 16 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.palette.gold + "18",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.palette.gold + "30",
  },
  logoName: {
    fontFamily: "Inter_700Bold",
    fontSize: 22,
    color: Colors.dark.text,
    letterSpacing: -0.3,
  },
  logoTagline: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.dark.textSub,
    marginTop: 1,
  },
  chainBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.dark.surface,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    gap: 6,
    borderWidth: 1,
  },
  chainDot: { width: 7, height: 7, borderRadius: 4 },
  chainText: { fontFamily: "Inter_600SemiBold", fontSize: 12 },
  heroCard: { position: "relative" as const },
  heroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  heroLabelRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  heroLabelText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.goldLight,
  },
  heroBalanceRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    marginBottom: 4,
  },
  heroBalance: {
    fontFamily: "Inter_700Bold",
    fontSize: 42,
    color: Colors.palette.white,
    lineHeight: 50,
  },
  heroSymbol: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 18,
    color: Colors.palette.goldLight,
    marginBottom: 6,
  },
  heroAddress: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.dark.textSub,
    marginBottom: 16,
    letterSpacing: 0.4,
  },
  heroChainStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.08)",
    paddingTop: 12,
  },
  chainTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  chainTagDot: { width: 6, height: 6, borderRadius: 3 },
  chainTagText: { fontFamily: "Inter_600SemiBold", fontSize: 11 },
  heroMeta: { flexDirection: "row", gap: 12 },
  heroMetaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  heroMetaText: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.dark.textSub,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(6,16,30,0.7)",
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  metricsRow: { flexDirection: "row", gap: 12 },
  sectionTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.dark.textSub,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginBottom: 12,
  },
  chainsScroll: { gap: 8, paddingRight: 4 },
  chainPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  chainPillDot: { width: 6, height: 6, borderRadius: 3 },
  chainPillText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.dark.textSub,
  },
  activeIndicator: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginLeft: 2,
  },
  actionsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  actionWrap: { width: "47.5%" },
  actionCard: {
    backgroundColor: Colors.dark.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    gap: 8,
    minHeight: 140,
  },
  actionCardPressed: { opacity: 0.75, transform: [{ scale: 0.97 }] },
  actionIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  actionTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.dark.text,
  },
  actionDesc: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.dark.textSub,
    lineHeight: 17,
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
