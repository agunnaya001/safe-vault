import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Colors from "@/constants/colors";

type BadgeVariant = "success" | "warning" | "error" | "info" | "pending";

interface StatusBadgeProps {
  label: string;
  variant?: BadgeVariant;
}

const variantColors: Record<BadgeVariant, { bg: string; text: string }> = {
  success: { bg: "rgba(34,197,94,0.15)", text: Colors.palette.green },
  warning: { bg: "rgba(232,168,56,0.15)", text: Colors.palette.gold },
  error: { bg: "rgba(239,68,68,0.15)", text: Colors.palette.red },
  info: { bg: "rgba(45,212,191,0.15)", text: Colors.palette.teal },
  pending: { bg: "rgba(100,116,139,0.15)", text: Colors.palette.gray500 },
};

export function StatusBadge({ label, variant = "info" }: StatusBadgeProps) {
  const colors = variantColors[variant];
  return (
    <View style={[styles.badge, { backgroundColor: colors.bg }]}>
      <View style={[styles.dot, { backgroundColor: colors.text }]} />
      <Text style={[styles.label, { color: colors.text, fontFamily: "Inter_600SemiBold" }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    fontSize: 12,
  },
});
