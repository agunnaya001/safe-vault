export interface ChainConfig {
  id: number;
  name: string;
  shortName: string;
  symbol: string;
  color: string;
  rpc: string;
  explorer: string;
  explorerTx: string;
  explorerName: string;
  viemChain: string;
  icon: string;
}

export const CHAINS: Record<number, ChainConfig> = {
  56: {
    id: 56,
    name: "BNB Chain",
    shortName: "BSC",
    symbol: "BNB",
    color: "#F0B90B",
    rpc: "https://bsc-dataseed1.binance.org",
    explorer: "https://bscscan.com",
    explorerTx: "https://bscscan.com/tx/",
    explorerName: "BscScan",
    viemChain: "bsc",
    icon: "💛",
  },
  1: {
    id: 1,
    name: "Ethereum",
    shortName: "ETH",
    symbol: "ETH",
    color: "#627EEA",
    rpc: "https://eth.llamarpc.com",
    explorer: "https://etherscan.io",
    explorerTx: "https://etherscan.io/tx/",
    explorerName: "Etherscan",
    viemChain: "mainnet",
    icon: "🔷",
  },
  137: {
    id: 137,
    name: "Polygon",
    shortName: "POL",
    symbol: "POL",
    color: "#8247E5",
    rpc: "https://polygon-rpc.com",
    explorer: "https://polygonscan.com",
    explorerTx: "https://polygonscan.com/tx/",
    explorerName: "PolygonScan",
    viemChain: "polygon",
    icon: "🟣",
  },
  42161: {
    id: 42161,
    name: "Arbitrum",
    shortName: "ARB",
    symbol: "ETH",
    color: "#28A0F0",
    rpc: "https://arb1.arbitrum.io/rpc",
    explorer: "https://arbiscan.io",
    explorerTx: "https://arbiscan.io/tx/",
    explorerName: "Arbiscan",
    viemChain: "arbitrum",
    icon: "🔵",
  },
  10: {
    id: 10,
    name: "Optimism",
    shortName: "OP",
    symbol: "ETH",
    color: "#FF0420",
    rpc: "https://mainnet.optimism.io",
    explorer: "https://optimistic.etherscan.io",
    explorerTx: "https://optimistic.etherscan.io/tx/",
    explorerName: "Optimistic Etherscan",
    viemChain: "optimism",
    icon: "🔴",
  },
  8453: {
    id: 8453,
    name: "Base",
    shortName: "BASE",
    symbol: "ETH",
    color: "#0052FF",
    rpc: "https://mainnet.base.org",
    explorer: "https://basescan.org",
    explorerTx: "https://basescan.org/tx/",
    explorerName: "Basescan",
    viemChain: "base",
    icon: "🔹",
  },
};

export const CHAIN_LIST = Object.values(CHAINS);
export const DEFAULT_CHAIN_ID = 56;

export function getChain(chainId: number): ChainConfig {
  return CHAINS[chainId] ?? CHAINS[56];
}

export function getBscScanApiBase(chainId: number): string {
  switch (chainId) {
    case 1: return "https://api.etherscan.io";
    case 137: return "https://api.polygonscan.com";
    case 42161: return "https://api.arbiscan.io";
    case 10: return "https://api-optimistic.etherscan.io";
    case 8453: return "https://api.basescan.org";
    default: return "https://api.bscscan.com";
  }
}
