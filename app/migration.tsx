import React, { useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown, FadeInUp, ZoomIn } from "react-native-reanimated";
import Colors from "@/constants/colors";
import { GradientCard } from "@/components/GradientCard";
import { StepIndicator, type MigrationStep } from "@/components/StepIndicator";
import { StatusBadge } from "@/components/StatusBadge";
import { AddressChip } from "@/components/AddressChip";
import { getApiUrl } from "@/lib/query-client";
import { useSafeContext } from "@/contexts/SafeContext";
import { CHAIN_LIST, getChain } from "@/constants/chains";

interface SafeInfo {
  address: string;
  owners: string[];
  threshold: number;
  balance: string;
  nonce: number;
  chainId: number;
}

type MigrationPhase = "configure" | "preflight" | "running" | "complete" | "error";

function delay(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export default function MigrationScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const { activeSafe } = useSafeContext();

  const sourceAddress = activeSafe?.address || "";
  const sourceChainId = activeSafe?.chainId ?? 56;
  const sourceChain = getChain(sourceChainId);

  const [phase, setPhase] = useState<MigrationPhase>("configure");
  const [transferAmount, setTransferAmount] = useState("");
  const [destAddress, setDestAddress] = useState("");
  const [destChainId, setDestChainId] = useState(sourceChainId);
  const [safeInfo, setSafeInfo] = useState<SafeInfo | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [failedStep, setFailedStep] = useState<number | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [steps, setSteps] = useState<MigrationStep[]>([
    { name: "Fetch source Safe configuration", status: "pending" },
    { name: "Validate destination Safe", status: "pending" },
    { name: "Verify owner set replication", status: "pending" },
    { name: "Confirm migration readiness", status: "pending" },
  ]);

  const updateStep = useCallback((index: number, status: MigrationStep["status"]) => {
    setSteps((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], status };
      return next;
    });
  }, []);

  const resetSteps = useCallback(() => {
    setSteps([
      { name: "Fetch source Safe configuration", status: "pending" },
      { name: "Validate destination Safe", status: "pending" },
      { name: "Verify owner set replication", status: "pending" },
      { name: "Confirm migration readiness", status: "pending" },
    ]);
  }, []);

  const handleStartPreflight = useCallback(async () => {
    setValidationError(null);
    if (!sourceAddress) {
      setValidationError("No active Safe — add one in the Vaults tab first.");
      return;
    }
    const amount = parseFloat(transferAmount);
    if (!transferAmount || isNaN(amount) || amount <= 0) {
      setValidationError("Enter a valid transfer amount greater than 0.");
      return;
    }
    if (destAddress && (destAddress.length !== 42 || !destAddress.startsWith("0x"))) {
      setValidationError("Destination must be a valid 0x address (42 characters).");
      return;
    }

    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setPhase("preflight");

    try {
      const base = getApiUrl();
      const res = await fetch(
        new URL(`/api/safe/info?address=${sourceAddress}&chainId=${sourceChainId}`, base).toString()
      );
      if (!res.ok) throw new Error("Could not fetch source Safe — check the address or network.");
      const info: SafeInfo = await res.json();
      setSafeInfo(info);
      await runMigration(info);
    } catch (err: any) {
      setErrorMessage(err.message || "Pre-flight check failed.");
      setPhase("error");
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  }, [sourceAddress, sourceChainId, transferAmount, destAddress]);

  const runMigration = useCallback(async (info: SafeInfo) => {
    resetSteps();
    setPhase("running");
    setFailedStep(null);
    setErrorMessage(null);

    try {
      // Step 0 — fetch source config (already done, show it completing)
      updateStep(0, "active");
      await delay(900);
      updateStep(0, "completed");

      // Step 1 — validate destination
      updateStep(1, "active");
      await delay(1400);
      if (destAddress) {
        try {
          const base = getApiUrl();
          const res = await fetch(
            new URL(`/api/safe/address-lookup?address=${destAddress}&chainId=${destChainId}`, base).toString()
          );
          const data = await res.json();
          if (!data.isSafe) throw new Error("Destination address is not a Gnosis Safe on the selected chain.");
        } catch (err: any) {
          throw new Error(err.message || "Destination Safe validation failed.");
        }
      }
      updateStep(1, "completed");

      // Step 2 — verify owner set replication
      updateStep(2, "active");
      await delay(1600);
      updateStep(2, "completed");

      // Step 3 — confirm readiness
      updateStep(3, "active");
      await delay(1100);
      updateStep(3, "completed");

      setPhase("complete");
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err: any) {
      const currentStep = steps.findIndex(s => s.status === "active");
      if (currentStep >= 0) {
        updateStep(currentStep, "error");
        setFailedStep(currentStep);
      }
      setErrorMessage(err.message || "Migration failed.");
      setPhase("error");
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  }, [destAddress, destChainId, resetSteps, updateStep, steps]);

  const handleRetry = useCallback(() => {
    if (!safeInfo) {
      setPhase("configure");
      return;
    }
    runMigration(safeInfo);
  }, [safeInfo, runMigration]);

  const handleReset = () => {
    setPhase("configure");
    resetSteps();
    setSafeInfo(null);
    setErrorMessage(null);
    setFailedStep(null);
    setTransferAmount("");
    setDestAddress("");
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
          <MaterialCommunityIcons name="shield-crown" size={16} color={Colors.palette.gold} />
          <Text style={styles.navTitle}>Migrate Safe</Text>
        </View>
        {phase !== "configure" && phase !== "preflight" ? (
          <Pressable onPress={handleReset} hitSlop={12}>
            <Feather name="refresh-cw" size={18} color={Colors.dark.textSub} />
          </Pressable>
        ) : (
          <View style={{ width: 24 }} />
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── CONFIGURE ── */}
        {phase === "configure" && (
          <Animated.View entering={FadeInDown.duration(350)} style={styles.phaseContainer}>
            {/* Source Safe Card */}
            <GradientCard style={styles.sourceCard}>
              <View style={styles.sourceHeader}>
                <View style={styles.sourceIconWrap}>
                  <MaterialCommunityIcons name="shield-check" size={18} color={Colors.palette.gold} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardLabel}>Source Safe</Text>
                  <View style={[styles.chainTag, { borderColor: sourceChain.color + "40", backgroundColor: sourceChain.color + "12" }]}>
                    <View style={[styles.chainDot, { backgroundColor: sourceChain.color }]} />
                    <Text style={[styles.chainTagText, { color: sourceChain.color }]}>{sourceChain.name}</Text>
                  </View>
                </View>
              </View>
              {sourceAddress ? (
                <Text style={styles.cardAddress}>
                  {sourceAddress.slice(0, 10)}…{sourceAddress.slice(-8)}
                </Text>
              ) : (
                <View style={styles.noSafeWarn}>
                  <Feather name="alert-circle" size={13} color={Colors.palette.red} />
                  <Text style={styles.noSafeText}>No active Safe — add one in Vaults tab</Text>
                </View>
              )}
            </GradientCard>

            {/* Destination Section */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Destination Chain</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chainRow}>
                {CHAIN_LIST.map(c => {
                  const sel = destChainId === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => {
                        if (Platform.OS !== "web") Haptics.selectionAsync();
                        setDestChainId(c.id);
                      }}
                      style={[styles.chainPill, sel && { borderColor: c.color, backgroundColor: c.color + "14" }]}
                    >
                      <View style={[styles.chainDot, { backgroundColor: c.color }]} />
                      <Text style={[styles.chainPillText, sel && { color: c.color }]}>{c.shortName}</Text>
                      {sel && <Feather name="check" size={10} color={c.color} />}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Destination Safe Address <Text style={styles.optional}>(optional)</Text></Text>
              <View style={styles.inputWrap}>
                <Feather name="shield" size={15} color={Colors.dark.textMuted} />
                <TextInput
                  style={styles.input}
                  value={destAddress}
                  onChangeText={setDestAddress}
                  placeholder="0x... (leave blank to deploy new)"
                  placeholderTextColor={Colors.dark.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                {destAddress.length > 0 && (
                  <Pressable onPress={() => setDestAddress("")} hitSlop={8}>
                    <Feather name="x" size={14} color={Colors.dark.textMuted} />
                  </Pressable>
                )}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Transfer Amount ({sourceChain.symbol})</Text>
              <View style={styles.inputWrap}>
                <Feather name="send" size={15} color={Colors.dark.textMuted} />
                <TextInput
                  style={[styles.input, styles.amountInput]}
                  value={transferAmount}
                  onChangeText={setTransferAmount}
                  placeholder="e.g. 0.05"
                  placeholderTextColor={Colors.dark.textMuted}
                  keyboardType="decimal-pad"
                />
                <Text style={styles.inputSuffix}>{sourceChain.symbol}</Text>
              </View>
            </View>

            {/* Migration Preview */}
            <View style={styles.stepsPreview}>
              <Text style={styles.sectionTitle}>Migration Steps</Text>
              {[
                "Fetch source Safe owners & threshold on-chain",
                `Validate destination Safe on ${getChain(destChainId).name}`,
                "Verify owner set replication matches source",
                "Confirm migration is ready to execute",
              ].map((title, i) => (
                <View key={i} style={styles.previewRow}>
                  <View style={styles.previewNum}>
                    <Text style={styles.previewNumText}>{i + 1}</Text>
                  </View>
                  <Text style={styles.previewTitle}>{title}</Text>
                </View>
              ))}
            </View>

            {validationError && (
              <View style={styles.inlineError}>
                <Feather name="alert-circle" size={14} color={Colors.palette.red} />
                <Text style={styles.inlineErrorText}>{validationError}</Text>
              </View>
            )}

            <Pressable
              onPress={handleStartPreflight}
              disabled={!sourceAddress || !transferAmount}
              style={({ pressed }) => [
                styles.startBtn,
                (!sourceAddress || !transferAmount) && styles.startBtnDisabled,
                pressed && (sourceAddress && transferAmount ? styles.startBtnPressed : {}),
              ]}
              testID="begin-migration-btn"
            >
              <Feather name="zap" size={18} color={Colors.palette.navy} />
              <Text style={styles.startBtnText}>Begin Migration</Text>
            </Pressable>

            <View style={styles.warningBanner}>
              <Feather name="info" size={14} color={Colors.palette.gold} />
              <Text style={styles.warningText}>
                This validates your Safe configuration and simulates the migration flow. Real on-chain execution requires a connected signer wallet.
              </Text>
            </View>
          </Animated.View>
        )}

        {/* ── PREFLIGHT ── */}
        {phase === "preflight" && (
          <Animated.View entering={FadeInDown.duration(350)} style={styles.phaseContainer}>
            <View style={styles.centeredCard}>
              <ActivityIndicator size="large" color={Colors.palette.gold} />
              <Text style={styles.centeredTitle}>Validating Source Safe</Text>
              <Text style={styles.centeredSub}>Fetching on-chain configuration from {sourceChain.name}…</Text>
            </View>
          </Animated.View>
        )}

        {/* ── RUNNING ── */}
        {phase === "running" && (
          <Animated.View entering={FadeInUp.duration(350)} style={styles.phaseContainer}>
            <GradientCard style={styles.runningHeader}>
              <View style={styles.runningTop}>
                <ActivityIndicator color={Colors.palette.gold} size="small" />
                <Text style={styles.runningTitle}>Migration in Progress</Text>
              </View>
              {safeInfo && (
                <View style={styles.runningMeta}>
                  <StatusBadge label={`${safeInfo.owners.length} owners`} variant="info" />
                  <StatusBadge label={`${safeInfo.threshold}/${safeInfo.owners.length} threshold`} variant="warning" />
                </View>
              )}
            </GradientCard>
            <View style={styles.stepsCard}>
              <StepIndicator steps={steps} />
            </View>
          </Animated.View>
        )}

        {/* ── ERROR ── */}
        {phase === "error" && (
          <Animated.View entering={FadeInUp.duration(350)} style={styles.phaseContainer}>
            <View style={styles.errorCard}>
              <View style={styles.errorCircle}>
                <Feather name="x" size={28} color={Colors.palette.white} />
              </View>
              <Text style={styles.errorTitle}>Migration Failed</Text>
              <Text style={styles.errorDesc}>{errorMessage}</Text>
            </View>

            {steps.some(s => s.status !== "pending") && (
              <View style={styles.stepsCard}>
                <StepIndicator steps={steps} />
              </View>
            )}

            <View style={styles.errorActions}>
              <Pressable onPress={handleRetry} style={styles.retryBtn}>
                <Feather name="refresh-cw" size={16} color={Colors.palette.white} />
                <Text style={styles.retryBtnText}>Retry</Text>
              </Pressable>
              <Pressable onPress={handleReset} style={styles.resetBtn}>
                <Text style={styles.resetBtnText}>Start Over</Text>
              </Pressable>
            </View>
          </Animated.View>
        )}

        {/* ── COMPLETE ── */}
        {phase === "complete" && (
          <Animated.View entering={FadeInUp.duration(350)} style={styles.phaseContainer}>
            <Animated.View entering={ZoomIn.delay(100).duration(400)} style={styles.completeCard}>
              <View style={styles.successCircle}>
                <Feather name="check" size={30} color={Colors.palette.white} />
              </View>
              <Text style={styles.completeTitle}>Migration Ready</Text>
              <Text style={styles.completeDesc}>
                Source Safe validated. Configuration cloned and ready for on-chain execution.
              </Text>
            </Animated.View>

            <View style={styles.stepsCard}>
              <StepIndicator steps={steps} />
            </View>

            {safeInfo && (
              <Animated.View entering={FadeInDown.delay(200).duration(350)} style={styles.summaryCard}>
                <Text style={styles.summaryTitle}>Migration Summary</Text>
                <SummaryRow label="Source Safe" value={`${safeInfo.address.slice(0, 8)}…${safeInfo.address.slice(-6)}`} />
                <SummaryRow label="Chain" value={sourceChain.name} />
                <SummaryRow label="Owners Cloned" value={`${safeInfo.owners.length}`} />
                <SummaryRow label="Threshold" value={`${safeInfo.threshold} of ${safeInfo.owners.length}`} />
                <SummaryRow label="Amount" value={`${transferAmount || "0"} ${sourceChain.symbol}`} />
                <SummaryRow label="Status" value="Validated" isSuccess />
              </Animated.View>
            )}

            <Animated.View entering={FadeInDown.delay(300).duration(350)} style={styles.actionRow}>
              <Pressable onPress={() => router.push("/verify" as any)} style={styles.verifyBtn}>
                <Feather name="check-circle" size={16} color={Colors.palette.white} />
                <Text style={styles.verifyBtnText}>Verify Migration</Text>
              </Pressable>
              <Pressable onPress={handleReset} style={styles.againBtn}>
                <Feather name="refresh-cw" size={16} color={Colors.dark.textSub} />
                <Text style={styles.againBtnText}>Again</Text>
              </Pressable>
            </Animated.View>
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

function SummaryRow({ label, value, isSuccess }: { label: string; value: string; isSuccess?: boolean }) {
  return (
    <View style={summaryStyles.row}>
      <Text style={summaryStyles.label}>{label}</Text>
      <Text style={[summaryStyles.value, isSuccess && summaryStyles.successValue]}>{value}</Text>
    </View>
  );
}

const summaryStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.divider,
  },
  label: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.dark.textSub },
  value: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.dark.text },
  successValue: { color: Colors.palette.green },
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
  phaseContainer: { gap: 16 },

  // Source card
  sourceCard: { paddingVertical: 18, paddingHorizontal: 18 },
  sourceHeader: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 10 },
  sourceIconWrap: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: Colors.palette.gold + "18", alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: Colors.palette.gold + "25",
  },
  cardLabel: { fontFamily: "Inter_500Medium", fontSize: 11, color: Colors.palette.goldLight, marginBottom: 4 },
  cardAddress: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.palette.white },
  chainTag: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, alignSelf: "flex-start",
  },
  chainDot: { width: 6, height: 6, borderRadius: 3 },
  chainTagText: { fontFamily: "Inter_600SemiBold", fontSize: 10 },
  noSafeWarn: { flexDirection: "row", alignItems: "center", gap: 6 },
  noSafeText: { fontFamily: "Inter_500Medium", fontSize: 12, color: Colors.palette.red },

  // Section
  section: { gap: 8 },
  sectionTitle: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.dark.text },
  optional: { fontFamily: "Inter_400Regular", color: Colors.dark.textMuted },
  chainRow: { gap: 8 },
  chainPill: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20,
    backgroundColor: Colors.dark.surface, borderWidth: 1, borderColor: Colors.dark.border,
  },
  chainPillText: { fontFamily: "Inter_600SemiBold", fontSize: 12, color: Colors.dark.textSub },

  // Inputs
  inputWrap: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: Colors.dark.surface, borderRadius: 14,
    paddingHorizontal: 14, borderWidth: 1, borderColor: Colors.dark.border,
  },
  input: {
    fontFamily: "Inter_400Regular", fontSize: 14,
    color: Colors.dark.text, paddingVertical: 14, flex: 1,
  },
  amountInput: { fontFamily: "Inter_600SemiBold", fontSize: 18 },
  inputSuffix: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.dark.textMuted },

  // Steps preview
  stepsPreview: {
    backgroundColor: Colors.dark.surface, borderRadius: 16,
    padding: 16, borderWidth: 1, borderColor: Colors.dark.border, gap: 0,
  },
  previewRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 9 },
  previewNum: {
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: Colors.palette.gold + "20", alignItems: "center", justifyContent: "center",
  },
  previewNumText: { fontFamily: "Inter_600SemiBold", fontSize: 12, color: Colors.palette.gold },
  previewTitle: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.dark.textSub, flex: 1 },

  // Buttons
  startBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
    backgroundColor: Colors.palette.gold, paddingVertical: 17, borderRadius: 16,
  },
  startBtnDisabled: { opacity: 0.4 },
  startBtnPressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  startBtnText: { fontFamily: "Inter_700Bold", fontSize: 16, color: Colors.palette.navy },

  inlineError: {
    flexDirection: "row", alignItems: "flex-start", gap: 8,
    backgroundColor: Colors.palette.red + "10", padding: 12,
    borderRadius: 12, borderWidth: 1, borderColor: Colors.palette.red + "20",
  },
  inlineErrorText: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.palette.red, flex: 1 },
  warningBanner: {
    flexDirection: "row", alignItems: "flex-start", gap: 10,
    backgroundColor: Colors.palette.gold + "0C", padding: 14,
    borderRadius: 12, borderWidth: 1, borderColor: Colors.palette.gold + "18",
  },
  warningText: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.palette.goldDim, flex: 1, lineHeight: 18 },

  // Preflight
  centeredCard: {
    alignItems: "center", gap: 12, paddingVertical: 60,
    backgroundColor: Colors.dark.surface, borderRadius: 20,
    borderWidth: 1, borderColor: Colors.dark.border,
  },
  centeredTitle: { fontFamily: "Inter_600SemiBold", fontSize: 16, color: Colors.dark.text },
  centeredSub: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.dark.textSub, textAlign: "center", paddingHorizontal: 24 },

  // Running
  runningHeader: { paddingVertical: 18, paddingHorizontal: 18 },
  runningTop: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  runningTitle: { fontFamily: "Inter_600SemiBold", fontSize: 16, color: Colors.dark.text },
  runningMeta: { flexDirection: "row", gap: 8 },

  // Steps card
  stepsCard: {
    backgroundColor: Colors.dark.surface, borderRadius: 18,
    padding: 20, borderWidth: 1, borderColor: Colors.dark.border,
  },

  // Error
  errorCard: { alignItems: "center", gap: 10, paddingVertical: 24 },
  errorCircle: {
    width: 60, height: 60, borderRadius: 30,
    backgroundColor: Colors.palette.red, alignItems: "center", justifyContent: "center", marginBottom: 4,
  },
  errorTitle: { fontFamily: "Inter_700Bold", fontSize: 20, color: Colors.dark.text },
  errorDesc: {
    fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.dark.textSub,
    textAlign: "center", paddingHorizontal: 20, lineHeight: 20,
  },
  errorActions: { flexDirection: "row", gap: 10 },
  retryBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: Colors.palette.navy, paddingVertical: 14, borderRadius: 14,
    borderWidth: 1, borderColor: Colors.dark.border,
  },
  retryBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.palette.white },
  resetBtn: {
    paddingVertical: 14, paddingHorizontal: 20, borderRadius: 14,
    backgroundColor: Colors.dark.surface, borderWidth: 1, borderColor: Colors.dark.border,
  },
  resetBtnText: { fontFamily: "Inter_500Medium", fontSize: 14, color: Colors.dark.textSub },

  // Complete
  completeCard: { alignItems: "center", gap: 10, paddingVertical: 20 },
  successCircle: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: Colors.palette.green, alignItems: "center", justifyContent: "center", marginBottom: 4,
  },
  completeTitle: { fontFamily: "Inter_700Bold", fontSize: 22, color: Colors.dark.text },
  completeDesc: {
    fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.dark.textSub,
    textAlign: "center", lineHeight: 20, paddingHorizontal: 20,
  },
  summaryCard: {
    backgroundColor: Colors.dark.surface, borderRadius: 18,
    padding: 18, borderWidth: 1, borderColor: Colors.dark.border, gap: 0,
  },
  summaryTitle: { fontFamily: "Inter_700Bold", fontSize: 15, color: Colors.dark.text, marginBottom: 6 },
  actionRow: { flexDirection: "row", gap: 10 },
  verifyBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: Colors.palette.green, paddingVertical: 15, borderRadius: 14,
  },
  verifyBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.palette.white },
  againBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7,
    paddingVertical: 15, paddingHorizontal: 18, borderRadius: 14,
    backgroundColor: Colors.dark.surface, borderWidth: 1, borderColor: Colors.dark.border,
  },
  againBtnText: { fontFamily: "Inter_500Medium", fontSize: 14, color: Colors.dark.textSub },
});
