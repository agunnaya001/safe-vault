import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import Colors from "@/constants/colors";

interface TokenRowProps {
  symbol: string;
  balance: string;
  address: string;
}

const tokenIcons: Record<string, keyof typeof MaterialCommunityIcons.glyphMap> = {
  BNB: "currency-btc",
  USDT: "cash",
  USDC: "cash-multiple",
  BUSD: "cash-check",
  ETH: "ethereum",
  BTCB: "bitcoin",
};

export function TokenRow({ symbol, balance, address }: TokenRowProps) {
  const icon = tokenIcons[symbol] || "coin";
  const formattedBalance = parseFloat(balance).toFixed(4);

  return (
    <View style={styles.row}>
      <View style={styles.iconWrap}>
        <MaterialCommunityIcons name={icon} size={22} color={Colors.palette.gold} />
      </View>
      <View style={styles.info}>
        <Text style={styles.symbol}>{symbol}</Text>
        <Text style={styles.address} numberOfLines={1}>
          {address.slice(0, 10)}...{address.slice(-6)}
        </Text>
      </View>
      <Text style={styles.balance}>{formattedBalance}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.palette.gray100,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.palette.gold + "15",
    alignItems: "center",
    justifyContent: "center",
  },
  info: {
    flex: 1,
    gap: 2,
  },
  symbol: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.gray900,
  },
  address: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.gray400,
  },
  balance: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: Colors.palette.gray900,
  },
});
