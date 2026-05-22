import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  ActivityIndicator,
  Platform,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";
import Colors from "@/constants/colors";
import { GradientCard } from "@/components/GradientCard";
import { StatusBadge } from "@/components/StatusBadge";
import { getApiUrl } from "@/lib/query-client";
import { useSafeContext } from "@/contexts/SafeContext";
import { CHAIN_LIST, getChain } from "@/constants/chains";

interface VerificationResult {
  oldSafe: { address: string; owners: string[]; threshold: number; balance: string };
  newSafe: { address: string; owners: string[]; threshold: number; balance: string };
  verification: { ownersMatch: boolean; thresholdMatch: boolean; configMatch: boolean };
}

export default function VerifyScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const { activeSafe } = useSafeContext();

  const [sourceAddress, setSourceAddress] = useState(activeSafe?.address || "");
  const [newSafeAddress, setNewSafeAddress] = useState("");
  const [chainId, setChainId] = useState(activeSafe?.chainId ?? 56);
  const [isVerifying, setIsVerifying] = useState(false);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const chain = getChain(chainId);

  const handleVerify = async () => {
    if (!sourceAddress.startsWith("0x") || sourceAddress.length !== 42) {
      setError("Source address must be a valid 0x address (42 chars).");
      return;
    }
    if (!newSafeAddress.startsWith("0x") || newSafeAddress.length !== 42) {
      setError("New Safe address must be a valid 0x address (42 chars).");
      return;
    }
    if (sourceAddress.toLowerCase() === newSafeAddress.toLowerCase()) {
      setError("Source and destination addresses cannot be the same.");
      return;
    }

    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    setIsVerifying(true);
    setError(null);
    setResult(null);

    try {
      const base = getApiUrl();
      const res = await fetch(new URL("/api/safe/verify", base).toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oldAddress: sourceAddress, newAddress: newSafeAddress, chainId }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Verification failed.");
      }

      const data: VerificationResult = await res.json();
      setResult(data);

      if (Platform.OS !== "web") {
        Haptics.notificationAsync(
          data.verification.configMatch
            ? Haptics.NotificationFeedbackType.Success
            : Haptics.NotificationFeedbackType.Warning
        );
      }
    } catch (err: any) {
      setError(err.message || "Verification failed. Check both addresses and network.");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleReset = () => {
    setResult(null);
    setError(null);
    setNewSafeAddress("");
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <View style={styles.nav}>
        <Pressable
          onPress={() => {
            if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.back();
          }}
          hitSlop={12}
          style={styles.backBtn}
        >
          <Feather name="arrow-left" size={20} color={Colors.dark.text} />
        </Pressable>
        <View style={styles.navCenter}>
          <Feather name="check-circle" size={16} color={Colors.palette.teal} />
          <Text style={styles.navTitle}>Verify Migration</Text>
        </View>
        {result && (
          <Pressable onPress={handleReset} hitSlop={12}>
            <Feather name="refresh-cw" size={18} color={Colors.dark.textSub} />
          </Pressable>
        )}
        {!result && <View style={{ width: 24 }} />}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Network Selector */}
        <Animated.View entering={FadeInDown.delay(0).duration(350)}>
          <Text style={styles.sectionLabel}>NETWORK</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chainRow}>
            {CHAIN_LIST.map(c => {
              const sel = chainId === c.id;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => {
                    if (Platform.OS !== "web") Haptics.selectionAsync();
                    setChainId(c.id);
                    setResult(null);
                    setError(null);
                  }}
                  style={[styles.chainPill, sel && { borderColor: c.color, backgroundColor: c.color + "14" }]}
                >
                  <View style={[styles.dot, { backgroundColor: c.color }]} />
                  <Text style={[styles.chainPillText, sel && { color: c.color }]}>{c.shortName}</Text>
                  {sel && <Feather name="check" size={10} color={c.color} />}
                </Pressable>
              );
            })}
          </ScrollView>
        </Animated.View>

        {/* Source Safe */}
        <Animated.View entering={FadeInDown.delay(60).duration(350)}>
          <Text style={styles.sectionLabel}>SOURCE SAFE (ORIGINAL)</Text>
          <View style={[styles.inputWrap, styles.inputWrapFocus]}>
            <View style={[styles.dot, { backgroundColor: chain.color }]} />
            <TextInput
              style={styles.input}
              value={sourceAddress}
              onChangeText={t => { setSourceAddress(t); setResult(null); setError(null); }}
              placeholder="0x..."
              placeholderTextColor={Colors.dark.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {activeSafe?.address && sourceAddress !== activeSafe.address && (
              <Pressable
                onPress={() => setSourceAddress(activeSafe.address)}
                style={styles.useActiveBtn}
                hitSlop={8}
              >
                <Text style={styles.useActiveBtnText}>Use Active</Text>
              </Pressable>
            )}
          </View>
        </Animated.View>

        {/* New Safe */}
        <Animated.View entering={FadeInDown.delay(110).duration(350)}>
          <Text style={styles.sectionLabel}>DESTINATION SAFE (NEW)</Text>
          <View style={styles.inputWrap}>
            <Feather name="shield" size={15} color={Colors.dark.textMuted} />
            <TextInput
              style={styles.input}
              value={newSafeAddress}
              onChangeText={t => { setNewSafeAddress(t); setResult(null); setError(null); }}
              placeholder="0x..."
              placeholderTextColor={Colors.dark.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
        </Animated.View>

        {/* Verify Button */}
        <Animated.View entering={FadeInDown.delay(160).duration(350)}>
          <Pressable
            onPress={handleVerify}
            disabled={isVerifying}
            style={({ pressed }) => [
              styles.verifyBtn,
              isVerifying && styles.verifyBtnDisabled,
              pressed && styles.verifyBtnPressed,
            ]}
          >
            {isVerifying ? (
              <ActivityIndicator color={Colors.palette.navy} size="small" />
            ) : (
              <Feather name="check-circle" size={18} color={Colors.palette.navy} />
            )}
            <Text style={styles.verifyBtnText}>
              {isVerifying ? "Verifying on-chain…" : "Verify Configuration"}
            </Text>
          </Pressable>
        </Animated.View>

        {/* Error */}
        {error && (
          <Animated.View entering={FadeInDown.duration(250)} style={styles.errorBanner}>
            <Feather name="alert-circle" size={15} color={Colors.palette.red} />
            <Text style={styles.errorText}>{error}</Text>
          </Animated.View>
        )}

        {/* Result */}
        {result && (
          <Animated.View entering={FadeInDown.duration(350)} style={styles.resultContainer}>
            <Animated.View entering={ZoomIn.delay(80).duration(300)} style={styles.resultHeader}>
              <View style={[styles.resultCircle, { backgroundColor: result.verification.configMatch ? Colors.palette.green : Colors.palette.gold }]}>
                <Feather
                  name={result.verification.configMatch ? "check" : "alert-triangle"}
                  size={26}
                  color={Colors.palette.white}
                />
              </View>
              <Text style={styles.resultTitle}>
                {result.verification.configMatch ? "Configuration Match" : "Mismatch Detected"}
              </Text>
              <Text style={styles.resultDesc}>
                {result.verification.configMatch
                  ? "New Safe has identical owners and threshold — migration verified."
                  : "New Safe configuration differs from the original Safe."}
              </Text>
            </Animated.View>

            {/* Comparison Cards */}
            <Animated.View entering={FadeInDown.delay(100).duration(300)} style={styles.compareCard}>
              <Text style={styles.compareTitle}>Side-by-Side Comparison</Text>
              <CompRow
                label="Owners"
                oldVal={`${result.oldSafe.owners.length}`}
                newVal={`${result.newSafe.owners.length}`}
                match={result.verification.ownersMatch}
              />
              <CompRow
                label="Threshold"
                oldVal={`${result.oldSafe.threshold}/${result.oldSafe.owners.length}`}
                newVal={`${result.newSafe.threshold}/${result.newSafe.owners.length}`}
                match={result.verification.thresholdMatch}
              />
              <CompRow
                label="Balance"
                oldVal={`${parseFloat(result.oldSafe.balance).toFixed(4)} ${chain.symbol}`}
                newVal={`${parseFloat(result.newSafe.balance).toFixed(4)} ${chain.symbol}`}
                neutral
              />
            </Animated.View>

            {/* Owner Addresses */}
            <Animated.View entering={FadeInDown.delay(180).duration(300)} style={styles.ownersCard}>
              <Text style={styles.compareTitle}>Owner Addresses</Text>
              <View style={styles.ownerCols}>
                {[
                  { label: "Original Safe", owners: result.oldSafe.owners },
                  { label: "New Safe", owners: result.newSafe.owners },
                ].map(col => (
                  <View key={col.label} style={styles.ownerCol}>
                    <Text style={styles.colLabel}>{col.label}</Text>
                    {col.owners.map((o, i) => (
                      <Animated.View key={o} entering={FadeInDown.delay(i * 40).duration(200)} style={styles.ownerRow}>
                        <View style={[styles.ownerDot, {
                          backgroundColor: result.verification.ownersMatch
                            ? Colors.palette.green
                            : Colors.palette.red
                        }]} />
                        <Text style={styles.ownerAddr}>{o.slice(0, 6)}…{o.slice(-4)}</Text>
                      </Animated.View>
                    ))}
                  </View>
                ))}
              </View>
            </Animated.View>

            {/* Overall Status */}
            <Animated.View entering={FadeInDown.delay(260).duration(300)}>
              <View style={[styles.overallBadge, {
                backgroundColor: result.verification.configMatch ? Colors.palette.green + "10" : Colors.palette.gold + "10",
                borderColor: result.verification.configMatch ? Colors.palette.green + "25" : Colors.palette.gold + "25",
              }]}>
                <Feather
                  name={result.verification.configMatch ? "shield" : "alert-triangle"}
                  size={15}
                  color={result.verification.configMatch ? Colors.palette.green : Colors.palette.gold}
                />
                <Text style={[styles.overallText, {
                  color: result.verification.configMatch ? Colors.palette.green : Colors.palette.gold
                }]}>
                  {result.verification.configMatch
                    ? "Migration verified — Safe configurations match"
                    : "Review differences before proceeding with migration"}
                </Text>
              </View>
            </Animated.View>
          </Animated.View>
        )}

        {/* Empty state */}
        {!result && !error && !isVerifying && (
          <Animated.View entering={FadeInDown.delay(200).duration(350)} style={styles.emptyState}>
            <View style={styles.emptyIconWrap}>
              <MaterialCommunityIcons name="shield-search" size={40} color={Colors.dark.textMuted} />
            </View>
            <Text style={styles.emptyTitle}>Ready to Verify</Text>
            <Text style={styles.emptyDesc}>
              Enter the original and new Safe addresses above to compare their on-chain configurations.
            </Text>
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

function CompRow({ label, oldVal, newVal, match, neutral }: {
  label: string; oldVal: string; newVal: string; match?: boolean; neutral?: boolean;
}) {
  return (
    <View style={compStyles.row}>
      <View style={compStyles.topRow}>
        <Text style={compStyles.label}>{label}</Text>
        {neutral ? (
          <StatusBadge label="Info" variant="info" />
        ) : (
          <StatusBadge label={match ? "Match" : "Mismatch"} variant={match ? "success" : "error"} />
        )}
      </View>
      <View style={compStyles.vals}>
        {[{ l: "Original", v: oldVal }, { l: "New", v: newVal }].map(item => (
          <View key={item.l} style={compStyles.valBlock}>
            <Text style={compStyles.valLabel}>{item.l}</Text>
            <Text style={compStyles.val}>{item.v}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const compStyles = StyleSheet.create({
  row: {
    paddingVertical: 13, borderBottomWidth: 1,
    borderBottomColor: Colors.dark.divider, gap: 8,
  },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  label: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.dark.text },
  vals: { flexDirection: "row", gap: 10 },
  valBlock: {
    flex: 1, backgroundColor: Colors.dark.surfaceHigh,
    borderRadius: 10, padding: 10, gap: 3,
    borderWidth: 1, borderColor: Colors.dark.border,
  },
  valLabel: { fontFamily: "Inter_500Medium", fontSize: 10, color: Colors.dark.textMuted, textTransform: "uppercase" as const },
  val: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.dark.text },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.bg },
  nav: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 20, paddingVertical: 14,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: Colors.dark.surface, borderWidth: 1, borderColor: Colors.dark.border,
    alignItems: "center", justifyContent: "center",
  },
  navCenter: { flexDirection: "row", alignItems: "center", gap: 7 },
  navTitle: { fontFamily: "Inter_600SemiBold", fontSize: 17, color: Colors.dark.text },
  scrollContent: { padding: 20, gap: 16 },

  sectionLabel: {
    fontFamily: "Inter_600SemiBold", fontSize: 10, color: Colors.dark.textMuted,
    letterSpacing: 1.2, textTransform: "uppercase", marginBottom: 8,
  },
  chainRow: { gap: 8 },
  chainPill: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20,
    backgroundColor: Colors.dark.surface, borderWidth: 1, borderColor: Colors.dark.border,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  chainPillText: { fontFamily: "Inter_600SemiBold", fontSize: 12, color: Colors.dark.textSub },

  inputWrap: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: Colors.dark.surface, borderRadius: 14,
    paddingHorizontal: 14, borderWidth: 1, borderColor: Colors.dark.border,
  },
  inputWrapFocus: { borderColor: Colors.dark.border },
  input: {
    fontFamily: "Inter_400Regular", fontSize: 14,
    color: Colors.dark.text, paddingVertical: 14, flex: 1,
  },
  useActiveBtn: {
    backgroundColor: Colors.palette.gold + "18", paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: 8, borderWidth: 1, borderColor: Colors.palette.gold + "30",
  },
  useActiveBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 11, color: Colors.palette.gold },

  verifyBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
    backgroundColor: Colors.palette.gold, paddingVertical: 17, borderRadius: 16,
  },
  verifyBtnDisabled: { opacity: 0.5 },
  verifyBtnPressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  verifyBtnText: { fontFamily: "Inter_700Bold", fontSize: 16, color: Colors.palette.navy },

  errorBanner: {
    flexDirection: "row", alignItems: "flex-start", gap: 10,
    backgroundColor: Colors.palette.red + "10", padding: 14,
    borderRadius: 12, borderWidth: 1, borderColor: Colors.palette.red + "20",
  },
  errorText: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.palette.red, flex: 1 },

  resultContainer: { gap: 14 },
  resultHeader: { alignItems: "center", gap: 8, paddingVertical: 16 },
  resultCircle: {
    width: 60, height: 60, borderRadius: 30,
    alignItems: "center", justifyContent: "center", marginBottom: 4,
  },
  resultTitle: { fontFamily: "Inter_700Bold", fontSize: 20, color: Colors.dark.text },
  resultDesc: {
    fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.dark.textSub,
    textAlign: "center", paddingHorizontal: 24, lineHeight: 19,
  },

  compareCard: {
    backgroundColor: Colors.dark.surface, borderRadius: 18,
    padding: 16, borderWidth: 1, borderColor: Colors.dark.border,
  },
  compareTitle: { fontFamily: "Inter_700Bold", fontSize: 15, color: Colors.dark.text, marginBottom: 2 },

  ownersCard: {
    backgroundColor: Colors.dark.surface, borderRadius: 18,
    padding: 16, borderWidth: 1, borderColor: Colors.dark.border, gap: 12,
  },
  ownerCols: { flexDirection: "row", gap: 10 },
  ownerCol: { flex: 1, gap: 7 },
  colLabel: { fontFamily: "Inter_600SemiBold", fontSize: 11, color: Colors.dark.textMuted, textTransform: "uppercase" as const, marginBottom: 2 },
  ownerRow: {
    flexDirection: "row", alignItems: "center", gap: 7,
    backgroundColor: Colors.dark.surfaceHigh, borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 8,
    borderWidth: 1, borderColor: Colors.dark.border,
  },
  ownerDot: { width: 6, height: 6, borderRadius: 3, flexShrink: 0 },
  ownerAddr: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.dark.text },

  overallBadge: {
    flexDirection: "row", alignItems: "center", gap: 10,
    padding: 14, borderRadius: 14, borderWidth: 1,
  },
  overallText: { fontFamily: "Inter_500Medium", fontSize: 13, flex: 1, lineHeight: 18 },

  emptyState: { alignItems: "center", gap: 10, paddingTop: 32, paddingBottom: 20 },
  emptyIconWrap: {
    width: 72, height: 72, borderRadius: 20,
    backgroundColor: Colors.dark.surface, alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: Colors.dark.border, marginBottom: 4,
  },
  emptyTitle: { fontFamily: "Inter_600SemiBold", fontSize: 18, color: Colors.dark.textSub },
  emptyDesc: {
    fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.dark.textMuted,
    textAlign: "center", lineHeight: 19, paddingHorizontal: 24,
  },
});
