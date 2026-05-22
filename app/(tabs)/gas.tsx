import React, { useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  Platform,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { getApiUrl } from "@/lib/query-client";
import Colors from "@/constants/colors";
import { GradientCard } from "@/components/GradientCard";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeContext } from "@/contexts/SafeContext";
import { getChain } from "@/constants/chains";

interface ChainStatus {
  chain: string;
  chainId: number;
  blockNumber: number;
  gasPrice: string;
  gasPriceGwei: string;
  rpcConnected: boolean;
  symbol: string;
}

interface GasBlock {
  blockNumber: number;
  gasPrice: string;
  timestamp: number;
}

interface GasHistory {
  blocks: GasBlock[];
  latestBlock: number;
  averageGasPrice: string;
}

interface PriceResponse {
  prices: Record<string, { price: number; change24h: number }>;
  price: number;
}

const OPERATIONS = [
  { name: "Native Transfer", gas: 21000, icon: "send" as const },
  { name: "Safe Transaction", gas: 100000, icon: "shield" as const },
  { name: "Token Transfer", gas: 65000, icon: "repeat" as const },
  { name: "Safe Deployment", gas: 250000, icon: "plus-circle" as const },
];

function getBarColor(gwei: number): string {
  if (gwei < 3) return Colors.palette.green;
  if (gwei <= 5) return Colors.palette.gold;
  return Colors.palette.red;
}

function formatGwei(value: string | number): string {
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(num)) return "0.00";
  return num.toFixed(2);
}

function estimateUsd(gasUsed: number, gasPriceGwei: number, nativePrice: number): string {
  const price = nativePrice > 0 ? nativePrice : 600;
  const cost = gasUsed * gasPriceGwei * 1e-9 * price;
  if (cost < 0.001) return "<$0.01";
  return `$${cost.toFixed(4)}`;
}

function GasBar({ block, maxGas, index }: { block: GasBlock; maxGas: number; index: number }) {
  const gweiDisplay = parseFloat(block.gasPrice);
  const ratio = maxGas > 0 ? gweiDisplay / maxGas : 0;
  const barHeight = Math.max(6, ratio * 110);
  const color = getBarColor(gweiDisplay);
  const blockLabel = block.blockNumber.toString().slice(-4);

  return (
    <Animated.View entering={FadeInDown.delay(index * 40).springify()} style={styles.barContainer}>
      <Text style={styles.barValue}>{formatGwei(gweiDisplay)}</Text>
      <View style={[styles.bar, { height: barHeight, backgroundColor: color + "CC" }]}>
        <View style={[StyleSheet.absoluteFillObject, { backgroundColor: color, opacity: 0.3, borderRadius: 4 }]} />
      </View>
      <Text style={styles.barLabel}>…{blockLabel}</Text>
    </Animated.View>
  );
}

