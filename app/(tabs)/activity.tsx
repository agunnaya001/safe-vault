import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Platform,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  Pressable,
  Linking,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getApiUrl } from "@/lib/query-client";
import { useSafeContext } from "@/contexts/SafeContext";
import Colors from "@/constants/colors";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown } from "react-native-reanimated";

interface Transaction {
  hash: string;
  from: string;
  to: string;
  value: string;
  timeStamp: string;
  isError: boolean;
  gasUsed: string;
  type?: string;
  contractAddress?: string;
}

interface TransactionsResponse {
  address: string;
  transactions: Transaction[];
  count: number;
  message?: string;
}

type TabType = "external" | "internal";

function truncate(addr: string): string {
  if (!addr || addr.length < 10) return addr;
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

function formatTime(ts: string): string {
  const ms = parseInt(ts) * 1000;
  if (isNaN(ms)) return "—";
  const now = Date.now();
  const diff = now - ms;
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return "just now";
  if (hrs < 1) return `${mins}m ago`;
  if (days < 1) return `${hrs}h ago`;
  if (days < 30) return `${days}d ago`;
  return new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatValue(value: string): string {
  const n = parseFloat(value);
  if (isNaN(n) || n === 0) return "0 BNB";
  if (n < 0.0001) return "<0.0001 BNB";
  if (n < 1) return `${n.toFixed(4)} BNB`;
  return `${n.toFixed(3)} BNB`;
}

function TxRow({ tx, selfAddress, index }: { tx: Transaction; selfAddress: string; index: number }) {
  const isOut = tx.from.toLowerCase() === selfAddress.toLowerCase();
  const isIn = tx.to?.toLowerCase() === selfAddress.toLowerCase();
  const hasValue = parseFloat(tx.value) > 0;

  const direction = isOut ? "out" : isIn ? "in" : "contract";
  const directionColor =
    direction === "out" ? Colors.palette.red :
    direction === "in" ? Colors.palette.green :
    Colors.palette.teal;
  const directionIcon = direction === "out" ? "arrow-up-right" : direction === "in" ? "arrow-down-left" : "code";
  const directionLabel = direction === "out" ? "Sent" : direction === "in" ? "Received" : "Interact";

  const counterparty = isOut ? tx.to : tx.from;

  const openBscScan = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    Linking.openURL(`https://bscscan.com/tx/${tx.hash}`);
  };

  return (
    <Animated.View entering={FadeInDown.delay(index * 60).duration(350)}>
      <Pressable
        onPress={openBscScan}
        style={({ pressed }) => [styles.txRow, pressed && styles.txRowPressed]}
      >
        <View style={[styles.txIcon, { backgroundColor: directionColor + "18" }]}>
          <Feather name={directionIcon as any} size={18} color={directionColor} />
        </View>

        <View style={styles.txInfo}>
          <View style={styles.txTop}>
            <Text style={styles.txLabel}>{directionLabel}</Text>
            {tx.isError && (
              <View style={styles.errorBadge}>
                <Text style={styles.errorBadgeText}>Failed</Text>
              </View>
            )}
          </View>
          <Text style={styles.txCounterparty}>
            {direction === "out" ? "To: " : "From: "}
            {truncate(counterparty || "—")}
          </Text>
          <Text style={styles.txTime}>{formatTime(tx.timeStamp)}</Text>
        </View>

        <View style={styles.txRight}>
          {hasValue && (
            <Text style={[styles.txValue, { color: direction === "in" ? Colors.palette.green : Colors.palette.gray900 }]}>
              {direction === "in" ? "+" : direction === "out" ? "−" : ""}{formatValue(tx.value)}
            </Text>
          )}
          <View style={styles.txHashRow}>
            <Text style={styles.txHash}>{tx.hash.slice(0, 8)}…</Text>
            <Feather name="external-link" size={10} color={Colors.palette.gray400} />
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function ActivityScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;
  const { activeSafe } = useSafeContext();
  const safeAddress = activeSafe?.address || "";

  const [tab, setTab] = useState<TabType>("external");
  const [refreshing, setRefreshing] = useState(false);

  const externalQuery = useQuery<TransactionsResponse>({
    queryKey: ["/api/safe/transactions", safeAddress],
    queryFn: async () => {
      const base = getApiUrl();
      const url = new URL(`/api/safe/transactions?address=${safeAddress}`, base);
      const res = await fetch(url.toString());
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: !!safeAddress,
    staleTime: 60000,
  });

  const internalQuery = useQuery<TransactionsResponse>({
    queryKey: ["/api/safe/internal-transactions", safeAddress],
    queryFn: async () => {
      const base = getApiUrl();
      const url = new URL(`/api/safe/internal-transactions?address=${safeAddress}`, base);
      const res = await fetch(url.toString());
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: !!safeAddress,
    staleTime: 60000,
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Promise.all([externalQuery.refetch(), internalQuery.refetch()]);
    setRefreshing(false);
  }, [externalQuery, internalQuery]);

  const switchTab = (t: TabType) => {
    if (Platform.OS !== "web") Haptics.selectionAsync();
    setTab(t);
  };

  const activeData = tab === "external" ? externalQuery : internalQuery;
  const transactions = activeData.data?.transactions ?? [];
  const isLoading = activeData.isLoading && !refreshing;

  const truncatedAddr = safeAddress
    ? `${safeAddress.slice(0, 6)}...${safeAddress.slice(-4)}`
    : "";

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.screenTitle}>Activity</Text>
          {truncatedAddr ? (
            <Text style={styles.addressLine}>{truncatedAddr}</Text>
          ) : null}
        </View>
        <Pressable
          onPress={() => {
            if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            if (safeAddress) Linking.openURL(`https://bscscan.com/address/${safeAddress}`);
          }}
          style={styles.bscscanBtn}
        >
          <Feather name="external-link" size={14} color={Colors.palette.gold} />
          <Text style={styles.bscscanText}>BscScan</Text>
        </Pressable>
      </View>

      <View style={styles.tabRow}>
        <Pressable
          onPress={() => switchTab("external")}
          style={[styles.tabBtn, tab === "external" && styles.tabBtnActive]}
        >
          <Text style={[styles.tabBtnText, tab === "external" && styles.tabBtnTextActive]}>
            Transactions
          </Text>
          {(externalQuery.data?.count ?? 0) > 0 && (
            <View style={[styles.tabCount, tab === "external" && styles.tabCountActive]}>
              <Text style={[styles.tabCountText, tab === "external" && styles.tabCountTextActive]}>
                {externalQuery.data?.count}
              </Text>
            </View>
          )}
        </Pressable>
        <Pressable
          onPress={() => switchTab("internal")}
          style={[styles.tabBtn, tab === "internal" && styles.tabBtnActive]}
        >
          <Text style={[styles.tabBtnText, tab === "internal" && styles.tabBtnTextActive]}>
            Internal
          </Text>
          {(internalQuery.data?.count ?? 0) > 0 && (
            <View style={[styles.tabCount, tab === "internal" && styles.tabCountActive]}>
              <Text style={[styles.tabCountText, tab === "internal" && styles.tabCountTextActive]}>
                {internalQuery.data?.count}
              </Text>
            </View>
          )}
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.palette.gold} />
          <Text style={styles.loadingText}>Loading transactions…</Text>
        </View>
      ) : activeData.isError ? (
        <View style={styles.centered}>
          <Feather name="wifi-off" size={40} color={Colors.palette.gray300} />
          <Text style={styles.emptyTitle}>Could not load transactions</Text>
          <Pressable onPress={() => activeData.refetch()} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : transactions.length === 0 ? (
        <View style={styles.centered}>
          <Feather name="inbox" size={40} color={Colors.palette.gray300} />
          <Text style={styles.emptyTitle}>No transactions found</Text>
          <Text style={styles.emptySubtitle}>
            {activeData.data?.message || "This Safe has no recorded activity yet"}
          </Text>
        </View>
      ) : (
        <FlatList
          data={transactions}
          keyExtractor={(item) => item.hash}
          renderItem={({ item, index }) => (
            <TxRow tx={item} selfAddress={safeAddress} index={index} />
          )}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + webBottomInset + 20 },
          ]}
          showsVerticalScrollIndicator={false}
          scrollEnabled={transactions.length > 0}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Colors.palette.gold}
              colors={[Colors.palette.gold]}
            />
          }
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  screenTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    color: Colors.palette.gray900,
  },
  addressLine: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.gray500,
    marginTop: 2,
  },
  bscscanBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Colors.palette.gold + "15",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    marginTop: 4,
  },
  bscscanText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.palette.gold,
  },
  tabRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    marginBottom: 8,
    gap: 8,
  },
  tabBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.palette.gray100,
  },
  tabBtnActive: {
    backgroundColor: Colors.palette.navy,
  },
  tabBtnText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.gray600,
  },
  tabBtnTextActive: {
    color: Colors.palette.white,
  },
  tabCount: {
    backgroundColor: Colors.palette.gray200,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
    minWidth: 20,
    alignItems: "center",
  },
  tabCountActive: {
    backgroundColor: Colors.palette.gold + "30",
  },
  tabCountText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    color: Colors.palette.gray600,
  },
  tabCountTextActive: {
    color: Colors.palette.goldLight,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 32,
  },
  loadingText: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.palette.gray500,
    marginTop: 8,
  },
  emptyTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.palette.gray600,
    textAlign: "center",
  },
  emptySubtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.gray400,
    textAlign: "center",
    marginTop: 4,
  },
  retryBtn: {
    marginTop: 8,
    backgroundColor: Colors.palette.navy,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 20,
  },
  retryText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.white,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  separator: {
    height: 1,
    backgroundColor: Colors.palette.gray100,
    marginHorizontal: 16,
  },
  txRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 12,
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    gap: 12,
  },
  txRowPressed: {
    opacity: 0.82,
  },
  txIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  txInfo: {
    flex: 1,
    gap: 2,
  },
  txTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  txLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.gray900,
  },
  errorBadge: {
    backgroundColor: Colors.palette.red + "18",
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  errorBadgeText: {
    fontFamily: "Inter_500Medium",
    fontSize: 10,
    color: Colors.palette.red,
  },
  txCounterparty: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.gray500,
  },
  txTime: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.palette.gray400,
    marginTop: 1,
  },
  txRight: {
    alignItems: "flex-end",
    gap: 4,
    flexShrink: 0,
  },
  txValue: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.palette.gray900,
  },
  txHashRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  txHash: {
    fontFamily: "Inter_400Regular",
    fontSize: 10,
    color: Colors.palette.gray400,
  },
});
