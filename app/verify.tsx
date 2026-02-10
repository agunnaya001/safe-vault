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
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown } from "react-native-reanimated";
import Colors from "@/constants/colors";
import { GradientCard } from "@/components/GradientCard";
import { StatusBadge } from "@/components/StatusBadge";
import { getApiUrl } from "@/lib/query-client";

const OLD_SAFE = "0x31e148CC048cab695cE180f7d503F65C52A02E13";

interface VerificationResult {
  oldSafe: {
    address: string;
    owners: string[];
    threshold: number;
    balance: string;
  };
  newSafe: {
    address: string;
    owners: string[];
    threshold: number;
    balance: string;
  };
  verification: {
    ownersMatch: boolean;
    thresholdMatch: boolean;
    configMatch: boolean;
  };
}

export default function VerifyScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const [newSafeAddress, setNewSafeAddress] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleVerify = async () => {
    if (!newSafeAddress.startsWith("0x") || newSafeAddress.length !== 42) {
      setError("Please enter a valid Ethereum address (0x...)");
      return;
    }

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    setIsVerifying(true);
    setError(null);
    setResult(null);

    try {
      const base = getApiUrl();
      const url = new URL("/api/safe/verify", base);
      const res = await fetch(url.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oldAddress: OLD_SAFE,
          newAddress: newSafeAddress,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Verification failed");
      }

      const data = await res.json();
      setResult(data);

      if (Platform.OS !== "web") {
        if (data.verification.configMatch) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }
      }
    } catch (err: any) {
      setError(err.message || "Verification failed");
    } finally {
      setIsVerifying(false);
    }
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
        <Text style={styles.navTitle}>Verify Migration</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
      >
        <GradientCard>
          <Text style={styles.cardLabel}>Source Safe (Old)</Text>
          <Text style={styles.cardAddress}>
            {OLD_SAFE.slice(0, 14)}...{OLD_SAFE.slice(-8)}
          </Text>
        </GradientCard>

        <View style={styles.inputSection}>
          <Text style={styles.inputLabel}>New Safe Address</Text>
          <TextInput
            style={styles.input}
            value={newSafeAddress}
            onChangeText={setNewSafeAddress}
            placeholder="0x..."
            placeholderTextColor={Colors.palette.gray400}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>

        <Pressable
          onPress={handleVerify}
          disabled={isVerifying}
          style={({ pressed }) => [
            styles.verifyButton,
            pressed && styles.verifyButtonPressed,
            isVerifying && styles.verifyButtonDisabled,
          ]}
        >
          {isVerifying ? (
            <ActivityIndicator color={Colors.palette.white} size="small" />
          ) : (
            <Feather name="check-circle" size={20} color={Colors.palette.white} />
          )}
          <Text style={styles.verifyButtonText}>
            {isVerifying ? "Verifying..." : "Verify"}
          </Text>
        </Pressable>

        {error && (
          <View style={styles.errorBanner}>
            <Feather name="alert-circle" size={18} color={Colors.palette.red} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {result && (
          <Animated.View entering={FadeInDown.duration(400)} style={styles.resultContainer}>
            <View style={styles.resultHeader}>
              {result.verification.configMatch ? (
                <>
                  <View style={styles.successCircle}>
                    <Feather name="check" size={24} color={Colors.palette.white} />
                  </View>
                  <Text style={styles.resultTitle}>Configuration Match</Text>
                  <Text style={styles.resultDesc}>
                    New Safe has identical owners and threshold
                  </Text>
                </>
              ) : (
                <>
                  <View style={styles.warningCircle}>
                    <Feather name="alert-triangle" size={24} color={Colors.palette.white} />
                  </View>
                  <Text style={styles.resultTitle}>Mismatch Detected</Text>
                  <Text style={styles.resultDesc}>
                    New Safe configuration differs from the original
                  </Text>
                </>
              )}
            </View>

            <View style={styles.comparisonCard}>
              <Text style={styles.comparisonTitle}>Comparison</Text>

              <ComparisonRow
                label="Owners"
                oldValue={`${result.oldSafe.owners.length}`}
                newValue={`${result.newSafe.owners.length}`}
                match={result.verification.ownersMatch}
              />
              <ComparisonRow
                label="Threshold"
                oldValue={`${result.oldSafe.threshold} of ${result.oldSafe.owners.length}`}
                newValue={`${result.newSafe.threshold} of ${result.newSafe.owners.length}`}
                match={result.verification.thresholdMatch}
              />
              <ComparisonRow
                label="Balance"
                oldValue={`${parseFloat(result.oldSafe.balance).toFixed(4)} BNB`}
                newValue={`${parseFloat(result.newSafe.balance).toFixed(4)} BNB`}
                match={false}
                neutral
              />
            </View>

            <View style={styles.ownersComparison}>
              <Text style={styles.ownersTitle}>Owner Addresses</Text>
              <View style={styles.ownerColumns}>
                <View style={styles.ownerColumn}>
                  <Text style={styles.columnLabel}>Old Safe</Text>
                  {result.oldSafe.owners.map((o) => (
                    <Text key={o} style={styles.ownerAddr}>
                      {o.slice(0, 6)}...{o.slice(-4)}
                    </Text>
                  ))}
                </View>
                <View style={styles.ownerColumn}>
                  <Text style={styles.columnLabel}>New Safe</Text>
                  {result.newSafe.owners.map((o) => (
                    <Text key={o} style={styles.ownerAddr}>
                      {o.slice(0, 6)}...{o.slice(-4)}
                    </Text>
                  ))}
                </View>
              </View>
            </View>
          </Animated.View>
        )}

        {!result && !error && !isVerifying && (
          <View style={styles.emptyState}>
            <Feather name="shield" size={48} color={Colors.palette.gray300} />
            <Text style={styles.emptyTitle}>Ready to Verify</Text>
            <Text style={styles.emptyDesc}>
              Enter the new Safe address above to compare its configuration against the original Safe.
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function ComparisonRow({
  label,
  oldValue,
  newValue,
  match,
  neutral,
}: {
  label: string;
  oldValue: string;
  newValue: string;
  match: boolean;
  neutral?: boolean;
}) {
  return (
    <View style={compStyles.row}>
      <View style={compStyles.labelCol}>
        <Text style={compStyles.label}>{label}</Text>
        {!neutral && (
          <StatusBadge
            label={match ? "Match" : "Mismatch"}
            variant={match ? "success" : "error"}
          />
        )}
        {neutral && <StatusBadge label="Info" variant="info" />}
      </View>
      <View style={compStyles.valuesCol}>
        <View style={compStyles.valueWrap}>
          <Text style={compStyles.valueLabel}>Old</Text>
          <Text style={compStyles.value}>{oldValue}</Text>
        </View>
        <View style={compStyles.valueWrap}>
          <Text style={compStyles.valueLabel}>New</Text>
          <Text style={compStyles.value}>{newValue}</Text>
        </View>
      </View>
    </View>
  );
}

const compStyles = StyleSheet.create({
  row: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.palette.gray100,
    gap: 8,
  },
  labelCol: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.gray900,
  },
  valuesCol: {
    flexDirection: "row",
    gap: 12,
  },
  valueWrap: {
    flex: 1,
    backgroundColor: Colors.palette.gray100,
    borderRadius: 10,
    padding: 10,
    gap: 2,
  },
  valueLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    color: Colors.palette.gray400,
    textTransform: "uppercase" as const,
  },
  value: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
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
    gap: 16,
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
  },
  inputSection: {
    gap: 8,
  },
  inputLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.gray900,
  },
  input: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: Colors.palette.gray900,
    backgroundColor: Colors.light.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.palette.gray200,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  verifyButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: Colors.palette.navy,
    paddingVertical: 18,
    borderRadius: 16,
  },
  verifyButtonPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  verifyButtonDisabled: {
    opacity: 0.6,
  },
  verifyButtonText: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: Colors.palette.white,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.palette.red + "10",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.palette.red + "20",
  },
  errorText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.red,
    flex: 1,
  },
  resultContainer: {
    gap: 16,
  },
  resultHeader: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
  },
  successCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.palette.green,
    alignItems: "center",
    justifyContent: "center",
  },
  warningCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.palette.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  resultTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 20,
    color: Colors.palette.gray900,
  },
  resultDesc: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.gray500,
    textAlign: "center",
  },
  comparisonCard: {
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  comparisonTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: Colors.palette.gray900,
    marginBottom: 4,
  },
  ownersComparison: {
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  ownersTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: Colors.palette.gray900,
  },
  ownerColumns: {
    flexDirection: "row",
    gap: 12,
  },
  ownerColumn: {
    flex: 1,
    gap: 6,
  },
  columnLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.palette.gray400,
    textTransform: "uppercase" as const,
    marginBottom: 4,
  },
  ownerAddr: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.gray700,
    backgroundColor: Colors.palette.gray100,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  emptyState: {
    alignItems: "center",
    gap: 10,
    paddingVertical: 40,
  },
  emptyTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 18,
    color: Colors.palette.gray700,
  },
  emptyDesc: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.gray400,
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: 20,
  },
});
