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

interface ChainStatus {
  chain: string;
  chainId: number;
  blockNumber: number;
  gasPrice: string;
  gasPriceGwei: string;
  rpcConnected: boolean;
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

const OPERATIONS = [
  { name: "BNB Transfer", gas: 21000, icon: "send" as const },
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

function estimateUsd(gasUsed: number, gasPriceGwei: number, bnbPrice: number): string {
  const price = bnbPrice > 0 ? bnbPrice : 600;
  const cost = gasUsed * gasPriceGwei * 1e-9 * price;
  if (cost < 0.01) return "<$0.01";
  return `$${cost.toFixed(4)}`;
}

function GasBar({ block, maxGas, index }: { block: GasBlock; maxGas: number; index: number }) {
  const gweiDisplay = parseFloat(block.gasPrice);
  const ratio = maxGas > 0 ? gweiDisplay / maxGas : 0;
  const barHeight = Math.max(8, ratio * 120);
  const color = getBarColor(gweiDisplay);
  const blockLabel = block.blockNumber.toString().slice(-4);

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 50).springify()}
      style={styles.barContainer}
    >
      <Text style={styles.barValue}>{formatGwei(gweiDisplay)}</Text>
      <View style={[styles.bar, { height: barHeight, backgroundColor: color }]} />
      <Text style={styles.barLabel}>…{blockLabel}</Text>
    </Animated.View>
  );
}

