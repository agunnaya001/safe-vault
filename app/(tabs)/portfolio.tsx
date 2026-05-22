import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Platform,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { useSafeContext } from "@/contexts/SafeContext";
import { getApiUrl } from "@/lib/query-client";
import Colors from "@/constants/colors";
import { GradientCard } from "@/components/GradientCard";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown } from "react-native-reanimated";
import { getChain } from "@/constants/chains";

interface TokenData {
  address: string;
  symbol: string;
  balance: string;
  decimals: number;
  hasBalance: boolean;
}

interface SafeInfo {
  balance: string;
  owners: string[];
  threshold: number;
  nonce: number;
  symbol?: string;
}

interface PriceResponse {
  prices: {
    BNB: { price: number; change24h: number };
    ETH: { price: number; change24h: number };
    POL: { price: number; change24h: number };
  };
  price: number;
  change24h: number;
}

const STABLECOINS = ["USDT", "USDC", "BUSD", "DAI", "FDUSD"];

const TOKEN_COLORS: Record<string, string> = {
  BNB: Colors.palette.gold,
  ETH: "#627EEA",
  POL: "#8247E5",
  USDT: "#26A17B",
  USDC: "#2775CA",
  BUSD: "#F0B90B",
  DAI: "#F5AC37",
  FDUSD: "#00D395",
  BTCB: "#F7931A",
  WBTC: "#F7931A",
  WBNB: Colors.palette.goldLight,
};

function getTokenColor(symbol: string): string {
  return TOKEN_COLORS[symbol] || Colors.palette.teal;
}

function formatBalance(balance: string, decimals: number): number {
  const raw = parseFloat(balance);
  return isNaN(raw) ? 0 : raw;
}

function formatUsd(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (value >= 1) return `$${value.toFixed(2)}`;
  if (value > 0) return `$${value.toFixed(4)}`;
  return "$0.00";
}

function formatTokenBalance(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return val.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  if (val >= 1) return val.toFixed(4);
  if (val > 0) return val.toFixed(6);
  return "0";
}

function TokenCard({ symbol, balance, usdValue, index }: { symbol: string; balance: number; usdValue: number | null; index: number }) {
  const color = getTokenColor(symbol);
  return (
    <Animated.View entering={FadeInDown.delay(index * 70).duration(350)} style={styles.tokenCard}>
      <View style={[styles.tokenIcon, { backgroundColor: color + "18" }]}>
        <MaterialCommunityIcons
          name={symbol === "BNB" || symbol === "WBNB" ? "currency-btc" : "circle-multiple"}
          size={20}
          color={color}
        />
      </View>
      <View style={styles.tokenInfo}>
        <Text style={styles.tokenSymbol}>{symbol}</Text>
        <Text style={styles.tokenBalance}>{formatTokenBalance(balance)}</Text>
      </View>
      <View style={styles.tokenRight}>
        {usdValue !== null ? (
          <Text style={styles.tokenUsd}>{formatUsd(usdValue)}</Text>
        ) : (
          <Text style={styles.tokenUsdNA}>—</Text>
        )}
      </View>
    </Animated.View>
  );
}

