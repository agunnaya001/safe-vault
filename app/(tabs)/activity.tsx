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
import { getChain } from "@/constants/chains";

interface Transaction {
  hash: string;
  from: string;
  to: string;
  value: string;
  timeStamp: string;
  isError: boolean;
  gasUsed: string;
  type?: string;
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
  const diff = Date.now() - ms;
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
  if (isNaN(n) || n === 0) return "";
  if (n < 0.0001) return "<0.0001";
  if (n < 1) return n.toFixed(4);
  return n.toFixed(3);
}

function TxRow({ tx, selfAddress, symbol, index, onPress }: {
  tx: Transaction; selfAddress: string; symbol: string; index: number; onPress: () => void;
}) {
  const isOut = tx.from.toLowerCase() === selfAddress.toLowerCase();
  const isIn = tx.to?.toLowerCase() === selfAddress.toLowerCase();
  const direction = isOut ? "out" : isIn ? "in" : "contract";
  const dirColor =
    direction === "out" ? Colors.palette.red :
    direction === "in" ? Colors.palette.green :
    Colors.palette.teal;
  const dirIcon = direction === "out" ? "arrow-up-right" : direction === "in" ? "arrow-down-left" : "code";
  const dirLabel = direction === "out" ? "Sent" : direction === "in" ? "Received" : "Interact";
  const counterparty = isOut ? tx.to : tx.from;
  const valueStr = formatValue(tx.value);

  return (
    <Animated.View entering={FadeInDown.delay(index * 50).duration(300)}>
      <Pressable onPress={onPress} style={({ pressed }) => [styles.txRow, pressed && styles.txRowPressed]}>
        <View style={[styles.txIcon, { backgroundColor: dirColor + "14" }]}>
          <Feather name={dirIcon as any} size={17} color={dirColor} />
        </View>
        <View style={styles.txInfo}>
          <View style={styles.txTopRow}>
            <Text style={styles.txLabel}>{dirLabel}</Text>
            {tx.isError && (
              <View style={styles.errorPill}>
                <Text style={styles.errorPillText}>Failed</Text>
              </View>
            )}
          </View>
          <Text style={styles.txCounter}>{direction === "out" ? "To " : "From "}{truncate(counterparty || "—")}</Text>
          <Text style={styles.txTime}>{formatTime(tx.timeStamp)}</Text>
        </View>
        <View style={styles.txRight}>
          {valueStr ? (
            <Text style={[styles.txValue, { color: direction === "in" ? Colors.palette.green : Colors.dark.text }]}>
              {direction === "in" ? "+" : direction === "out" ? "−" : ""}{valueStr} {symbol}
            </Text>
          ) : null}
          <View style={styles.txHashRow}>
            <Text style={styles.txHash}>{tx.hash.slice(0, 8)}…</Text>
            <Feather name="external-link" size={9} color={Colors.dark.textMuted} />
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function ActivityScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const { activeSafe } = useSafeContext();
  const safeAddress = activeSafe?.address || "";
  const chainId = activeSafe?.chainId ?? 56;
  const chain = getChain(chainId);
  const [tab, setTab] = useState<TabType>("external");
  const [refreshing, setRefreshing] = useState(false);

  const externalQuery = useQuery<TransactionsResponse>({
    queryKey: ["/api/safe/transactions", safeAddress, chainId],
    queryFn: async () => {
      const res = await fetch(new URL(`/api/safe/transactions?address=${safeAddress}&chainId=${chainId}`, getApiUrl()).toString());
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: !!safeAddress,
    staleTime: 60000,
  });

  const internalQuery = useQuery<TransactionsResponse>({
    queryKey: ["/api/safe/internal-transactions", safeAddress, chainId],
    queryFn: async () => {
      const res = await fetch(new URL(`/api/safe/internal-transactions?address=${safeAddress}&chainId=${chainId}`, getApiUrl()).toString());
      if (!res.ok) throw new Error("Failed");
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
  const truncatedAddr = safeAddress ? `${safeAddress.slice(0, 6)}...${safeAddress.slice(-4)}` : "";

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.screenTitle}>Activity</Text>
          {truncatedAddr ? <Text style={styles.addressLine}>{truncatedAddr}</Text> : null}
        </View>
        <Pressable
          onPress={() => {
            if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            if (safeAddress) Linking.openURL(`${chain.explorer}/address/${safeAddress}`);
          }}
          style={[styles.explorerBtn, { borderColor: chain.color + "35", backgroundColor: chain.color + "0E" }]}
        >
          <Feather name="external-link" size={13} color={chain.color} />
          <Text style={[styles.explorerBtnText, { color: chain.color }]}>{chain.explorerName}</Text>
        </Pressable>
      </View>

      <View style={styles.tabRow}>
        {(["external", "internal"] as TabType[]).map(t => {
          const isActive = tab === t;
          const count = t === "external" ? externalQuery.data?.count : internalQuery.data?.count;
          return (
            <Pressable
              key={t}
              onPress={() => switchTab(t)}
              style={[styles.tabBtn, isActive && styles.tabBtnActive]}
            >
              <Text style={[styles.tabBtnText, isActive && styles.tabBtnTextActive]}>
                {t === "external" ? "Transactions" : "Internal"}
              </Text>
              {(count ?? 0) > 0 && (
                <View style={[styles.tabCount, isActive && styles.tabCountActive]}>
                  <Text style={[styles.tabCountText, isActive && styles.tabCountTextActive]}>{count}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.palette.gold} />
          <Text style={styles.loadingText}>Loading transactions…</Text>
        </View>
      ) : activeData.isError ? (
        <View style={styles.centered}>
          <Feather name="wifi-off" size={36} color={Colors.dark.textMuted} />
          <Text style={styles.emptyTitle}>Could not load transactions</Text>
          <Pressable onPress={() => activeData.refetch()} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : transactions.length === 0 ? (
        <View style={styles.centered}>
          <Feather name="inbox" size={36} color={Colors.dark.textMuted} />
          <Text style={styles.emptyTitle}>No transactions found</Text>
          <Text style={styles.emptySubtitle}>{activeData.data?.message || "No recorded activity yet"}</Text>
        </View>
      ) : (
        <FlatList
          data={transactions}
          keyExtractor={item => item.hash}
          renderItem={({ item, index }) => (
            <TxRow
              tx={item}
              selfAddress={safeAddress}
              symbol={chain.symbol}
              index={index}
              onPress={() => {
                if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                Linking.openURL(`${chain.explorerTx}${item.hash}`);
              }}
            />
          )}
          contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 90 }]}
          showsVerticalScrollIndicator={false}
          scrollEnabled={!!transactions.length}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Colors.palette.gold}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.bg },
  header: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start",
    paddingHorizontal: 20, paddingTop: 8, paddingBottom: 10,
  },
  screenTitle: { fontFamily: "Inter_700Bold", fontSize: 28, color: Colors.dark.text },
  addressLine: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.dark.textSub, marginTop: 2 },
  explorerBtn: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1, marginTop: 4,
  },
  explorerBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 12 },
  tabRow: { flexDirection: "row", paddingHorizontal: 20, marginBottom: 8, gap: 8 },
  tabBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20,
    backgroundColor: Colors.dark.surface, borderWidth: 1, borderColor: Colors.dark.border,
  },
  tabBtnActive: { backgroundColor: Colors.palette.navy, borderColor: Colors.palette.gold + "40" },
  tabBtnText: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.dark.textSub },
  tabBtnTextActive: { color: Colors.dark.text },
  tabCount: {
    backgroundColor: Colors.dark.surfaceHigh, paddingHorizontal: 6,
    paddingVertical: 1, borderRadius: 10, minWidth: 20, alignItems: "center",
  },
  tabCountActive: { backgroundColor: Colors.palette.gold + "25" },
  tabCountText: { fontFamily: "Inter_600SemiBold", fontSize: 11, color: Colors.dark.textSub },
  tabCountTextActive: { color: Colors.palette.goldLight },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 32 },
  loadingText: { fontFamily: "Inter_500Medium", fontSize: 14, color: Colors.dark.textSub, marginTop: 8 },
  emptyTitle: { fontFamily: "Inter_600SemiBold", fontSize: 16, color: Colors.dark.textSub, textAlign: "center" },
  emptySubtitle: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.dark.textMuted, textAlign: "center" },
  retryBtn: {
    marginTop: 8, backgroundColor: Colors.palette.navy,
    paddingHorizontal: 24, paddingVertical: 10, borderRadius: 20,
    borderWidth: 1, borderColor: Colors.dark.border,
  },
  retryText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.dark.text },
  listContent: { paddingHorizontal: 16, paddingTop: 4 },
  separator: { height: 1, backgroundColor: Colors.dark.divider, marginHorizontal: 8 },
  txRow: {
    flexDirection: "row", alignItems: "center",
    paddingVertical: 13, paddingHorizontal: 12,
    backgroundColor: Colors.dark.surface,
    borderRadius: 16, gap: 12,
  },
  txRowPressed: { opacity: 0.7 },
  txIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  txInfo: { flex: 1, gap: 3 },
  txTopRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  txLabel: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.dark.text },
  errorPill: { backgroundColor: Colors.palette.red + "18", paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6 },
  errorPillText: { fontFamily: "Inter_500Medium", fontSize: 10, color: Colors.palette.red },
  txCounter: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.dark.textSub },
  txTime: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.dark.textMuted },
  txRight: { alignItems: "flex-end", gap: 4, flexShrink: 0 },
  txValue: { fontFamily: "Inter_600SemiBold", fontSize: 13 },
  txHashRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  txHash: { fontFamily: "Inter_400Regular", fontSize: 10, color: Colors.dark.textMuted },
});