export default function GasScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const pulseRef = useRef(true);

  const statusQuery = useQuery<ChainStatus>({
    queryKey: ["/api/chain/status"],
    queryFn: async () => {
      const base = getApiUrl();
      const url = new URL("/api/chain/status", base);
      const res = await fetch(url.toString());
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    refetchInterval: 15000,
    staleTime: 10000,
  });

  const historyQuery = useQuery<GasHistory>({
    queryKey: ["/api/chain/gas-history"],
    queryFn: async () => {
      const base = getApiUrl();
      const url = new URL("/api/chain/gas-history", base);
      const res = await fetch(url.toString());
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    refetchInterval: 15000,
    staleTime: 10000,
  });

  const priceQuery = useQuery<{ price: number; change24h: number }>({
    queryKey: ["/api/chain/bnb-price"],
    queryFn: async () => {
      const base = getApiUrl();
      const url = new URL("/api/chain/bnb-price", base);
      const res = await fetch(url.toString());
      if (!res.ok) throw new Error("Failed to fetch");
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
  const bnbPrice = priceQuery.data?.price ?? 0;

  const gasPriceGwei = status?.gasPriceGwei ? parseFloat(status.gasPriceGwei) : 0;

  const blocks = history?.blocks?.slice(-10) ?? [];
  const maxGas = blocks.reduce((max, b) => Math.max(max, parseFloat(b.gasPrice)), 0);

  const avgGas = history?.averageGasPrice ? parseFloat(history.averageGasPrice) : 0;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + webTopInset }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={!!isRefreshing} onRefresh={onRefresh} />
        }
      >
        <Animated.View entering={FadeInDown.delay(100).springify()}>
          <View style={styles.headerRow}>
            <Text style={styles.screenTitle}>Gas Tracker</Text>
            <View style={styles.liveIndicator}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>Live</Text>
            </View>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(200).springify()}>
          <GradientCard style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={styles.heroIconWrap}>
                <Feather name="zap" size={22} color={Colors.palette.gold} />
              </View>
              <View style={styles.refreshBadge}>
                <Feather name="refresh-cw" size={12} color={Colors.palette.gray400} />
                <Text style={styles.refreshText}>15s</Text>
              </View>
            </View>

            {statusQuery.isLoading ? (
              <ActivityIndicator color={Colors.palette.gold} size="large" style={{ marginVertical: 20 }} />
            ) : (
              <>
                <Text style={styles.heroGasValue}>
                  {formatGwei(gasPriceGwei)}
                </Text>
                <Text style={styles.heroGasUnit}>Gwei</Text>
                <View style={styles.heroDivider} />
                <View style={styles.heroFooter}>
                  <View style={styles.heroFooterItem}>
                    <Feather name="globe" size={14} color={Colors.palette.gray400} />
                    <Text style={styles.heroFooterText}>BSC Network</Text>
                  </View>
                  <View style={styles.heroFooterItem}>
                    <View style={[styles.statusDot, { backgroundColor: status?.rpcConnected ? Colors.palette.green : Colors.palette.red }]} />
                    <Text style={styles.heroFooterText}>
                      {status?.rpcConnected ? "Connected" : "Disconnected"}
                    </Text>
                  </View>
                </View>
              </>
            )}
          </GradientCard>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(300).springify()}>
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Feather name="bar-chart-2" size={18} color={Colors.palette.navy} />
              <Text style={styles.sectionTitle}>Gas History</Text>
              <Text style={styles.sectionSubtitle}>Last {blocks.length} blocks</Text>
            </View>

            {historyQuery.isLoading ? (
              <ActivityIndicator color={Colors.palette.gold} style={{ marginVertical: 30 }} />
            ) : blocks.length === 0 ? (
              <Text style={styles.emptyText}>No block data available</Text>
            ) : (
              <View style={styles.chartArea}>
                <View style={styles.chartBars}>
                  {blocks.map((block, i) => (
                    <GasBar key={block.blockNumber} block={block} maxGas={maxGas} index={i} />
                  ))}
                </View>
                <View style={styles.chartLegend}>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: Colors.palette.green }]} />
                    <Text style={styles.legendText}>&lt;3 Gwei</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: Colors.palette.gold }]} />
                    <Text style={styles.legendText}>3-5 Gwei</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: Colors.palette.red }]} />
                    <Text style={styles.legendText}>&gt;5 Gwei</Text>
                  </View>
                </View>
              </View>
            )}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(400).springify()}>
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Feather name="dollar-sign" size={18} color={Colors.palette.navy} />
              <Text style={styles.sectionTitle}>Operation Estimates</Text>
            </View>
            <Text style={styles.estimateNote}>
              Based on current gas price · BNB @ ${bnbPrice > 0 ? bnbPrice.toLocaleString("en-US", { maximumFractionDigits: 0 }) : "…"}
            </Text>

            {OPERATIONS.map((op, i) => {
              const usd = estimateUsd(op.gas, gasPriceGwei, bnbPrice);
              const bnbCost = (op.gas * gasPriceGwei * 1e-9).toFixed(6);
              return (
                <View key={op.name} style={[styles.opRow, i < OPERATIONS.length - 1 && styles.opRowBorder]}>
                  <View style={styles.opIconWrap}>
                    <Feather name={op.icon} size={18} color={Colors.palette.teal} />
                  </View>
                  <View style={styles.opInfo}>
                    <Text style={styles.opName}>{op.name}</Text>
                    <Text style={styles.opGas}>{op.gas.toLocaleString()} gas</Text>
                  </View>
                  <View style={styles.opCost}>
                    <Text style={styles.opUsd}>{usd}</Text>
                    <Text style={styles.opBnb}>{bnbCost} BNB</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(500).springify()}>
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Feather name="activity" size={18} color={Colors.palette.navy} />
              <Text style={styles.sectionTitle}>Network Stats</Text>
            </View>

            <View style={styles.statsGrid}>
              <View style={styles.statItem}>
                <Text style={styles.statLabel}>Latest Block</Text>
                <Text style={styles.statValue}>
                  #{status?.blockNumber?.toLocaleString() ?? "—"}
                </Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statLabel}>RPC Status</Text>
                <View style={styles.statStatusRow}>
                  <View style={[styles.statusDotSmall, { backgroundColor: status?.rpcConnected ? Colors.palette.green : Colors.palette.red }]} />
                  <Text style={[styles.statValue, { color: status?.rpcConnected ? Colors.palette.green : Colors.palette.red }]}>
                    {status?.rpcConnected ? "Online" : "Offline"}
                  </Text>
                </View>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statLabel}>Avg Gas Price</Text>
                <Text style={styles.statValue}>{formatGwei(avgGas)} Gwei</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statLabel}>Chain ID</Text>
                <Text style={styles.statValue}>{status?.chainId ?? "—"}</Text>
              </View>
            </View>
          </View>
        </Animated.View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    marginTop: 8,
  },
  screenTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    color: Colors.palette.gray900,
  },
  liveIndicator: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(34,197,94,0.1)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 6,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.palette.green,
  },
  liveText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.palette.green,
  },
  heroCard: {
    marginBottom: 16,
    paddingVertical: 24,
    paddingHorizontal: 24,
  },
  heroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  heroIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(232,168,56,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  refreshBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  refreshText: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.palette.gray400,
  },
  heroGasValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 52,
    color: Colors.palette.white,
    textAlign: "center",
  },
  heroGasUnit: {
    fontFamily: "Inter_500Medium",
    fontSize: 18,
    color: Colors.palette.gold,
    textAlign: "center",
    marginTop: -4,
    marginBottom: 16,
  },
  heroDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.08)",
    marginBottom: 14,
  },
  heroFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  heroFooterItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  heroFooterText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.gray400,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  sectionCard: {
    backgroundColor: Colors.light.surface,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
  },
  sectionTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.palette.gray900,
    flex: 1,
  },
  sectionSubtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.gray400,
  },
  emptyText: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.gray400,
    textAlign: "center",
    paddingVertical: 20,
  },
  chartArea: {
    marginTop: 4,
  },
  chartBars: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: 160,
    paddingTop: 20,
  },
  barContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 4,
  },
  barValue: {
    fontFamily: "Inter_500Medium",
    fontSize: 9,
    color: Colors.palette.gray500,
  },
  bar: {
    width: "60%",
    minWidth: 12,
    borderRadius: 4,
  },
  barLabel: {
    fontFamily: "Inter_400Regular",
    fontSize: 8,
    color: Colors.palette.gray400,
    marginTop: 2,
  },
  chartLegend: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 16,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.palette.gray100,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.palette.gray500,
  },
  estimateNote: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.gray400,
    marginBottom: 14,
    marginTop: -8,
  },
  opRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    gap: 12,
  },
  opRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.palette.gray100,
  },
  opIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: "rgba(45,212,191,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  opInfo: {
    flex: 1,
  },
  opName: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.gray900,
  },
  opGas: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.gray400,
    marginTop: 2,
  },
  opCost: {
    alignItems: "flex-end",
  },
  opUsd: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.gray900,
  },
  opBnb: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.gray400,
    marginTop: 2,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  statItem: {
    width: "47%",
    backgroundColor: Colors.palette.gray100,
    borderRadius: 12,
    padding: 14,
  },
  statLabel: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.gray500,
    marginBottom: 6,
  },
  statValue: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.gray900,
  },
  statStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statusDotSmall: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