export default function PortfolioScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const { activeSafe } = useSafeContext();
  const safeAddress = activeSafe?.address || "";
  const chainId = activeSafe?.chainId ?? 56;
  const chain = getChain(chainId);
  const [refreshing, setRefreshing] = useState(false);

  const priceQuery = useQuery<PriceResponse>({
    queryKey: ["/api/chain/bnb-price"],
    queryFn: async () => {
      const base = getApiUrl();
      const res = await fetch(new URL("/api/chain/bnb-price", base).toString());
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    staleTime: 60000,
  });

  const safeInfoQuery = useQuery<SafeInfo>({
    queryKey: ["/api/safe/info", safeAddress, chainId],
    queryFn: async () => {
      const base = getApiUrl();
      const res = await fetch(new URL(`/api/safe/info?address=${safeAddress}&chainId=${chainId}`, base).toString());
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: !!safeAddress,
    staleTime: 60000,
  });

  const tokensQuery = useQuery<{ tokens: TokenData[]; allTokens: TokenData[] }>({
    queryKey: ["/api/safe/tokens", safeAddress, chainId],
    queryFn: async () => {
      const base = getApiUrl();
      const res = await fetch(new URL(`/api/safe/tokens?address=${safeAddress}&chainId=${chainId}`, base).toString());
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: !!safeAddress,
    staleTime: 60000,
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Promise.all([priceQuery.refetch(), safeInfoQuery.refetch(), tokensQuery.refetch()]);
    setRefreshing(false);
  }, [priceQuery, safeInfoQuery, tokensQuery]);

  const prices = priceQuery.data?.prices;
  const nativeSymbol = chain.symbol;
  const nativePrice = prices?.[nativeSymbol as keyof typeof prices]?.price ?? prices?.BNB?.price ?? 0;
  const nativeChange = prices?.[nativeSymbol as keyof typeof prices]?.change24h ?? prices?.BNB?.change24h ?? 0;

  const nativeBalance = parseFloat(safeInfoQuery.data?.balance ?? "0");
  const nativeUsd = nativeBalance * nativePrice;

  const tokensWithBalance = tokensQuery.data?.tokens ?? [];

  const tokenAllocations: { symbol: string; balance: number; usdValue: number | null; color: string }[] = [];

  if (nativeBalance > 0) {
    tokenAllocations.push({ symbol: nativeSymbol, balance: nativeBalance, usdValue: nativeUsd, color: getTokenColor(nativeSymbol) });
  }

  for (const t of tokensWithBalance) {
    const bal = parseFloat(t.balance);
    if (bal <= 0) continue;
    let usdValue: number | null = null;
    if (STABLECOINS.includes(t.symbol)) usdValue = bal;
    tokenAllocations.push({ symbol: t.symbol, balance: bal, usdValue, color: getTokenColor(t.symbol) });
  }

  const totalUsd = tokenAllocations.reduce((sum, t) => sum + (t.usdValue ?? 0), 0);
  const allocationSegments = tokenAllocations.filter(t => (t.usdValue ?? 0) > 0).sort((a, b) => (b.usdValue ?? 0) - (a.usdValue ?? 0));
  const isLoading = (priceQuery.isLoading || safeInfoQuery.isLoading || tokensQuery.isLoading) && !refreshing;

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.palette.gold} />
          <Text style={styles.loadingText}>Loading portfolio…</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Colors.palette.gold}
            />
          }
        >
          <Animated.View entering={FadeInDown.delay(0).duration(400)}>
            <View style={styles.pageHeader}>
              <Text style={styles.screenTitle}>Portfolio</Text>
              <View style={[styles.chainTag, { borderColor: chain.color + "40", backgroundColor: chain.color + "10" }]}>
                <View style={[styles.chainDot, { backgroundColor: chain.color }]} />
                <Text style={[styles.chainTagText, { color: chain.color }]}>{chain.shortName}</Text>
              </View>
            </View>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(80).duration(400)}>
            <GradientCard style={styles.heroCard}>
              <View style={styles.heroHeader}>
                <Feather name="briefcase" size={15} color={Colors.dark.textSub} />
                <Text style={styles.heroLabel}>Total Portfolio Value</Text>
              </View>
              <Text style={styles.heroValue}>{formatUsd(totalUsd)}</Text>

              <View style={styles.priceRow}>
                <View style={[styles.priceTag, { backgroundColor: chain.color + "18" }]}>
                  <Text style={[styles.priceTagText, { color: chain.color }]}>
                    {nativeSymbol} ${nativePrice.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </Text>
                </View>
                <View style={[styles.changeBadge, { backgroundColor: nativeChange >= 0 ? Colors.palette.green + "18" : Colors.palette.red + "18" }]}>
                  <Feather
                    name={nativeChange >= 0 ? "trending-up" : "trending-down"}
                    size={11}
                    color={nativeChange >= 0 ? Colors.palette.green : Colors.palette.red}
                  />
                  <Text style={[styles.changeText, { color: nativeChange >= 0 ? Colors.palette.green : Colors.palette.red }]}>
                    {nativeChange >= 0 ? "+" : ""}{nativeChange.toFixed(2)}%
                  </Text>
                </View>
              </View>
              <Text style={styles.nativeDetail}>{nativeBalance.toFixed(4)} {nativeSymbol}</Text>
            </GradientCard>
          </Animated.View>

          {allocationSegments.length > 0 && (
            <Animated.View entering={FadeInDown.delay(160).duration(400)} style={styles.section}>
              <Text style={styles.sectionLabel}>ALLOCATION</Text>
              <View style={styles.allocationBar}>
                {allocationSegments.map((seg, i) => {
                  const pct = totalUsd > 0 ? ((seg.usdValue ?? 0) / totalUsd) * 100 : 0;
                  if (pct < 1) return null;
                  return (
                    <View
                      key={seg.symbol}
                      style={[
                        styles.allocationSegment,
                        {
                          backgroundColor: seg.color,
                          width: `${pct}%` as any,
                          borderTopLeftRadius: i === 0 ? 6 : 0,
                          borderBottomLeftRadius: i === 0 ? 6 : 0,
                          borderTopRightRadius: i === allocationSegments.length - 1 ? 6 : 0,
                          borderBottomRightRadius: i === allocationSegments.length - 1 ? 6 : 0,
                        },
                      ]}
                    />
                  );
                })}
              </View>
              <View style={styles.legendRow}>
                {allocationSegments.map(seg => {
                  const pct = totalUsd > 0 ? ((seg.usdValue ?? 0) / totalUsd) * 100 : 0;
                  if (pct < 1) return null;
                  return (
                    <View key={seg.symbol} style={styles.legendItem}>
                      <View style={[styles.legendDot, { backgroundColor: seg.color }]} />
                      <Text style={styles.legendText}>{seg.symbol} {pct.toFixed(0)}%</Text>
                    </View>
                  );
                })}
              </View>
            </Animated.View>
          )}

          <Animated.View entering={FadeInDown.delay(240).duration(400)}>
            <Text style={styles.sectionLabel}>ASSETS</Text>
            {tokenAllocations.length === 0 ? (
              <View style={styles.emptyState}>
                <Feather name="inbox" size={32} color={Colors.dark.textMuted} />
                <Text style={styles.emptyText}>No assets found</Text>
              </View>
            ) : (
              <View style={styles.tokenList}>
                {tokenAllocations
                  .sort((a, b) => (b.usdValue ?? 0) - (a.usdValue ?? 0))
                  .map((t, i) => (
                    <TokenCard key={t.symbol} symbol={t.symbol} balance={t.balance} usdValue={t.usdValue} index={i} />
                  ))}
              </View>
            )}
          </Animated.View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.bg },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  loadingText: { fontFamily: "Inter_500Medium", fontSize: 14, color: Colors.dark.textSub },
  scrollContent: { paddingHorizontal: 20, paddingTop: 8, gap: 20 },
  pageHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  screenTitle: { fontFamily: "Inter_700Bold", fontSize: 28, color: Colors.dark.text },
  chainTag: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, borderWidth: 1,
  },
  chainDot: { width: 6, height: 6, borderRadius: 3 },
  chainTagText: { fontFamily: "Inter_600SemiBold", fontSize: 12 },
  heroCard: { paddingVertical: 22, paddingHorizontal: 22 },
  heroHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
  heroLabel: { fontFamily: "Inter_500Medium", fontSize: 12, color: Colors.dark.textSub },
  heroValue: { fontFamily: "Inter_700Bold", fontSize: 38, color: Colors.palette.white, marginBottom: 12 },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  priceTag: {
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10,
  },
  priceTagText: { fontFamily: "Inter_600SemiBold", fontSize: 13 },
  changeBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12,
  },
  changeText: { fontFamily: "Inter_600SemiBold", fontSize: 12 },
  nativeDetail: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.dark.textSub, marginTop: 8 },
  section: {},
  sectionLabel: {
    fontFamily: "Inter_600SemiBold", fontSize: 11, color: Colors.dark.textMuted,
    letterSpacing: 1, textTransform: "uppercase", marginBottom: 12,
  },
  allocationBar: {
    flexDirection: "row", height: 8, borderRadius: 6,
    overflow: "hidden", backgroundColor: Colors.dark.surfaceHigh,
  },
  allocationSegment: { height: 8 },
  legendRow: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 10 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  legendText: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.dark.textSub },
  tokenList: { gap: 8 },
  tokenCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Colors.dark.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  tokenIcon: {
    width: 40, height: 40, borderRadius: 12,
    alignItems: "center", justifyContent: "center", flexShrink: 0,
  },
  tokenInfo: { flex: 1 },
  tokenSymbol: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.dark.text },
  tokenBalance: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.dark.textSub, marginTop: 2 },
  tokenRight: { alignItems: "flex-end" },
  tokenUsd: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.dark.text },
  tokenUsdNA: { fontFamily: "Inter_500Medium", fontSize: 14, color: Colors.dark.textMuted },
  emptyState: { alignItems: "center", paddingVertical: 40, gap: 10 },
  emptyText: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.dark.textSub },
});
