import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  Platform,
  ScrollView,
  Pressable,
  TextInput,
  Alert,
  ActivityIndicator,
  Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown, FadeOutUp, Layout } from "react-native-reanimated";
import { useSafeContext } from "@/contexts/SafeContext";
import { getApiUrl } from "@/lib/query-client";
import Colors from "@/constants/colors";

interface AddressLookupResult {
  isSafe: boolean;
  address: string;
  owners?: string[];
  threshold?: number;
}

function truncate(addr: string): string {
  if (!addr || addr.length < 10) return addr;
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

function SafeCard({
  safe,
  isActive,
  onActivate,
  onRemove,
  index,
}: {
  safe: { address: string; label: string; addedAt: string };
  isActive: boolean;
  onActivate: () => void;
  onRemove: () => void;
  index: number;
}) {
  const safeInfoQuery = useQuery<{ owners: string[]; threshold: number; balance: string }>({
    queryKey: ["/api/safe/info", safe.address],
    queryFn: async () => {
      const base = getApiUrl();
      const url = new URL(`/api/safe/info?address=${safe.address}`, base);
      const res = await fetch(url.toString());
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    staleTime: 120000,
  });

  const handleRemove = () => {
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(
      "Remove Safe",
      `Remove "${safe.label}" from your vault?\n\n${truncate(safe.address)}`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Remove", style: "destructive", onPress: onRemove },
      ]
    );
  };

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 80).duration(350)}
      exiting={FadeOutUp.duration(250)}
      layout={Layout.springify()}
    >
      <Pressable
        onPress={isActive ? undefined : onActivate}
        style={({ pressed }) => [
          styles.safeCard,
          isActive && styles.safeCardActive,
          pressed && !isActive && styles.safeCardPressed,
        ]}
      >
        <View style={[styles.safeIconWrap, { backgroundColor: isActive ? Colors.palette.gold + "20" : Colors.palette.gray100 }]}>
          <MaterialCommunityIcons
            name="shield-check"
            size={22}
            color={isActive ? Colors.palette.gold : Colors.palette.gray400}
          />
        </View>

        <View style={styles.safeInfo}>
          <View style={styles.safeLabelRow}>
            <Text style={[styles.safeLabel, isActive && styles.safeLabelActive]} numberOfLines={1}>
              {safe.label}
            </Text>
            {isActive && (
              <View style={styles.activePill}>
                <Text style={styles.activePillText}>Active</Text>
              </View>
            )}
          </View>
          <Text style={styles.safeAddress}>{truncate(safe.address)}</Text>
          {safeInfoQuery.data ? (
            <Text style={styles.safeMeta}>
              {safeInfoQuery.data.owners.length} owners · {safeInfoQuery.data.threshold}/{safeInfoQuery.data.owners.length} · {parseFloat(safeInfoQuery.data.balance).toFixed(4)} BNB
            </Text>
          ) : safeInfoQuery.isLoading ? (
            <Text style={styles.safeMeta}>Loading…</Text>
          ) : null}
        </View>

        <View style={styles.safeActions}>
          <Pressable
            onPress={() => Linking.openURL(`https://bscscan.com/address/${safe.address}`)}
            style={styles.safeActionBtn}
            hitSlop={8}
          >
            <Feather name="external-link" size={15} color={Colors.palette.gray400} />
          </Pressable>
          {!isActive && (
            <Pressable onPress={handleRemove} style={styles.safeActionBtn} hitSlop={8}>
              <Feather name="trash-2" size={15} color={Colors.palette.red} />
            </Pressable>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;
  const { safes, activeSafe, addSafe, removeSafe, setActiveSafe } = useSafeContext();

  const [showAddForm, setShowAddForm] = useState(false);
  const [newAddress, setNewAddress] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [lookupResult, setLookupResult] = useState<AddressLookupResult | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");

  const isValidAddress = /^0x[0-9a-fA-F]{40}$/.test(newAddress.trim());

  const handleLookup = useCallback(async () => {
    if (!isValidAddress) return;
    setLookupLoading(true);
    setLookupError("");
    setLookupResult(null);
    try {
      const base = getApiUrl();
      const url = new URL(`/api/safe/address-lookup?address=${newAddress.trim()}`, base);
      const res = await fetch(url.toString());
      const data = await res.json();
      setLookupResult(data);
      if (data.isSafe && !newLabel) {
        setNewLabel(`Safe ${safes.length + 1}`);
      }
    } catch {
      setLookupError("Could not verify address. Check your connection.");
    } finally {
      setLookupLoading(false);
    }
  }, [newAddress, isValidAddress, safes.length, newLabel]);

  const handleAddSafe = useCallback(() => {
    const addr = newAddress.trim();
    const label = newLabel.trim() || `Safe ${safes.length + 1}`;
    if (!isValidAddress) return;
    addSafe(addr, label);
    setActiveSafe(addr);
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setNewAddress("");
    setNewLabel("");
    setLookupResult(null);
    setShowAddForm(false);
  }, [newAddress, newLabel, isValidAddress, addSafe, setActiveSafe, safes.length]);

  const handleCancel = () => {
    setShowAddForm(false);
    setNewAddress("");
    setNewLabel("");
    setLookupResult(null);
    setLookupError("");
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + webBottomInset + 40 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.screenTitle}>Settings</Text>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <MaterialCommunityIcons name="shield-multiple" size={18} color={Colors.palette.navy} />
            <Text style={styles.sectionTitle}>My Safes</Text>
            <Text style={styles.safeCount}>{safes.length}</Text>
          </View>

          {safes.map((safe, i) => (
            <SafeCard
              key={safe.address}
              safe={safe}
              isActive={activeSafe?.address === safe.address}
              onActivate={() => {
                if (Platform.OS !== "web") Haptics.selectionAsync();
                setActiveSafe(safe.address);
              }}
              onRemove={() => removeSafe(safe.address)}
              index={i}
            />
          ))}

          {showAddForm ? (
            <Animated.View entering={FadeInDown.duration(300)} style={styles.addForm}>
              <Text style={styles.addFormTitle}>Add Safe Address</Text>

              <View style={styles.inputWrap}>
                <Feather name="shield" size={16} color={Colors.palette.gray400} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="0x... Safe contract address"
                  placeholderTextColor={Colors.palette.gray400}
                  value={newAddress}
                  onChangeText={(v) => { setNewAddress(v); setLookupResult(null); setLookupError(""); }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  onEndEditing={handleLookup}
                />
                {newAddress.length > 0 && (
                  <Pressable onPress={() => { setNewAddress(""); setLookupResult(null); }} hitSlop={8}>
                    <Feather name="x" size={16} color={Colors.palette.gray400} />
                  </Pressable>
                )}
              </View>

              {isValidAddress && (
                <View style={styles.inputWrap}>
                  <Feather name="tag" size={16} color={Colors.palette.gray400} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Label (e.g. Team Safe)"
                    placeholderTextColor={Colors.palette.gray400}
                    value={newLabel}
                    onChangeText={setNewLabel}
                  />
                </View>
              )}

              {isValidAddress && !lookupResult && !lookupLoading && (
                <Pressable onPress={handleLookup} style={styles.verifyBtn}>
                  <Feather name="search" size={14} color={Colors.palette.teal} />
                  <Text style={styles.verifyBtnText}>Verify on-chain</Text>
                </Pressable>
              )}

              {lookupLoading && (
                <View style={styles.lookupStatus}>
                  <ActivityIndicator size="small" color={Colors.palette.gold} />
                  <Text style={styles.lookupStatusText}>Verifying address…</Text>
                </View>
              )}

              {lookupError ? (
                <View style={[styles.lookupStatus, styles.lookupError]}>
                  <Feather name="alert-circle" size={14} color={Colors.palette.red} />
                  <Text style={[styles.lookupStatusText, { color: Colors.palette.red }]}>{lookupError}</Text>
                </View>
              ) : null}

              {lookupResult && (
                <View style={[styles.lookupResult, { borderColor: lookupResult.isSafe ? Colors.palette.green + "40" : Colors.palette.red + "40" }]}>
                  <Feather
                    name={lookupResult.isSafe ? "check-circle" : "alert-triangle"}
                    size={16}
                    color={lookupResult.isSafe ? Colors.palette.green : Colors.palette.red}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.lookupResultText, { color: lookupResult.isSafe ? Colors.palette.green : Colors.palette.red }]}>
                      {lookupResult.isSafe ? "Valid Gnosis Safe" : "Not a Gnosis Safe"}
                    </Text>
                    {lookupResult.isSafe && lookupResult.owners && (
                      <Text style={styles.lookupResultMeta}>
                        {lookupResult.owners.length} owners · {lookupResult.threshold}/{lookupResult.owners.length} threshold
                      </Text>
                    )}
                  </View>
                </View>
              )}

              <View style={styles.addFormButtons}>
                <Pressable onPress={handleCancel} style={styles.cancelBtn}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={handleAddSafe}
                  style={[styles.confirmBtn, !isValidAddress && styles.confirmBtnDisabled]}
                  disabled={!isValidAddress}
                >
                  <Feather name="plus" size={16} color={isValidAddress ? Colors.palette.white : Colors.palette.gray400} />
                  <Text style={[styles.confirmBtnText, !isValidAddress && styles.confirmBtnTextDisabled]}>
                    Add Safe
                  </Text>
                </Pressable>
              </View>
            </Animated.View>
          ) : (
            <Pressable
              onPress={() => {
                if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setShowAddForm(true);
              }}
              style={({ pressed }) => [styles.addButton, pressed && styles.addButtonPressed]}
            >
              <Feather name="plus-circle" size={18} color={Colors.palette.teal} />
              <Text style={styles.addButtonText}>Add Safe Address</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Feather name="info" size={17} color={Colors.palette.navy} />
            <Text style={styles.sectionTitle}>About SafeVault</Text>
          </View>
          <View style={styles.aboutCard}>
            <View style={styles.aboutRow}>
              <Text style={styles.aboutKey}>Version</Text>
              <Text style={styles.aboutValue}>1.0.0</Text>
            </View>
            <View style={[styles.aboutRow, styles.aboutRowBorder]}>
              <Text style={styles.aboutKey}>Network</Text>
              <Text style={styles.aboutValue}>BNB Smart Chain (56)</Text>
            </View>
            <View style={[styles.aboutRow, styles.aboutRowBorder]}>
              <Text style={styles.aboutKey}>Safe Protocol</Text>
              <Text style={styles.aboutValue}>Gnosis Safe v1.3+</Text>
            </View>
            <View style={[styles.aboutRow, styles.aboutRowBorder]}>
              <Text style={styles.aboutKey}>Data Sources</Text>
              <Text style={styles.aboutValue}>BSCScan · CoinGecko</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Feather name="link" size={17} color={Colors.palette.navy} />
            <Text style={styles.sectionTitle}>Resources</Text>
          </View>
          {[
            { label: "Gnosis Safe Docs", url: "https://docs.safe.global", icon: "book-open" },
            { label: "BSCScan Explorer", url: "https://bscscan.com", icon: "search" },
            { label: "BNB Chain Docs", url: "https://docs.bnbchain.org", icon: "globe" },
          ].map((link, i) => (
            <Pressable
              key={link.url}
              onPress={() => Linking.openURL(link.url)}
              style={({ pressed }) => [styles.linkRow, pressed && styles.linkRowPressed, i > 0 && styles.linkRowBorder]}
            >
              <Feather name={link.icon as any} size={16} color={Colors.palette.gray600} />
              <Text style={styles.linkText}>{link.label}</Text>
              <Feather name="chevron-right" size={16} color={Colors.palette.gray300} />
            </Pressable>
          ))}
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
  scrollContent: {
    paddingHorizontal: 20,
  },
  header: {
    paddingTop: 8,
    marginBottom: 20,
  },
  screenTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    color: Colors.palette.gray900,
  },
  section: {
    marginBottom: 28,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  sectionTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 17,
    color: Colors.palette.gray900,
    flex: 1,
  },
  safeCount: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.palette.gray400,
    backgroundColor: Colors.palette.gray100,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  safeCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: "transparent",
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  safeCardActive: {
    borderColor: Colors.palette.gold + "60",
    backgroundColor: Colors.palette.gold + "05",
  },
  safeCardPressed: {
    opacity: 0.85,
  },
  safeIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  safeInfo: {
    flex: 1,
    gap: 2,
  },
  safeLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  safeLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.gray800,
    flexShrink: 1,
  },
  safeLabelActive: {
    color: Colors.palette.gray900,
  },
  activePill: {
    backgroundColor: Colors.palette.gold + "20",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  activePillText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 10,
    color: Colors.palette.gold,
  },
  safeAddress: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.gray500,
    marginTop: 1,
  },
  safeMeta: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.palette.gray400,
    marginTop: 2,
  },
  safeActions: {
    flexDirection: "row",
    gap: 8,
    flexShrink: 0,
  },
  safeActionBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: Colors.palette.gray100,
    alignItems: "center",
    justifyContent: "center",
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: Colors.palette.teal + "30",
    borderStyle: "dashed",
  },
  addButtonPressed: {
    opacity: 0.75,
  },
  addButtonText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.teal,
  },
  addForm: {
    backgroundColor: Colors.light.surface,
    borderRadius: 20,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.palette.gray200,
  },
  addFormTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.palette.gray900,
    marginBottom: 2,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.palette.gray100,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  inputIcon: {
    flexShrink: 0,
  },
  input: {
    flex: 1,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.gray900,
  },
  verifyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: Colors.palette.teal + "12",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  verifyBtnText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.teal,
  },
  lookupStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 4,
  },
  lookupError: {
    backgroundColor: Colors.palette.red + "08",
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  lookupStatusText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.gray500,
  },
  lookupResult: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: Colors.palette.gray100,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
  },
  lookupResultText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
  },
  lookupResultMeta: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.gray500,
    marginTop: 2,
  },
  addFormButtons: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: Colors.palette.gray100,
  },
  cancelBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.gray600,
  },
  confirmBtn: {
    flex: 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: Colors.palette.navy,
  },
  confirmBtnDisabled: {
    backgroundColor: Colors.palette.gray200,
  },
  confirmBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.white,
  },
  confirmBtnTextDisabled: {
    color: Colors.palette.gray400,
  },
  aboutCard: {
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.palette.gray200,
  },
  aboutRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  aboutRowBorder: {
    borderTopWidth: 1,
    borderTopColor: Colors.palette.gray100,
  },
  aboutKey: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.gray500,
  },
  aboutValue: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.palette.gray800,
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Colors.light.surface,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  linkRowBorder: {
    borderTopWidth: 1,
    borderTopColor: Colors.palette.gray100,
  },
  linkRowPressed: {
    backgroundColor: Colors.palette.gray100,
  },
  linkText: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.palette.gray800,
    flex: 1,
  },
});
