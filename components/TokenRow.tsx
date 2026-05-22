import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import Colors from "@/constants/colors";

interface TokenRowProps {
  symbol: string;
  balance: string;
  address: string;
}

const TOKEN_ICONS: Record<string, keyof typeof MaterialCommunityIcons.glyphMap> = {
  BNB: "currency-btc",
  WBNB: "currency-btc",
  USDT: "cash",
  USDC: "cash-multiple",
  BUSD: "cash-check",
  DAI: "hand-coin",
  ETH: "ethereum",
  BTCB: "bitcoin",
  WBTC: "bitcoin",
  POL: "hexagon",
  FDUSD: "cash",
};

const TOKEN_COLORS: Record<string, string> = {
  BNB: Colors.palette.gold,
  WBNB: Colors.palette.goldLight,
  ETH: "#627EEA",
  USDT: "#26A17B",
  USDC: "#2775CA",
  BUSD: Colors.palette.gold,
  DAI: "#F5AC37",
  FDUSD: "#00D395",
  BTCB: "#F7931A",
  WBTC: "#F7931A",
  POL: "#8247E5",
};

export function TokenRow({ symbol, balance, address }: TokenRowProps) {
  const icon = TOKEN_ICONS[symbol] || "coin";
  const color = TOKEN_COLORS[symbol] || Colors.palette.teal;
  const rawBal = parseFloat(balance);
  const formattedBalance = isNaN(rawBal) ? "0.0000" : rawBal >= 1000
    ? rawBal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : rawBal < 0.0001 && rawBal > 0 ? rawBal.toExponential(2) : rawBal.toFixed(4);
  const isNative = address === "Native";
  const addrDisplay = isNative ? "Native token" : `${address.slice(0, 8)}…${address.slice(-4)}`;

  return (
    <View style={styles.row}>
      <View style={[styles.iconWrap, { backgroundColor: color + "16" }]}>
        <MaterialCommunityIcons name={icon} size={20} color={color} />
      </View>
      <View style={styles.info}>
        <Text style={styles.symbol}>{symbol}</Text>
        <Text style={styles.address} numberOfLines={1}>{addrDisplay}</Text>
      </View>
      <Text style={styles.balance}>{formattedBalance}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 13,
    paddingHorizontal: 16,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.divider,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  info: { flex: 1, gap: 3 },
  symbol: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.dark.text,
  },
  address: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.dark.textSub,
  },
  balance: {
    fontFamily: "Inter_700Bold",
    fontSize: 15,
    color: Colors.dark.text,
  },
});
