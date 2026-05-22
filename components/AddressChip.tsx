import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, Platform } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import Colors from "@/constants/colors";

interface AddressChipProps {
  address: string;
  label?: string;
  compact?: boolean;
}

export function AddressChip({ address, label, compact }: AddressChipProps) {
  const [copied, setCopied] = useState(false);
  const truncated = `${address.slice(0, 6)}...${address.slice(-4)}`;

  const handleCopy = async () => {
    await Clipboard.setStringAsync(address);
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Pressable onPress={handleCopy} style={({ pressed }) => [styles.chip, pressed && styles.pressed]}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={styles.row}>
        <Text style={[styles.address, compact && styles.addressCompact]}>
          {compact ? truncated : address}
        </Text>
        <Feather
          name={copied ? "check" : "copy"}
          size={13}
          color={copied ? Colors.palette.green : Colors.dark.textMuted}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  pressed: { opacity: 0.7 },
  label: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    color: Colors.dark.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  address: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.white,
    flex: 1,
  },
  addressCompact: { fontSize: 14 },
});
