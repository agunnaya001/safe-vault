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
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { GradientCard } from "@/components/GradientCard";
import { AddressChip } from "@/components/AddressChip";
import { StatusBadge } from "@/components/StatusBadge";
import { TokenRow } from "@/components/TokenRow";
import { getApiUrl } from "@/lib/query-client";

const SAFE_ADDRESS = "0x31e148CC048cab695cE180f7d503F65C52A02E13";

interface SafeInfo {
  address: string;
  owners: string[];
  threshold: number;
  balance: string;
  nonce: number;
  chain: string;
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

  const safeQuery = useQuery<SafeInfo>({
    queryKey: ["/api/safe/info"],
    queryFn: async () => {
      const base = getApiUrl();
      const url = new URL(`/api/safe/info?address=${SAFE_ADDRESS}`, base);
      const res = await fetch(url.toString());
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  const tokensQuery = useQuery<{ tokens: TokenInfo[]; allTokens: TokenInfo[] }>({
    queryKey: ["/api/safe/tokens"],
    queryFn: async () => {
      const base = getApiUrl();
      const url = new URL(`/api/safe/tokens?address=${SAFE_ADDRESS}`, base);
      const res = await fetch(url.toString());
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  const handleBack = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    router.back();
  };

  const safe = safeQuery.data;
  const tokens = tokensQuery.data;
  const isLoading = safeQuery.isLoading || tokensQuery.isLoading;

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <View style={styles.nav}>
        <Pressable onPress={handleBack} hitSlop={12}>
          <Feather name="arrow-left" size={24} color={Colors.palette.gray900} />
        </Pressable>
        <Text style={styles.navTitle}>Safe Details</Text>
        <View style={{ width: 24 }} />
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.palette.gold} />
          <Text style={styles.loadingText}>Loading Safe data...</Text>
        </View>
      ) : safeQuery.isError ? (
        <View style={styles.errorContainer}>
          <Feather name="alert-circle" size={48} color={Colors.palette.red} />
          <Text style={styles.errorTitle}>Connection Failed</Text>
          <Text style={styles.errorDesc}>Could not reach BNB Smart Chain RPC</Text>
          <Pressable onPress={() => safeQuery.refetch()} style={styles.retryButton}>
            <Feather name="refresh-cw" size={18} color={Colors.palette.white} />
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        >
          <GradientCard>
            <View style={styles.safeHeader}>
              <Text style={styles.safeLabel}>Safe Address</Text>
              <StatusBadge label={safe?.chain || "BSC"} variant="info" />
            </View>
            <AddressChip address={safe?.address || SAFE_ADDRESS} />
            <View style={styles.balanceRow}>
              <Text style={styles.balanceLabel}>Balance</Text>
              <Text style={styles.balanceValue}>
                {parseFloat(safe?.balance || "0").toFixed(6)} BNB
              </Text>
            </View>
          </GradientCard>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Feather name="users" size={18} color={Colors.palette.gray700} />
              <Text style={styles.sectionTitle}>
                Owners ({safe?.owners.length || 0})
              </Text>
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

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Feather name="database" size={18} color={Colors.palette.gray700} />
              <Text style={styles.sectionTitle}>Token Holdings</Text>
            </View>
            <View style={styles.tokenCard}>
              <TokenRow
                symbol="BNB"
                balance={safe?.balance || "0"}
                address="Native"
              />
              {tokens?.allTokens.map((token) => (
                <TokenRow
                  key={token.address}
                  symbol={token.symbol}
                  balance={token.balance}
                  address={token.address}
                />
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Feather name="settings" size={18} color={Colors.palette.gray700} />
              <Text style={styles.sectionTitle}>Configuration</Text>
            </View>
            <View style={styles.configCard}>
              <ConfigRow label="Threshold" value={`${safe?.threshold || 0} of ${safe?.owners.length || 0}`} />
              <ConfigRow label="Nonce" value={`${safe?.nonce || 0}`} />
              <ConfigRow label="Chain ID" value="56" />
              <ConfigRow label="Network" value="BNB Smart Chain" />
            </View>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

function ConfigRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={configStyles.row}>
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
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.palette.gray100,
  },
  label: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.palette.gray500,
  },
  value: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.gray900,
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  nav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  navTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 17,
    color: Colors.palette.gray900,
  },
  scrollContent: {
    padding: 20,
    gap: 20,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  loadingText: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.palette.gray500,
  },
  errorContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 40,
  },
  errorTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 20,
    color: Colors.palette.gray900,
  },
  errorDesc: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.gray500,
    textAlign: "center",
  },
  retryButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.palette.navy,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 8,
  },
  retryText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.white,
  },
  safeHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  safeLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.goldLight,
  },
  balanceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.1)",
  },
  balanceLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.gray400,
  },
  balanceValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 20,
    color: Colors.palette.white,
  },
  section: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: Colors.palette.gray900,
    flex: 1,
  },
  ownersList: {
    gap: 8,
  },
  ownerItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.palette.navy,
    borderRadius: 14,
    padding: 6,
    paddingLeft: 12,
  },
  ownerIndex: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.palette.gold + "30",
    alignItems: "center",
    justifyContent: "center",
  },
  ownerIndexText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.palette.goldLight,
  },
  tokenCard: {
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  configCard: {
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
});
