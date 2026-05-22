import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Platform,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { GradientCard } from "@/components/GradientCard";
import { AddressChip } from "@/components/AddressChip";
import { StatusBadge } from "@/components/StatusBadge";
import { TokenRow } from "@/components/TokenRow";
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

interface TokenInfo {
  address: string;
  symbol: string;
  balance: string;
  hasBalance: boolean;
}

export default function SafeDetailsScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const { activeSafe } = useSafeContext();
  const safeAddress = activeSafe?.address ?? "0x31e148CC048cab695cE180f7d503F65C52A02E13";
  const chainId = activeSafe?.chainId ?? 56;
  const chain = getChain(chainId);

  const safeQuery = useQuery<SafeInfo>({
    queryKey: ["/api/safe/info", safeAddress, chainId],
    queryFn: async () => {
      const url = new URL(`/api/safe/info?address=${safeAddress}&chainId=${chainId}`, getApiUrl());
      const res = await fetch(url.toString());
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  const tokensQuery = useQuery<{ tokens: TokenInfo[]; allTokens: TokenInfo[] }>({
    queryKey: ["/api/safe/tokens", safeAddress, chainId],
    queryFn: async () => {
      const url = new URL(`/api/safe/tokens?address=${safeAddress}&chainId=${chainId}`, getApiUrl());
      const res = await fetch(url.toString());
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  const handleBack = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.back();
  };

  const safe = safeQuery.data;
  const tokens = tokensQuery.data;
  const isLoading = safeQuery.isLoading || tokensQuery.isLoading;

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <View style={styles.nav}>
        <Pressable onPress={handleBack} hitSlop={12} style={styles.navBack}>
          <Feather name="arrow-left" size={20} color={Colors.dark.text} />
        </Pressable>
        <Text style={styles.navTitle}>Safe Details</Text>
        <View style={[styles.chainBadge, { borderColor: chain.color + "35", backgroundColor: chain.color + "0E" }]}>
          <View style={[styles.chainBadgeDot, { backgroundColor: chain.color }]} />
          <Text style={[styles.chainBadgeText, { color: chain.color }]}>{chain.shortName}</Text>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.palette.gold} />
          <Text style={styles.loadingText}>Loading Safe data…</Text>
        </View>
      ) : safeQuery.isError ? (
        <View style={styles.centered}>
          <Feather name="alert-circle" size={48} color={Colors.palette.red} />
          <Text style={styles.errorTitle}>Connection Failed</Text>
          <Text style={styles.errorDesc}>Could not reach {chain.name} RPC</Text>
          <Pressable onPress={() => safeQuery.refetch()} style={styles.retryButton}>
            <Feather name="refresh-cw" size={16} color={Colors.palette.white} />
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        >
          {/* Hero Card */}
          <GradientCard>
            <View style={styles.safeHeader}>
              <View style={styles.safeHeaderLeft}>
                <MaterialCommunityIcons name="shield-check" size={14} color={Colors.palette.goldLight} />
                <Text style={styles.safeLabel}>{activeSafe?.label ?? "Safe Wallet"}</Text>
              </View>
              <StatusBadge label={safe?.chain || chain.shortName} variant="info" />
            </View>
            <AddressChip address={safe?.address || safeAddress} />
            <View style={styles.balanceRow}>
              <Text style={styles.balanceLabel}>Balance</Text>
              <View style={styles.balanceRight}>
                <Text style={styles.balanceValue}>
                  {parseFloat(safe?.balance || "0").toFixed(6)}
                </Text>
                <Text style={styles.balanceSymbol}>{chain.symbol}</Text>
              </View>
            </View>
          </GradientCard>

          {/* Owners */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Feather name="users" size={16} color={Colors.dark.textSub} />
              <Text style={styles.sectionTitle}>Owners ({safe?.owners.length || 0})</Text>
              <StatusBadge
                label={`${safe?.threshold || 0} of ${safe?.owners.length || 0}`}
                variant="warning"
              />
            </View>
            <View style={styles.ownersList}>
              {safe?.owners.map((owner, index) => (
                <View key={owner} style={styles.ownerItem}>
                  <View style={styles.ownerIndex}>
                    <Text style={styles.ownerIndexText}>{index + 1}</Text>
                  </View>
                  <AddressChip address={owner} compact />
                </View>
              ))}
            </View>
          </View>

          {/* Token Holdings */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Feather name="database" size={16} color={Colors.dark.textSub} />
              <Text style={styles.sectionTitle}>Token Holdings</Text>
            </View>
            <View style={styles.tokenCard}>
              <TokenRow symbol={chain.symbol} balance={safe?.balance || "0"} address="Native" />
              {tokens?.allTokens.map(token => (
                <TokenRow key={token.address} symbol={token.symbol} balance={token.balance} address={token.address} />
              ))}
            </View>
          </View>

          {/* Configuration */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Feather name="settings" size={16} color={Colors.dark.textSub} />
              <Text style={styles.sectionTitle}>Configuration</Text>
            </View>
            <View style={styles.configCard}>
              <ConfigRow label="Threshold" value={`${safe?.threshold || 0} of ${safe?.owners.length || 0}`} />
              <ConfigRow label="Nonce" value={`${safe?.nonce || 0}`} />
              <ConfigRow label="Chain ID" value={String(chainId)} />
              <ConfigRow label="Network" value={chain.name} />
              <ConfigRow label="Native Token" value={chain.symbol} last />
            </View>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

function ConfigRow({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[configStyles.row, !last && configStyles.rowBorder]}>
      <Text style={configStyles.label}>{label}</Text>
      <Text style={configStyles.value}>{value}</Text>
    </View>
  );
}

const configStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.dark.divider },
  label: { fontFamily: "Inter_500Medium", fontSize: 14, color: Colors.dark.textSub },
  value: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.dark.text },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.bg },
  nav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  navBack: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: Colors.dark.surface, alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: Colors.dark.border,
  },
  navTitle: { fontFamily: "Inter_600SemiBold", fontSize: 17, color: Colors.dark.text },
  chainBadge: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, borderWidth: 1,
  },
  chainBadgeDot: { width: 6, height: 6, borderRadius: 3 },
  chainBadgeText: { fontFamily: "Inter_600SemiBold", fontSize: 12 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 40 },
  loadingText: { fontFamily: "Inter_500Medium", fontSize: 14, color: Colors.dark.textSub },
  errorTitle: { fontFamily: "Inter_700Bold", fontSize: 20, color: Colors.dark.text },
  errorDesc: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.dark.textSub, textAlign: "center" },
  retryButton: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: Colors.palette.navy, paddingHorizontal: 20, paddingVertical: 12,
    borderRadius: 12, marginTop: 8, borderWidth: 1, borderColor: Colors.dark.border,
  },
  retryText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.palette.white },
  scrollContent: { padding: 20, gap: 20 },
  safeHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  safeHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 6 },
  safeLabel: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.palette.goldLight },
  balanceRow: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.08)",
  },
  balanceLabel: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.dark.textSub },
  balanceRight: { flexDirection: "row", alignItems: "flex-end", gap: 6 },
  balanceValue: { fontFamily: "Inter_700Bold", fontSize: 22, color: Colors.palette.white },
  balanceSymbol: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.palette.goldLight, marginBottom: 2 },
  section: { gap: 12 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: { fontFamily: "Inter_700Bold", fontSize: 17, color: Colors.dark.text, flex: 1 },
  ownersList: { gap: 8 },
  ownerItem: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: Colors.dark.surface, borderRadius: 14,
    padding: 6, paddingLeft: 12, borderWidth: 1, borderColor: Colors.dark.border,
  },
  ownerIndex: {
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: Colors.palette.gold + "22", alignItems: "center", justifyContent: "center",
  },
  ownerIndexText: { fontFamily: "Inter_600SemiBold", fontSize: 12, color: Colors.palette.goldLight },
  tokenCard: {
    backgroundColor: Colors.dark.surface, borderRadius: 16, overflow: "hidden",
    borderWidth: 1, borderColor: Colors.dark.border,
  },
  configCard: {
    backgroundColor: Colors.dark.surface, borderRadius: 16, overflow: "hidden",
    borderWidth: 1, borderColor: Colors.dark.border,
  },
});