export default function GasScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const { activeSafe } = useSafeContext();
  const chainId = activeSafe?.chainId ?? 56;
  const chain = getChain(chainId);

  const statusQuery = useQuery<ChainStatus>({
    queryKey: ["/api/chain/status", chainId],
    queryFn: async () => {
      const res = await fetch(new URL(`/api/chain/status?chainId=${chainId}`, getApiUrl()).toString());
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    refetchInterval: 15000,
    staleTime: 10000,
  });

  const historyQuery = useQuery<GasHistory>({
    queryKey: ["/api/chain/gas-history", chainId],
    queryFn: async () => {
      const res = await fetch(new URL(`/api/chain/gas-history?chainId=${chainId}`, getApiUrl()).toString());
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    refetchInterval: 15000,
    staleTime: 10000,
  });

  const priceQuery = useQuery<PriceResponse>({
    queryKey: ["/api/chain/bnb-price"],
    queryFn: async () => {
      const res = await fetch(new URL("/api/chain/bnb-price", getApiUrl()).toString());
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    staleTime: 60000,
  });

  const onRefresh = useCallback(async () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Promise.all([statusQuery.refetch(), historyQuery.refetch(), priceQuery.refetch()]);
  }, [statusQuery, historyQuery, priceQuery]);

  const isRefreshing = statusQuery.isFetching || historyQuery.isFetching;
  const status = statusQuery.data;
  const history = historyQuery.data;
  const nativePrice = priceQuery.data?.prices?.[chain.symbol]?.price ?? priceQuery.data?.price ?? 0;
  const gasPriceGwei = status?.gasPriceGwei ? parseFloat(status.gasPriceGwei) : 0;

  const blocks = history?.blocks?.slice(-10) ?? [];
  const maxGas = blocks.reduce((max, b) => Math.max(max, parseFloat(b.gasPrice)), 0);
  const avgGas = history?.averageGasPrice ? parseFloat(history.averageGasPrice) : 0;

  const gasLevel = gasPriceGwei < 3 ? { label: "Low", color: Colors.palette.green } :
    gasPriceGwei <= 5 ? { label: "Normal", color: Colors.palette.gold } :
    { label: "High", color: Colors.palette.red };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + webTopInset }]}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={!!isRefreshing}
            onRefresh={onRefresh}
            tintColor={Colors.palette.gold}
          />
        }
      >
        <Animated.View entering={FadeInDown.delay(0).duration(400)}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.screenTitle}>Gas Tracker</Text>
              <View style={[styles.chainTag, { borderColor: chain.color + "40", backgroundColor: chain.color + "10" }]}>
                <View style={[styles.chainDot, { backgroundColor: chain.color }]} />
                <Text style={[styles.chainTagText, { color: chain.color }]}>{chain.name}</Text>
              </View>
            </View>
            <View style={styles.liveChip}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>15s</Text>
            </View>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(80).duration(400)}>
          <GradientCard style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={styles.heroIconWrap}>
                <Feather name="zap" size={20} color={Colors.palette.gold} />
              </View>
              <View style={[styles.levelBadge, { backgroundColor: gasLevel.color + "18" }]}>
                <View style={[styles.levelDot, { backgroundColor: gasLevel.color }]} />
                <Text style={[styles.levelText, { color: gasLevel.color }]}>{gasLevel.label}</Text>
              </View>
            </View>

            {statusQuery.isLoading ? (
              <ActivityIndicator color={Colors.palette.gold} size="large" style={{ marginVertical: 28 }} />
            ) : (
              <>
                <View style={styles.gasCenterRow}>
                  <Text style={styles.heroGasValue}>{formatGwei(gasPriceGwei)}</Text>
                  <Text style={styles.heroGasUnit}>Gwei</Text>
                </View>
                <View style={styles.heroDivider} />
                <View style={styles.heroFooter}>
                  <View style={styles.heroFooterItem}>
                    <Feather name="box" size={13} color={Colors.dark.textSub} />
                    <Text style={styles.heroFooterText}>Block #{status?.blockNumber?.toLocaleString() ?? "—"}</Text>
                  </View>
                  <View style={styles.heroFooterItem}>
                    <View style={[styles.rpcDot, { backgroundColor: status?.rpcConnected ? Colors.palette.green : Colors.palette.red }]} />
                    <Text style={styles.heroFooterText}>{status?.rpcConnected ? "Connected" : "Offline"}</Text>
                  </View>
                </View>
              </>
            )}
          </GradientCard>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(160).duration(400)}>
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Feather name="bar-chart-2" size={16} color={Colors.dark.textSub} />
              <Text style={styles.cardTitle}>Gas History</Text>
              <Text style={styles.cardSubtitle}>Last {blocks.length} blocks</Text>
            </View>

            {historyQuery.isLoading ? (
              <ActivityIndicator color={Colors.palette.gold} style={{ marginVertical: 28 }} />
            ) : blocks.length === 0 ? (
              <Text style={styles.emptyText}>No block data available</Text>
            ) : (
              <>
                <View style={styles.chartBars}>
                  {blocks.map((block, i) => (
                    <GasBar key={block.blockNumber} block={block} maxGas={maxGas} index={i} />
                  ))}
                </View>
                <View style={styles.chartLegend}>
                  {[
                    { label: "<3", color: Colors.palette.green },
                    { label: "3–5", color: Colors.palette.gold },
                    { label: ">5", color: Colors.palette.red },
                  ].map(item => (
                    <View key={item.label} style={styles.legendItem}>
                      <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                      <Text style={styles.legendText}>{item.label} Gwei</Text>
                    </View>
                  ))}
                </View>
              </>
            )}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(240).duration(400)}>
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Feather name="dollar-sign" size={16} color={Colors.dark.textSub} />
              <Text style={styles.cardTitle}>Cost Estimates</Text>
            </View>
            <Text style={styles.estimateNote}>
              At {formatGwei(gasPriceGwei)} Gwei · {chain.symbol} @ ${nativePrice > 0 ? nativePrice.toLocaleString("en-US", { maximumFractionDigits: 0 }) : "…"}
            </Text>

            {OPERATIONS.map((op, i) => {
              const usd = estimateUsd(op.gas, gasPriceGwei, nativePrice);
              const nativeCost = (op.gas * gasPriceGwei * 1e-9).toFixed(6);
              return (
                <View key={op.name} style={[styles.opRow, i < OPERATIONS.length - 1 && styles.opRowBorder]}>
                  <View style={styles.opIconWrap}>
                    <Feather name={op.icon} size={16} color={Colors.palette.teal} />
                  </View>
                  <View style={styles.opInfo}>
                    <Text style={styles.opName}>{op.name}</Text>
                    <Text style={styles.opGas}>{op.gas.toLocaleString()} gas</Text>
                  </View>
                  <View style={styles.opCost}>
                    <Text style={styles.opUsd}>{usd}</Text>
                    <Text style={styles.opNative}>{nativeCost} {chain.symbol}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(320).duration(400)}>
          <View style={styles.statsGrid}>
            {[
              { label: "Avg Gas (10 blocks)", value: `${formatGwei(avgGas)} Gwei` },
              { label: "Chain ID", value: String(chainId) },
              { label: "Network", value: chain.name },
              { label: "Native Token", value: chain.symbol },
            ].map(stat => (
              <View key={stat.label} style={styles.statItem}>
                <Text style={styles.statLabel}>{stat.label}</Text>
                <Text style={styles.statValue}>{stat.value}</Text>
              </View>
            ))}
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.dark.bg },
  scrollContent: { paddingHorizontal: 20, paddingTop: 8, gap: 16 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 },
  screenTitle: { fontFamily: "Inter_700Bold", fontSize: 28, color: Colors.dark.text, marginBottom: 6 },
  chainTag: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, borderWidth: 1,
    alignSelf: "flex-start",
  },
  chainDot: { width: 6, height: 6, borderRadius: 3 },
  chainTagText: { fontFamily: "Inter_600SemiBold", fontSize: 11 },
  liveChip: {
    flexDirection: "row", alignItems: "center", gap: 5,
    backgroundColor: Colors.palette.green + "12",
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16,
    borderWidth: 1, borderColor: Colors.palette.green + "25",
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: Colors.palette.green },
  liveText: { fontFamily: "Inter_600SemiBold", fontSize: 12, color: Colors.palette.green },
  heroCard: { paddingVertical: 22, paddingHorizontal: 22 },
  heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  heroIconWrap: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: Colors.palette.gold + "18", alignItems: "center", justifyContent: "center",
  },
  levelBadge: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12,
  },
  levelDot: { width: 6, height: 6, borderRadius: 3 },
  levelText: { fontFamily: "Inter_600SemiBold", fontSize: 12 },
  gasCenterRow: { flexDirection: "row", alignItems: "flex-end", gap: 8, justifyContent: "center", marginBottom: 8 },
  heroGasValue: { fontFamily: "Inter_700Bold", fontSize: 56, color: Colors.palette.white, lineHeight: 64 },
  heroGasUnit: { fontFamily: "Inter_600SemiBold", fontSize: 20, color: Colors.palette.gold, marginBottom: 8 },
  heroDivider: { height: 1, backgroundColor: Colors.dark.divider, marginVertical: 14 },
  heroFooter: { flexDirection: "row", justifyContent: "space-between" },
  heroFooterItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  heroFooterText: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.dark.textSub },
  rpcDot: { width: 7, height: 7, borderRadius: 4 },
  card: {
    backgroundColor: Colors.dark.surface, borderRadius: 20, padding: 18,
    borderWidth: 1, borderColor: Colors.dark.border,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  cardTitle: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.dark.text, flex: 1 },
  cardSubtitle: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.dark.textMuted },
  emptyText: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.dark.textMuted, textAlign: "center", paddingVertical: 20 },
  chartBars: {
    flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between",
    height: 150, paddingTop: 16,
  },
  barContainer: { flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 4 },
  barValue: { fontFamily: "Inter_500Medium", fontSize: 8, color: Colors.dark.textMuted },
  bar: { width: "60%", minWidth: 10, borderRadius: 4 },
  barLabel: { fontFamily: "Inter_400Regular", fontSize: 8, color: Colors.dark.textMuted },
  chartLegend: {
    flexDirection: "row", justifyContent: "center", gap: 14,
    marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: Colors.dark.divider,
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  legendText: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.dark.textSub },
  estimateNote: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.dark.textSub, marginBottom: 12, marginTop: -4 },
  opRow: { flexDirection: "row", alignItems: "center", paddingVertical: 13, gap: 12 },
  opRowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.dark.divider },
  opIconWrap: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: Colors.palette.teal + "12", alignItems: "center", justifyContent: "center",
  },
  opInfo: { flex: 1 },
  opName: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.dark.text },
  opGas: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.dark.textMuted, marginTop: 2 },
  opCost: { alignItems: "flex-end" },
  opUsd: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.dark.text },
  opNative: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.dark.textSub, marginTop: 2 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  statItem: {
    width: "47.5%", backgroundColor: Colors.dark.surface,
    borderRadius: 14, padding: 14, borderWidth: 1, borderColor: Colors.dark.border,
  },
  statLabel: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.dark.textMuted, marginBottom: 6 },
  statValue: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.dark.text },
});
