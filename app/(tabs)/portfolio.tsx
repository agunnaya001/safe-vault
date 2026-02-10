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
}

const STABLECOINS = ["USDT", "USDC", "BUSD", "DAI", "FDUSD"];

const TOKEN_COLORS: Record<string, string> = {
  BNB: Colors.palette.gold,
  USDT: "#26A17B",
  USDC: "#2775CA",
  BUSD: "#F0B90B",
  DAI: "#F5AC37",
  FDUSD: "#00D395",
  ETH: "#627EEA",
  BTCB: "#F7931A",
  WBNB: Colors.palette.goldLight,
};

function getTokenColor(symbol: string): string {
  return TOKEN_COLORS[symbol] || Colors.palette.teal;
}

function formatBalance(balance: string, decimals: number): number {
  const raw = parseFloat(balance);
  if (isNaN(raw)) return 0;
  return raw / Math.pow(10, decimals);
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

interface TokenCardProps {
  symbol: string;
  balance: number;
  usdValue: number | null;
  index: number;
}

function TokenCard({ symbol, balance, usdValue, index }: TokenCardProps) {
  const color = getTokenColor(symbol);

  return (
    <Animated.View entering={FadeInDown.delay(index * 80).duration(400)} style={styles.tokenCard}>
      <View style={styles.tokenCardLeft}>
        <View style={[styles.tokenIcon, { backgroundColor: color + "20" }]}>
          <MaterialCommunityIcons
            name={symbol === "BNB" || symbol === "WBNB" ? "currency-btc" : "circle-multiple"}
            size={20}
            color={color}
          />
        </View>
        <View>
          <Text style={styles.tokenSymbol}>{symbol}</Text>
          <Text style={styles.tokenBalance}>{formatTokenBalance(balance)}</Text>
        </View>
      </View>
      <View style={styles.tokenCardRight}>
        {usdValue !== null ? (
          <Text style={styles.tokenUsd}>{formatUsd(usdValue)}</Text>
        ) : (
          <Text style={styles.tokenUsdNA}>--</Text>
        )}
      </View>
    </Animated.View>
  );
}

export default function PortfolioScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;
  const { activeSafe } = useSafeContext();
  const safeAddress = activeSafe?.address || "";
  const [refreshing, setRefreshing] = useState(false);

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

  const safeInfoQuery = useQuery<SafeInfo>({
    queryKey: ["/api/safe/info", safeAddress],
    queryFn: async () => {
      const base = getApiUrl();
      const url = new URL(`/api/safe/info?address=${safeAddress}`, base);
      const res = await fetch(url.toString());
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: !!safeAddress,
    staleTime: 60000,
  });

  const tokensQuery = useQuery<{ tokens: TokenData[]; allTokens: TokenData[] }>({
    queryKey: ["/api/safe/tokens", safeAddress],
    queryFn: async () => {
      const base = getApiUrl();
      const url = new URL(`/api/safe/tokens?address=${safeAddress}`, base);
      const res = await fetch(url.toString());
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: !!safeAddress,
    staleTime: 60000,
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Promise.all([
      priceQuery.refetch(),
      safeInfoQuery.refetch(),
      tokensQuery.refetch(),
    ]);
    setRefreshing(false);
  }, [priceQuery, safeInfoQuery, tokensQuery]);

  const bnbPrice = priceQuery.data?.price ?? 0;
  const change24h = priceQuery.data?.change24h ?? 0;
  const bnbBalanceWei = safeInfoQuery.data?.balance ?? "0";
  const bnbBalance = parseFloat(bnbBalanceWei) / 1e18;
  const bnbUsd = bnbBalance * bnbPrice;

  const tokensWithBalance = (tokensQuery.data?.tokens ?? []).filter(t => t.hasBalance);

  const tokenAllocations: { symbol: string; balance: number; usdValue: number | null; color: string }[] = [];

  if (bnbBalance > 0) {
    tokenAllocations.push({
      symbol: "BNB",
      balance: bnbBalance,
      usdValue: bnbUsd,
      color: getTokenColor("BNB"),
    });
  }

  for (const t of tokensWithBalance) {
    const bal = formatBalance(t.balance, t.decimals);
    if (bal <= 0) continue;

    let usdValue: number | null = null;
    if (STABLECOINS.includes(t.symbol)) {
      usdValue = bal;
    } else if (t.symbol === "WBNB") {
      usdValue = bal * bnbPrice;
    }

    tokenAllocations.push({
      symbol: t.symbol,
      balance: bal,
      usdValue,
      color: getTokenColor(t.symbol),
    });
  }

  const totalUsd = tokenAllocations.reduce((sum, t) => sum + (t.usdValue ?? 0), 0);

  const allocationSegments = tokenAllocations
    .filter(t => t.usdValue !== null && t.usdValue > 0)
    .sort((a, b) => (b.usdValue ?? 0) - (a.usdValue ?? 0));

  const isLoading = priceQuery.isLoading || safeInfoQuery.isLoading || tokensQuery.isLoading;

  if (isLoading && !refreshing) {
    return (
      <View style={[styles.container, styles.centered, { paddingTop: insets.top + webTopInset }]}>
        <ActivityIndicator size="large" color={Colors.palette.gold} />
        <Text style={styles.loadingText}>Loading portfolio...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + webBottomInset + 20 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.palette.gold}
            colors={[Colors.palette.gold]}
          />
        }
      >
        <Text style={styles.screenTitle}>Portfolio</Text>

        <GradientCard style={styles.heroCard}>
          <View style={styles.heroHeader}>
            <View style={styles.heroLabelRow}>
              <Feather name="briefcase" size={16} color={Colors.palette.goldLight} />
              <Text style={styles.heroLabel}>Total Balance</Text>
            </View>
          </View>
          <Text style={styles.heroValue}>{formatUsd(totalUsd)}</Text>

          <View style={styles.priceRow}>
            <MaterialCommunityIcons name="currency-btc" size={16} color={Colors.palette.gold} />
            <Text style={styles.priceText}>
              BNB ${bnbPrice.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </Text>
            <View style={[styles.changeBadge, { backgroundColor: change24h >= 0 ? Colors.palette.green + "20" : Colors.palette.red + "20" }]}>
              <Feather
                name={change24h >= 0 ? "trending-up" : "trending-down"}
                size={12}
                color={change24h >= 0 ? Colors.palette.green : Colors.palette.red}
              />
              <Text style={[styles.changeText, { color: change24h >= 0 ? Colors.palette.green : Colors.palette.red }]}>
                {change24h >= 0 ? "+" : ""}{change24h.toFixed(2)}%
              </Text>
            </View>
          </View>

          <View style={styles.bnbDetail}>
            <Text style={styles.bnbDetailText}>
              {bnbBalance.toFixed(4)} BNB
            </Text>
          </View>
        </GradientCard>

        {allocationSegments.length > 0 && (
          <View style={styles.allocationSection}>
            <Text style={styles.sectionTitle}>Allocation</Text>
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
              {allocationSegments.map((seg) => {
                const pct = totalUsd > 0 ? ((seg.usdValue ?? 0) / totalUsd) * 100 : 0;
                if (pct < 1) return null;
                return (
                  <View key={seg.symbol} style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: seg.color }]} />
                    <Text style={styles.legendText}>{seg.symbol} {pct.toFixed(1)}%</Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        <View style={styles.tokensSection}>
          <Text style={styles.sectionTitle}>Assets</Text>
          {tokenAllocations.length === 0 ? (
            <View style={styles.emptyState}>
              <Feather name="inbox" size={32} color={Colors.palette.gray400} />
              <Text style={styles.emptyText}>No assets found</Text>
            </View>
          ) : (
            tokenAllocations
              .sort((a, b) => (b.usdValue ?? 0) - (a.usdValue ?? 0))
              .map((t, i) => (
                <TokenCard
                  key={t.symbol}
                  symbol={t.symbol}
                  balance={t.balance}
                  usdValue={t.usdValue}
                  index={i}
                />
              ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  centered: {
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.palette.gray500,
    marginTop: 12,
  },
  scrollContent: {
    paddingHorizontal: 20,
  },
  screenTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    color: Colors.palette.gray900,
    marginTop: 12,
    marginBottom: 20,
  },
  heroCard: {
    marginBottom: 24,
    paddingVertical: 24,
    paddingHorizontal: 24,
  },
  heroHeader: {
    marginBottom: 4,
  },
  heroLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  heroLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.gray400,
    letterSpacing: 0.5,
  },
  heroValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 40,
    color: Colors.palette.white,
    marginTop: 4,
    marginBottom: 12,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  priceText: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.palette.gray300,
  },
  changeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  changeText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
  },
  bnbDetail: {
    marginTop: 8,
  },
  bnbDetailText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.gray400,
  },
  allocationSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 18,
    color: Colors.palette.gray900,
    marginBottom: 12,
  },
  allocationBar: {
    flexDirection: "row",
    height: 10,
    borderRadius: 6,
    overflow: "hidden",
    backgroundColor: Colors.palette.gray200,
  },
  allocationSegment: {
    height: 10,
  },
  legendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 10,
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
    fontSize: 12,
    color: Colors.palette.gray600,
  },
  tokensSection: {
    marginBottom: 20,
  },
  tokenCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  tokenCardLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  tokenIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  tokenSymbol: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.gray900,
  },
  tokenBalance: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.gray500,
    marginTop: 2,
  },
  tokenCardRight: {
    alignItems: "flex-end",
  },
  tokenUsd: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.gray900,
  },
  tokenUsdNA: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.palette.gray400,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
    gap: 8,
  },
  emptyText: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.gray500,
  },
});
