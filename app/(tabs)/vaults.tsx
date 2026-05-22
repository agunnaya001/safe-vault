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
  KeyboardAvoidingView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeContext } from "@/contexts/SafeContext";
import { getApiUrl } from "@/lib/query-client";
import Colors from "@/constants/colors";
import { CHAIN_LIST, getChain } from "@/constants/chains";

interface AddressLookup {
  isSafe: boolean;
  address: string;
  owners?: string[];
  threshold?: number;
  chainId: number;
}

function SafeCard({
  address, label, chainId, isActive, onActivate, onRemove,
}: {
  address: string; label: string; chainId: number; isActive: boolean;
  onActivate: () => void; onRemove: () => void;
}) {
  const chain = getChain(chainId);
  const truncated = `${address.slice(0, 8)}...${address.slice(-6)}`;

  return (
    <Animated.View entering={FadeInDown.duration(300)} style={[styles.safeCard, isActive && styles.safeCardActive]}>
      <Pressable onPress={onActivate} style={styles.safeCardInner}>
        <View style={[styles.safeIconWrap, { backgroundColor: isActive ? Colors.palette.gold + "18" : Colors.dark.surfaceHigh }]}>
          <MaterialCommunityIcons name="shield-check" size={20} color={isActive ? Colors.palette.gold : Colors.dark.textSub} />
        </View>
        <View style={styles.safeCardInfo}>
          <View style={styles.safeCardTitleRow}>
            <Text style={styles.safeCardLabel}>{label}</Text>
            {isActive && (
              <View style={styles.activePill}>
                <View style={styles.activeDot} />
                <Text style={styles.activePillText}>Active</Text>
              </View>
            )}
          </View>
          <Text style={styles.safeCardAddr}>{truncated}</Text>
          <View style={[styles.chainTag, { borderColor: chain.color + "30", backgroundColor: chain.color + "0E" }]}>
            <View style={[styles.chainDot, { backgroundColor: chain.color }]} />
            <Text style={[styles.chainTagText, { color: chain.color }]}>{chain.name}</Text>
          </View>
        </View>
        <Pressable onPress={onRemove} hitSlop={12} style={styles.removeBtn}>
          <Feather name="trash-2" size={16} color={Colors.dark.textMuted} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const { safes, activeSafe, addSafe, removeSafe, setActiveSafe } = useSafeContext();

  const [newAddress, setNewAddress] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [selectedChainId, setSelectedChainId] = useState(56);
  const [isVerifying, setIsVerifying] = useState(false);
  const [lookupResult, setLookupResult] = useState<AddressLookup | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const handleVerify = useCallback(async () => {
    if (!newAddress.startsWith("0x") || newAddress.length !== 42) {
      setLookupError("Enter a valid 0x address (42 characters)");
      return;
    }
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsVerifying(true);
    setLookupError(null);
    setLookupResult(null);
    try {
      const res = await fetch(new URL(`/api/safe/address-lookup?address=${newAddress}&chainId=${selectedChainId}`, getApiUrl()).toString());
      const data: AddressLookup = await res.json();
      setLookupResult(data);
      if (!data.isSafe) setLookupError("This address is not a Gnosis Safe on the selected chain");
    } catch {
      setLookupError("Network error — check connection");
    } finally {
      setIsVerifying(false);
    }
  }, [newAddress, selectedChainId]);

  const handleAdd = () => {
    if (!lookupResult?.isSafe) return;
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addSafe(newAddress, newLabel.trim() || "My Safe", selectedChainId);
    setNewAddress(""); setNewLabel(""); setLookupResult(null); setShowAdd(false);
  };

  const handleRemove = (address: string, label: string) => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert("Remove Safe", `Remove "${label}" from your vault list?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => removeSafe(address) },
    ]);
  };

  const handleActivate = (address: string) => {
    if (address === activeSafe?.address) return;
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setActiveSafe(address);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Page Header */}
          <Animated.View entering={FadeInDown.delay(0).duration(400)}>
            <View style={styles.pageHeader}>
              <View style={styles.logoRow}>
                <View style={styles.logoIcon}>
                  <MaterialCommunityIcons name="shield-crown" size={18} color={Colors.palette.gold} />
                </View>
                <View>
                  <Text style={styles.screenTitle}>My Vaults</Text>
                  <Text style={styles.screenSubtitle}>Manage your Gnosis Safes</Text>
                </View>
              </View>
              <Pressable
                onPress={() => {
                  if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setShowAdd(v => !v);
                  setLookupResult(null); setLookupError(null);
                }}
                style={[styles.addToggleBtn, showAdd && styles.addToggleBtnActive]}
              >
                <Feather name={showAdd ? "x" : "plus"} size={18} color={showAdd ? Colors.palette.red : Colors.palette.gold} />
              </Pressable>
            </View>
          </Animated.View>

          {/* Add Safe Form */}
          {showAdd && (
            <Animated.View entering={FadeInDown.duration(300)} style={styles.addCard}>
              <Text style={styles.cardTitle}>Add a Safe</Text>

              <Text style={styles.fieldLabel}>Network</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chainSelectorRow}>
                {CHAIN_LIST.map(c => {
                  const sel = selectedChainId === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => {
                        if (Platform.OS !== "web") Haptics.selectionAsync();
                        setSelectedChainId(c.id);
                        setLookupResult(null); setLookupError(null);
                      }}
                      style={[styles.chainOption, sel && { borderColor: c.color, backgroundColor: c.color + "12" }]}
                    >
                      <View style={[styles.chainOptionDot, { backgroundColor: c.color }]} />
                      <Text style={[styles.chainOptionText, sel && { color: c.color }]}>{c.shortName}</Text>
                      {sel && <Feather name="check" size={10} color={c.color} />}
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Text style={styles.fieldLabel}>Label</Text>
              <View style={styles.inputWrap}>
                <Feather name="tag" size={15} color={Colors.dark.textMuted} />
                <TextInput
                  style={styles.input}
                  value={newLabel}
                  onChangeText={setNewLabel}
                  placeholder="e.g. Team Treasury"
                  placeholderTextColor={Colors.dark.textMuted}
                  maxLength={40}
                />
              </View>

              <Text style={styles.fieldLabel}>Safe Address</Text>
              <View style={styles.inputWrap}>
                <Feather name="shield" size={15} color={Colors.dark.textMuted} />
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={newAddress}
                  onChangeText={t => { setNewAddress(t); setLookupResult(null); setLookupError(null); }}
                  placeholder="0x..."
                  placeholderTextColor={Colors.dark.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <Pressable
                onPress={handleVerify}
                disabled={isVerifying || newAddress.length < 10}
                style={[styles.verifyBtn, (isVerifying || newAddress.length < 10) && styles.verifyBtnDisabled]}
              >
                {isVerifying
                  ? <ActivityIndicator size="small" color={Colors.palette.navy} />
                  : <Feather name="search" size={15} color={Colors.palette.navy} />
                }
                <Text style={styles.verifyBtnText}>{isVerifying ? "Checking on-chain…" : "Verify Address"}</Text>
              </Pressable>

              {lookupError && (
                <View style={styles.errorBox}>
                  <Feather name="alert-circle" size={14} color={Colors.palette.red} />
                  <Text style={styles.errorBoxText}>{lookupError}</Text>
                </View>
              )}

              {lookupResult?.isSafe && (
                <Animated.View entering={FadeInDown.duration(250)} style={styles.successBox}>
                  <View style={styles.successHeader}>
                    <Feather name="check-circle" size={16} color={Colors.palette.green} />
                    <Text style={styles.successTitle}>Verified Gnosis Safe</Text>
                  </View>
                  <View style={styles.lookupRow}>
                    <Text style={styles.lookupLabel}>Owners</Text>
                    <Text style={styles.lookupValue}>{lookupResult.owners?.length ?? 0}</Text>
                  </View>
                  <View style={styles.lookupRow}>
                    <Text style={styles.lookupLabel}>Threshold</Text>
                    <Text style={styles.lookupValue}>{lookupResult.threshold} of {lookupResult.owners?.length}</Text>
                  </View>
                  <Pressable onPress={handleAdd} style={styles.addBtn}>
                    <Feather name="plus" size={15} color={Colors.palette.white} />
                    <Text style={styles.addBtnText}>Add to My Vaults</Text>
                  </Pressable>
                </Animated.View>
              )}
            </Animated.View>
          )}

          {/* Safe List */}
          <Animated.View entering={FadeInDown.delay(80).duration(400)} style={{ gap: 10 }}>
            <Text style={styles.sectionLabel}>VAULTS ({safes.length})</Text>
            {safes.length === 0 ? (
              <View style={styles.emptyState}>
                <MaterialCommunityIcons name="shield-off-outline" size={40} color={Colors.dark.textMuted} />
                <Text style={styles.emptyTitle}>No Safes added</Text>
                <Text style={styles.emptySubtitle}>Tap + to add a Gnosis Safe</Text>
              </View>
            ) : (
              <View style={styles.safeList}>
                {safes.map(safe => (
                  <SafeCard
                    key={safe.address}
                    address={safe.address}
                    label={safe.label}
                    chainId={safe.chainId}
                    isActive={activeSafe?.address === safe.address}
                    onActivate={() => handleActivate(safe.address)}
                    onRemove={() => handleRemove(safe.address, safe.label)}
                  />
                ))}
              </View>
            )}
          </Animated.View>

          {/* Supported Networks */}
          <Animated.View entering={FadeInDown.delay(160).duration(400)} style={styles.infoCard}>
            <View style={styles.infoHeader}>
              <Feather name="globe" size={15} color={Colors.dark.textSub} />
              <Text style={styles.infoTitle}>Supported Networks</Text>
            </View>
            {CHAIN_LIST.map(c => (
              <View key={c.id} style={styles.chainInfoRow}>
                <View style={[styles.chainInfoDot, { backgroundColor: c.color }]} />
                <Text style={styles.chainInfoName}>{c.name}</Text>
                <Text style={styles.chainInfoSymbol}>{c.symbol}</Text>
                <Text style={styles.chainInfoId}>#{c.id}</Text>
              </View>
            ))}
          </Animated.View>

          {/* About SafeVault */}
          <Animated.View entering={FadeInDown.delay(220).duration(400)} style={styles.aboutCard}>
            <View style={styles.aboutLogoRow}>
              <View style={styles.aboutIcon}>
                <MaterialCommunityIcons name="shield-crown" size={22} color={Colors.palette.gold} />
              </View>
              <View>
                <Text style={styles.aboutName}>SafeVault</Text>
                <Text style={styles.aboutVersion}>Multi-Chain Safe Manager · v2.0</Text>
              </View>
            </View>
            <Text style={styles.aboutDesc}>
              Manage, monitor and migrate your Gnosis Safe multi-sigs across 6 EVM networks. Real on-chain data, no custodial risk.
            </Text>
            <View style={styles.aboutTags}>
              {["Non-Custodial", "Open Source", "Multi-Chain", "Real Data"].map(tag => (
                <View key={tag} style={styles.tag}>
                  <Text style={styles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
          </Animated.View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.bg },
  scrollContent: { paddingHorizontal: 20, paddingTop: 8, gap: 20 },
  pageHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoIcon: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: Colors.palette.gold + "18", alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: Colors.palette.gold + "25",
  },
  screenTitle: { fontFamily: "Inter_700Bold", fontSize: 24, color: Colors.dark.text },
  screenSubtitle: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.dark.textSub, marginTop: 1 },
  addToggleBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: Colors.dark.surface, alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: Colors.dark.border,
  },
  addToggleBtnActive: { backgroundColor: Colors.palette.red + "10", borderColor: Colors.palette.red + "30" },
  addCard: {
    backgroundColor: Colors.dark.surface, borderRadius: 20,
    padding: 18, borderWidth: 1, borderColor: Colors.dark.border, gap: 10,
  },
  cardTitle: { fontFamily: "Inter_700Bold", fontSize: 16, color: Colors.dark.text, marginBottom: 2 },
  fieldLabel: { fontFamily: "Inter_500Medium", fontSize: 12, color: Colors.dark.textSub },
  chainSelectorRow: { gap: 8, paddingBottom: 2 },
  chainOption: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20,
    backgroundColor: Colors.dark.surfaceHigh, borderWidth: 1, borderColor: Colors.dark.border,
  },
  chainOptionDot: { width: 7, height: 7, borderRadius: 4 },
  chainOptionText: { fontFamily: "Inter_600SemiBold", fontSize: 12, color: Colors.dark.textSub },
  inputWrap: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: Colors.dark.surfaceHigh, borderRadius: 12,
    paddingHorizontal: 12, borderWidth: 1, borderColor: Colors.dark.border,
  },
  input: {
    fontFamily: "Inter_400Regular", fontSize: 14,
    color: Colors.dark.text, paddingVertical: 12, flex: 1,
  },
  verifyBtn: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: Colors.palette.gold, borderRadius: 12,
    paddingHorizontal: 18, paddingVertical: 12, justifyContent: "center", marginTop: 4,
  },
  verifyBtnDisabled: { opacity: 0.4 },
  verifyBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.palette.navy },
  errorBox: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: Colors.palette.red + "10", padding: 12,
    borderRadius: 10, borderWidth: 1, borderColor: Colors.palette.red + "20",
  },
  errorBoxText: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.palette.red, flex: 1 },
  successBox: {
    backgroundColor: Colors.palette.green + "08", borderRadius: 12,
    padding: 14, borderWidth: 1, borderColor: Colors.palette.green + "20", gap: 8,
  },
  successHeader: { flexDirection: "row", alignItems: "center", gap: 7 },
  successTitle: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.palette.green },
  lookupRow: { flexDirection: "row", justifyContent: "space-between" },
  lookupLabel: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.dark.textSub },
  lookupValue: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.dark.text },
  addBtn: {
    flexDirection: "row", alignItems: "center", gap: 7, justifyContent: "center",
    backgroundColor: Colors.palette.green, borderRadius: 10, paddingVertical: 11, marginTop: 4,
  },
  addBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.palette.white },
  sectionLabel: {
    fontFamily: "Inter_600SemiBold", fontSize: 11, color: Colors.dark.textMuted,
    letterSpacing: 1, textTransform: "uppercase",
  },
  safeList: { gap: 10 },
  safeCard: {
    backgroundColor: Colors.dark.surface, borderRadius: 18,
    borderWidth: 1, borderColor: Colors.dark.border, overflow: "hidden",
  },
  safeCardActive: { borderColor: Colors.palette.gold + "50", backgroundColor: Colors.palette.navy },
  safeCardInner: { flexDirection: "row", alignItems: "center", padding: 14, gap: 12 },
  safeIconWrap: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  safeCardInfo: { flex: 1, gap: 5 },
  safeCardTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  safeCardLabel: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.dark.text },
  activePill: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: Colors.palette.green + "18", paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8,
  },
  activeDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: Colors.palette.green },
  activePillText: { fontFamily: "Inter_600SemiBold", fontSize: 10, color: Colors.palette.green },
  safeCardAddr: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.dark.textSub },
  chainTag: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, alignSelf: "flex-start",
  },
  chainDot: { width: 5, height: 5, borderRadius: 3 },
  chainTagText: { fontFamily: "Inter_600SemiBold", fontSize: 10 },
  removeBtn: { padding: 8 },
  emptyState: { alignItems: "center", paddingVertical: 32, gap: 8 },
  emptyTitle: { fontFamily: "Inter_600SemiBold", fontSize: 16, color: Colors.dark.textSub },
  emptySubtitle: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.dark.textMuted },
  infoCard: {
    backgroundColor: Colors.dark.surface, borderRadius: 18,
    padding: 16, borderWidth: 1, borderColor: Colors.dark.border, gap: 0,
  },
  infoHeader: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 10 },
  infoTitle: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.dark.text },
  chainInfoRow: {
    flexDirection: "row", alignItems: "center", paddingVertical: 9, gap: 8,
    borderTopWidth: 1, borderTopColor: Colors.dark.divider,
  },
  chainInfoDot: { width: 8, height: 8, borderRadius: 4 },
  chainInfoName: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.dark.text, flex: 1 },
  chainInfoSymbol: { fontFamily: "Inter_600SemiBold", fontSize: 12, color: Colors.dark.textSub, marginRight: 8 },
  chainInfoId: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.dark.textMuted },
  aboutCard: {
    backgroundColor: Colors.dark.surface, borderRadius: 18,
    padding: 18, borderWidth: 1, borderColor: Colors.palette.gold + "20", gap: 12,
  },
  aboutLogoRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  aboutIcon: {
    width: 46, height: 46, borderRadius: 13,
    backgroundColor: Colors.palette.gold + "18", alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: Colors.palette.gold + "30",
  },
  aboutName: { fontFamily: "Inter_700Bold", fontSize: 18, color: Colors.dark.text },
  aboutVersion: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.dark.textSub, marginTop: 2 },
  aboutDesc: {
    fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.dark.textSub,
    lineHeight: 21, borderTopWidth: 1, borderTopColor: Colors.dark.divider, paddingTop: 12,
  },
  aboutTags: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tag: {
    backgroundColor: Colors.dark.surfaceHigh, paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 10, borderWidth: 1, borderColor: Colors.dark.border,
  },
  tagText: { fontFamily: "Inter_500Medium", fontSize: 11, color: Colors.dark.textSub },
});
