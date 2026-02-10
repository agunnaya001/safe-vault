import React, { useState, useCallback } from "react";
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
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import Colors from "@/constants/colors";
import { GradientCard } from "@/components/GradientCard";
import { StepIndicator, type MigrationStep } from "@/components/StepIndicator";
import { StatusBadge } from "@/components/StatusBadge";
import { getApiUrl } from "@/lib/query-client";

const OLD_SAFE = "0x31e148CC048cab695cE180f7d503F65C52A02E13";

interface SafeInfo {
  address: string;
  owners: string[];
  threshold: number;
  balance: string;
  nonce: number;
}

type MigrationPhase = "configure" | "running" | "complete" | "error";

export default function MigrationScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const [phase, setPhase] = useState<MigrationPhase>("configure");
  const [transferAmount, setTransferAmount] = useState("0.01");
  const [steps, setSteps] = useState<MigrationStep[]>([
    { name: "Read owners & threshold", status: "pending" },
    { name: "Deploy new Safe", status: "pending" },
    { name: "Transfer BNB", status: "pending" },
    { name: "Verify migration", status: "pending" },
  ]);

  const safeQuery = useQuery<SafeInfo>({
    queryKey: ["/api/safe/info"],
    queryFn: async () => {
      const base = getApiUrl();
      const url = new URL(`/api/safe/info?address=${OLD_SAFE}`, base);
      const res = await fetch(url.toString());
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  const safe = safeQuery.data;

  const updateStep = useCallback((index: number, status: MigrationStep["status"]) => {
    setSteps((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], status };
      return next;
    });
  }, []);

  const simulateMigration = useCallback(async () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    setPhase("running");

    updateStep(0, "active");
    await delay(1500);
    updateStep(0, "completed");

    updateStep(1, "active");
    await delay(2000);
    updateStep(1, "completed");

    updateStep(2, "active");
    await delay(1800);
    updateStep(2, "completed");

    updateStep(3, "active");
    await delay(1200);
    updateStep(3, "completed");

    setPhase("complete");
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [updateStep]);

  const handleStartMigration = () => {
    const amount = parseFloat(transferAmount);
    if (isNaN(amount) || amount <= 0) {
      if (Platform.OS === "web") {
        alert("Please enter a valid transfer amount");
      } else {
        Alert.alert("Invalid Amount", "Please enter a valid transfer amount");
      }
      return;
    }
    simulateMigration();
  };

  const handleBack = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    router.back();
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <View style={styles.nav}>
        <Pressable onPress={handleBack} hitSlop={12}>
          <Feather name="arrow-left" size={24} color={Colors.palette.gray900} />
        </Pressable>
        <Text style={styles.navTitle}>Migrate Safe</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
      >
        {phase === "configure" && (
          <Animated.View entering={FadeInDown.duration(400)} style={styles.phaseContainer}>
            <GradientCard>
              <Text style={styles.cardLabel}>Source Safe</Text>
              <Text style={styles.cardAddress}>
                {OLD_SAFE.slice(0, 10)}...{OLD_SAFE.slice(-8)}
              </Text>
              <View style={styles.cardMeta}>
                <StatusBadge label={`${safe?.owners.length || "-"} owners`} variant="info" />
                <StatusBadge
                  label={`Threshold: ${safe?.threshold || "-"}`}
                  variant="warning"
                />
              </View>
            </GradientCard>

            <View style={styles.configSection}>
              <Text style={styles.configLabel}>Transfer Amount (BNB)</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  value={transferAmount}
                  onChangeText={setTransferAmount}
                  keyboardType="decimal-pad"
                  placeholder="0.01"
                  placeholderTextColor={Colors.palette.gray400}
                />
                <Text style={styles.inputSuffix}>BNB</Text>
              </View>
              <Text style={styles.configHint}>
                Available: {parseFloat(safe?.balance || "0").toFixed(4)} BNB
              </Text>
            </View>

            <View style={styles.configSection}>
              <Text style={styles.configLabel}>Migration Steps</Text>
              <View style={styles.previewSteps}>
                <PreviewStep number={1} title="Clone owners & threshold from current Safe" />
                <PreviewStep number={2} title="Deploy new Safe with identical configuration" />
                <PreviewStep number={3} title={`Transfer ${transferAmount} BNB to new Safe`} />
                <PreviewStep number={4} title="Verify new Safe owners, threshold & balance" />
              </View>
            </View>

            <Pressable
              onPress={handleStartMigration}
              style={({ pressed }) => [
                styles.startButton,
                pressed && styles.startButtonPressed,
              ]}
            >
              <Feather name="play" size={20} color={Colors.palette.white} />
              <Text style={styles.startButtonText}>Start Migration</Text>
            </Pressable>

            <View style={styles.warningBanner}>
              <Feather name="alert-triangle" size={16} color={Colors.palette.gold} />
              <Text style={styles.warningText}>
                This is a simulation. In production, connect your wallet via PRIVATE_KEY in .env to execute real transactions.
              </Text>
            </View>
          </Animated.View>
        )}

        {phase === "running" && (
          <Animated.View entering={FadeInUp.duration(400)} style={styles.phaseContainer}>
            <View style={styles.runningHeader}>
              <ActivityIndicator color={Colors.palette.gold} size="small" />
              <Text style={styles.runningTitle}>Migration in Progress</Text>
            </View>
            <View style={styles.stepsCard}>
              <StepIndicator steps={steps} />
            </View>
          </Animated.View>
        )}

        {phase === "complete" && (
          <Animated.View entering={FadeInUp.duration(400)} style={styles.phaseContainer}>
            <View style={styles.completeCard}>
              <View style={styles.checkCircle}>
                <Feather name="check" size={32} color={Colors.palette.white} />
              </View>
              <Text style={styles.completeTitle}>Migration Complete</Text>
              <Text style={styles.completeDesc}>
                Safe configuration has been successfully cloned and funds transferred.
              </Text>
            </View>

            <View style={styles.stepsCard}>
              <StepIndicator steps={steps} />
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>Summary</Text>
              <SummaryRow label="Owners Cloned" value={`${safe?.owners.length || 0}`} />
              <SummaryRow label="Threshold" value={`${safe?.threshold || 0} of ${safe?.owners.length || 0}`} />
              <SummaryRow label="BNB Transferred" value={`${transferAmount} BNB`} />
              <SummaryRow label="Status" value="Verified" isSuccess />
            </View>

            <Pressable
              onPress={() => router.push("/verify" as any)}
              style={({ pressed }) => [styles.verifyButton, pressed && { opacity: 0.9 }]}
            >
              <Feather name="check-circle" size={18} color={Colors.palette.white} />
              <Text style={styles.verifyButtonText}>View Verification</Text>
            </Pressable>
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

function PreviewStep({ number, title }: { number: number; title: string }) {
  return (
    <View style={previewStyles.row}>
      <View style={previewStyles.numberCircle}>
        <Text style={previewStyles.number}>{number}</Text>
      </View>
      <Text style={previewStyles.title}>{title}</Text>
    </View>
  );
}

function SummaryRow({
  label,
  value,
  isSuccess,
}: {
  label: string;
  value: string;
  isSuccess?: boolean;
}) {
  return (
    <View style={summaryStyles.row}>
      <Text style={summaryStyles.label}>{label}</Text>
      <Text style={[summaryStyles.value, isSuccess && summaryStyles.successValue]}>
        {value}
      </Text>
    </View>
  );
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const previewStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  numberCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.palette.gold + "20",
    alignItems: "center",
    justifyContent: "center",
  },
  number: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.palette.gold,
  },
  title: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.gray700,
    flex: 1,
  },
});

const summaryStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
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
  successValue: {
    color: Colors.palette.green,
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
  },
  phaseContainer: {
    gap: 20,
  },
  cardLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.goldLight,
    marginBottom: 6,
  },
  cardAddress: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.white,
    marginBottom: 12,
  },
  cardMeta: {
    flexDirection: "row",
    gap: 8,
  },
  configSection: {
    gap: 8,
  },
  configLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.gray900,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.palette.gray200,
    paddingHorizontal: 16,
    gap: 8,
  },
  input: {
    flex: 1,
    fontFamily: "Inter_600SemiBold",
    fontSize: 18,
    color: Colors.palette.gray900,
    paddingVertical: 16,
  },
  inputSuffix: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.gray400,
  },
  configHint: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.gray400,
  },
  previewSteps: {
    backgroundColor: Colors.light.surface,
    borderRadius: 14,
    padding: 12,
  },
  startButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: Colors.palette.navy,
    paddingVertical: 18,
    borderRadius: 16,
    shadowColor: Colors.palette.navy,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 4,
  },
  startButtonPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  startButtonText: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: Colors.palette.white,
  },
  warningBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: Colors.palette.gold + "10",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.palette.gold + "20",
  },
  warningText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.goldDim,
    flex: 1,
    lineHeight: 18,
  },
  runningHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 8,
  },
  runningTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.palette.gray900,
  },
  stepsCard: {
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  completeCard: {
    alignItems: "center",
    gap: 12,
    paddingVertical: 20,
  },
  checkCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.palette.green,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  completeTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 22,
    color: Colors.palette.gray900,
  },
  completeDesc: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.gray500,
    textAlign: "center",
    lineHeight: 20,
  },
  summaryCard: {
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  summaryTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: Colors.palette.gray900,
    marginBottom: 4,
  },
  verifyButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.palette.green,
    paddingVertical: 16,
    borderRadius: 14,
  },
  verifyButtonText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.white,
  },
});
