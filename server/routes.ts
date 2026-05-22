import type { Express, Request, Response } from "express";
import { createServer, type Server } from "node:http";
import { createPublicClient, http, formatEther, type Address } from "viem";
import { bsc, mainnet, polygon, arbitrum, optimism, base } from "viem/chains";

const SAFE_ABI = [
  { inputs: [], name: "getOwners", outputs: [{ internalType: "address[]", name: "", type: "address[]" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "getThreshold", outputs: [{ internalType: "uint256", name: "", type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "nonce", outputs: [{ internalType: "uint256", name: "", type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "getModules", outputs: [{ internalType: "address[]", name: "", type: "address[]" }], stateMutability: "view", type: "function" },
] as const;

const ERC20_ABI = [
  { inputs: [{ name: "account", type: "address" }], name: "balanceOf", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "symbol", outputs: [{ name: "", type: "string" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "decimals", outputs: [{ name: "", type: "uint8" }], stateMutability: "view", type: "function" },
] as const;

const DEFAULT_SAFE = "0x31e148CC048cab695cE180f7d503F65C52A02E13";

const CHAIN_TOKENS: Record<number, { address: Address; symbol: string; decimals: number }[]> = {
  56: [
    { address: "0x55d398326f99059fF775485246999027B3197955", symbol: "USDT", decimals: 18 },
    { address: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d", symbol: "USDC", decimals: 18 },
    { address: "0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56", symbol: "BUSD", decimals: 18 },
    { address: "0x2170Ed0880ac9A755fd29B2688956BD959F933F8", symbol: "ETH", decimals: 18 },
    { address: "0x7130d2A12B9BCbFAe4f2634d864A1Ee1Ce3Ead9c", symbol: "BTCB", decimals: 18 },
    { address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", symbol: "FDUSD", decimals: 18 },
  ],
  1: [
    { address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", symbol: "USDT", decimals: 6 },
    { address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", symbol: "USDC", decimals: 6 },
    { address: "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599", symbol: "WBTC", decimals: 8 },
    { address: "0x6B175474E89094C44Da98b954EedeAC495271d0F", symbol: "DAI", decimals: 18 },
  ],
  137: [
    { address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", symbol: "USDT", decimals: 6 },
    { address: "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174", symbol: "USDC", decimals: 6 },
    { address: "0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063", symbol: "DAI", decimals: 18 },
  ],
  42161: [
    { address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", symbol: "USDT", decimals: 6 },
    { address: "0xFF970A61A04b1cA14834A43f5dE4533eBDDB5CC8", symbol: "USDC", decimals: 6 },
    { address: "0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1", symbol: "DAI", decimals: 18 },
  ],
  10: [
    { address: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58", symbol: "USDT", decimals: 6 },
    { address: "0x7F5c764cBc14f9669B88837ca1490cCa17c31607", symbol: "USDC", decimals: 6 },
    { address: "0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1", symbol: "DAI", decimals: 18 },
  ],
  8453: [
    { address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", symbol: "USDC", decimals: 6 },
    { address: "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb", symbol: "DAI", decimals: 18 },
  ],
};

const CHAIN_META: Record<number, { name: string; symbol: string; viemChain: any; rpc: string; explorerApi: string }> = {
  56:    { name: "BNB Chain",  symbol: "BNB", viemChain: bsc,      rpc: "https://bsc-dataseed1.binance.org", explorerApi: "https://api.bscscan.com" },
  1:     { name: "Ethereum",  symbol: "ETH", viemChain: mainnet,  rpc: "https://eth.llamarpc.com",          explorerApi: "https://api.etherscan.io" },
  137:   { name: "Polygon",   symbol: "POL", viemChain: polygon,  rpc: "https://polygon-rpc.com",           explorerApi: "https://api.polygonscan.com" },
  42161: { name: "Arbitrum",  symbol: "ETH", viemChain: arbitrum, rpc: "https://arb1.arbitrum.io/rpc",      explorerApi: "https://api.arbiscan.io" },
  10:    { name: "Optimism",  symbol: "ETH", viemChain: optimism, rpc: "https://mainnet.optimism.io",       explorerApi: "https://api-optimistic.etherscan.io" },
  8453:  { name: "Base",      symbol: "ETH", viemChain: base,     rpc: "https://mainnet.base.org",          explorerApi: "https://api.basescan.org" },
};

function getChainId(req: Request): number {
  const id = parseInt((req.query.chainId as string) || "56", 10);
  return CHAIN_META[id] ? id : 56;
}

function getClient(chainId: number) {
  const meta = CHAIN_META[chainId] ?? CHAIN_META[56];
  const rpc = chainId === 56 ? (process.env.RPC_URL || meta.rpc) : meta.rpc;
  return createPublicClient({ chain: meta.viemChain, transport: http(rpc) });
}

export async function registerRoutes(app: Express): Promise<Server> {

  app.get("/api/safe/info", async (req: Request, res: Response) => {
    try {
      const safeAddress = (req.query.address as string) || DEFAULT_SAFE;
      const chainId = getChainId(req);
      const client = getClient(chainId);
      const meta = CHAIN_META[chainId];

      const [owners, threshold, balance, nonce] = await Promise.all([
        client.readContract({ address: safeAddress as Address, abi: SAFE_ABI, functionName: "getOwners" }),
        client.readContract({ address: safeAddress as Address, abi: SAFE_ABI, functionName: "getThreshold" }),
        client.getBalance({ address: safeAddress as Address }),
        client.readContract({ address: safeAddress as Address, abi: SAFE_ABI, functionName: "nonce" }),
      ]);

      res.json({
        address: safeAddress,
        owners: owners as string[],
        threshold: Number(threshold),
        balance: formatEther(balance),
        balanceWei: balance.toString(),
        nonce: Number(nonce),
        chain: meta.name,
        chainId,
        symbol: meta.symbol,
      });
    } catch (error: any) {
      console.error("Safe info error:", error.message);
      res.status(500).json({ error: error.message || "Failed to fetch Safe info" });
    }
  });

  app.get("/api/safe/tokens", async (req: Request, res: Response) => {
    try {
      const safeAddress = (req.query.address as string) || DEFAULT_SAFE;
      const chainId = getChainId(req);
      const client = getClient(chainId);
      const tokens = CHAIN_TOKENS[chainId] ?? CHAIN_TOKENS[56];

      const tokenBalances = await Promise.all(
        tokens.map(async (token) => {
          try {
            const balance = await client.readContract({ address: token.address, abi: ERC20_ABI, functionName: "balanceOf", args: [safeAddress as Address] });
            const formatted = Number(balance) / Math.pow(10, token.decimals);
            return { ...token, balance: formatted.toString(), balanceRaw: balance.toString(), hasBalance: Number(balance) > 0 };
          } catch {
            return { ...token, balance: "0", balanceRaw: "0", hasBalance: false };
          }
        })
      );

      res.json({ address: safeAddress, tokens: tokenBalances.filter(t => t.hasBalance), allTokens: tokenBalances });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch token balances" });
    }
  });

  app.post("/api/safe/verify", async (req: Request, res: Response) => {
    try {
      const { oldAddress, newAddress, chainId: rawChainId } = req.body;
      if (!oldAddress || !newAddress) return res.status(400).json({ error: "Both addresses are required" });

      const chainId = CHAIN_META[parseInt(rawChainId || "56")] ? parseInt(rawChainId || "56") : 56;
      const client = getClient(chainId);

      const [oldOwners, oldThreshold, oldBalance, newOwners, newThreshold, newBalance] = await Promise.all([
        client.readContract({ address: oldAddress as Address, abi: SAFE_ABI, functionName: "getOwners" }),
        client.readContract({ address: oldAddress as Address, abi: SAFE_ABI, functionName: "getThreshold" }),
        client.getBalance({ address: oldAddress as Address }),
        client.readContract({ address: newAddress as Address, abi: SAFE_ABI, functionName: "getOwners" }),
        client.readContract({ address: newAddress as Address, abi: SAFE_ABI, functionName: "getThreshold" }),
        client.getBalance({ address: newAddress as Address }),
      ]);

      const oldOwnerSet = new Set((oldOwners as string[]).map(o => o.toLowerCase()));
      const newOwnerSet = new Set((newOwners as string[]).map(o => o.toLowerCase()));
      const ownersMatch = oldOwnerSet.size === newOwnerSet.size && [...oldOwnerSet].every(o => newOwnerSet.has(o));

      res.json({
        oldSafe: { address: oldAddress, owners: oldOwners, threshold: Number(oldThreshold), balance: formatEther(oldBalance) },
        newSafe: { address: newAddress, owners: newOwners, threshold: Number(newThreshold), balance: formatEther(newBalance) },
        verification: { ownersMatch, thresholdMatch: Number(oldThreshold) === Number(newThreshold), configMatch: ownersMatch && Number(oldThreshold) === Number(newThreshold) },
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Verification failed" });
    }
  });

  app.get("/api/chain/status", async (req: Request, res: Response) => {
    try {
      const chainId = getChainId(req);
      const client = getClient(chainId);
      const meta = CHAIN_META[chainId];

      const [blockNumber, gasPrice] = await Promise.all([client.getBlockNumber(), client.getGasPrice()]);

      res.json({
        chain: meta.name,
        chainId,
        symbol: meta.symbol,
        blockNumber: Number(blockNumber),
        gasPrice: formatEther(gasPrice),
        gasPriceGwei: (Number(gasPrice) / 1e9).toFixed(2),
        rpcConnected: true,
      });
    } catch (error: any) {
      const chainId = getChainId(req);
      const meta = CHAIN_META[chainId] ?? CHAIN_META[56];
      res.json({ chain: meta.name, chainId, symbol: meta.symbol, rpcConnected: false, error: error.message });
    }
  });

  app.get("/api/chain/gas-history", async (req: Request, res: Response) => {
    try {
      const chainId = getChainId(req);
      const client = getClient(chainId);
      const latestBlockNumber = await client.getBlockNumber();

      const blockPromises = [];
      for (let i = 0; i < 10; i++) {
        const blockNum = latestBlockNumber - BigInt(i);
        if (blockNum >= 0n) blockPromises.push(client.getBlock({ blockNumber: blockNum }));
      }
      const rawBlocks = await Promise.all(blockPromises);

      const blocks = rawBlocks.map(block => ({
        blockNumber: Number(block.number),
        gasPrice: block.baseFeePerGas ? (Number(block.baseFeePerGas) / 1e9).toFixed(4) : "3",
        timestamp: Number(block.timestamp),
      }));

      const total = blocks.reduce((sum, b) => sum + parseFloat(b.gasPrice), 0);
      const averageGasPrice = blocks.length > 0 ? (total / blocks.length).toFixed(4) : "0";

      res.json({ blocks, latestBlock: Number(latestBlockNumber), averageGasPrice, chainId });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch gas history" });
    }
  });

  app.get("/api/safe/transactions", async (req: Request, res: Response) => {
    try {
      const safeAddress = (req.query.address as string) || DEFAULT_SAFE;
      const chainId = getChainId(req);
      const meta = CHAIN_META[chainId] ?? CHAIN_META[56];
      const url = `${meta.explorerApi}/api?module=account&action=txlist&address=${safeAddress}&startblock=0&endblock=99999999&page=1&offset=25&sort=desc`;

      const response = await fetch(url);
      const data = await response.json() as any;

      if (data.status !== "1" || !Array.isArray(data.result)) {
        return res.json({ address: safeAddress, transactions: [], message: data.message || "No transactions found" });
      }

      const transactions = data.result.map((tx: any) => ({
        hash: tx.hash,
        from: tx.from,
        to: tx.to,
        value: formatEther(BigInt(tx.value || "0")),
        timeStamp: tx.timeStamp,
        isError: tx.isError === "1",
        gasUsed: tx.gasUsed,
      }));

      res.json({ address: safeAddress, transactions, count: transactions.length });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch transactions" });
    }
  });

  app.get("/api/safe/internal-transactions", async (req: Request, res: Response) => {
    try {
      const safeAddress = (req.query.address as string) || DEFAULT_SAFE;
      const chainId = getChainId(req);
      const meta = CHAIN_META[chainId] ?? CHAIN_META[56];
      const url = `${meta.explorerApi}/api?module=account&action=txlistinternal&address=${safeAddress}&startblock=0&endblock=99999999&page=1&offset=25&sort=desc`;

      const response = await fetch(url);
      const data = await response.json() as any;

      if (data.status !== "1" || !Array.isArray(data.result)) {
        return res.json({ address: safeAddress, transactions: [], message: data.message || "No internal transactions found" });
      }

      const transactions = data.result.map((tx: any) => ({
        hash: tx.hash,
        from: tx.from,
        to: tx.to,
        value: formatEther(BigInt(tx.value || "0")),
        timeStamp: tx.timeStamp,
        isError: tx.isError === "1",
        gasUsed: tx.gasUsed,
        type: tx.type,
      }));

      res.json({ address: safeAddress, transactions, count: transactions.length });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch internal transactions" });
    }
  });

  app.get("/api/safe/modules", async (req: Request, res: Response) => {
    try {
      const safeAddress = (req.query.address as string) || DEFAULT_SAFE;
      const chainId = getChainId(req);
      const client = getClient(chainId);

      const modules = await client.readContract({ address: safeAddress as Address, abi: SAFE_ABI, functionName: "getModules" });
      const modulesList = modules as string[];

      res.json({ address: safeAddress, modules: modulesList, moduleCount: modulesList.length });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch Safe modules" });
    }
  });

  app.get("/api/chain/bnb-price", async (_req: Request, res: Response) => {
    try {
      const url = "https://api.coingecko.com/api/v3/simple/price?ids=binancecoin,ethereum,matic-network&vs_currencies=usd&include_24hr_change=true";
      const response = await fetch(url);
      const data = await response.json() as any;

      res.json({
        prices: {
          BNB: { price: data.binancecoin?.usd ?? 0, change24h: data.binancecoin?.usd_24h_change ?? 0 },
          ETH: { price: data.ethereum?.usd ?? 0, change24h: data.ethereum?.usd_24h_change ?? 0 },
          POL: { price: data["matic-network"]?.usd ?? 0, change24h: data["matic-network"]?.usd_24h_change ?? 0 },
        },
        price: data.binancecoin?.usd ?? 0,
        change24h: data.binancecoin?.usd_24h_change ?? 0,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch prices" });
    }
  });

  app.get("/api/safe/address-lookup", async (req: Request, res: Response) => {
    try {
      const address = req.query.address as string;
      if (!address) return res.status(400).json({ error: "address query parameter is required" });

      const chainId = getChainId(req);
      const client = getClient(chainId);

      try {
        const [owners, threshold] = await Promise.all([
          client.readContract({ address: address as Address, abi: SAFE_ABI, functionName: "getOwners" }),
          client.readContract({ address: address as Address, abi: SAFE_ABI, functionName: "getThreshold" }),
        ]);
        res.json({ isSafe: true, address, owners: owners as string[], threshold: Number(threshold), chainId });
      } catch {
        res.json({ isSafe: false, address, chainId });
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to perform address lookup" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
