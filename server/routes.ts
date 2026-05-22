import type { Express, Request, Response } from "express";
import { createServer, type Server } from "node:http";
import { createPublicClient, http, formatEther, parseEther, type Address } from "viem";
import { bsc } from "viem/chains";

const SAFE_ABI = [
  {
    inputs: [],
    name: "getOwners",
    outputs: [{ internalType: "address[]", name: "", type: "address[]" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getThreshold",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "nonce",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getModules",
    outputs: [{ internalType: "address[]", name: "", type: "address[]" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

const ERC20_ABI = [
  {
    inputs: [{ name: "account", type: "address" }],
    name: "balanceOf",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "symbol",
    outputs: [{ name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "decimals",
    outputs: [{ name: "", type: "uint8" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

const DEFAULT_SAFE = "0x31e148CC048cab695cE180f7d503F65C52A02E13";

const POPULAR_BEP20: { address: Address; symbol: string; decimals: number }[] = [
  { address: "0x55d398326f99059fF775485246999027B3197955", symbol: "USDT", decimals: 18 },
  { address: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d", symbol: "USDC", decimals: 18 },
  { address: "0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56", symbol: "BUSD", decimals: 18 },
  { address: "0x2170Ed0880ac9A755fd29B2688956BD959F933F8", symbol: "ETH", decimals: 18 },
  { address: "0x7130d2A12B9BCbFAe4f2634d864A1Ee1Ce3Ead9c", symbol: "BTCB", decimals: 18 },
];

function getClient(rpcUrl?: string) {
  const url = rpcUrl || process.env.RPC_URL || "https://bsc-dataseed1.binance.org";
  return createPublicClient({
    chain: bsc,
    transport: http(url),
  });
}

export async function registerRoutes(app: Express): Promise<Server> {
  app.get("/api/safe/info", async (req: Request, res: Response) => {
    try {
      const safeAddress = (req.query.address as string) || DEFAULT_SAFE;
      const client = getClient();

      const [owners, threshold, balance, nonce] = await Promise.all([
        client.readContract({
          address: safeAddress as Address,
          abi: SAFE_ABI,
          functionName: "getOwners",
        }),
        client.readContract({
          address: safeAddress as Address,
          abi: SAFE_ABI,
          functionName: "getThreshold",
        }),
        client.getBalance({ address: safeAddress as Address }),
        client.readContract({
          address: safeAddress as Address,
          abi: SAFE_ABI,
          functionName: "nonce",
        }),
      ]);

      res.json({
        address: safeAddress,
        owners: owners as string[],
        threshold: Number(threshold),
        balance: formatEther(balance),
        balanceWei: balance.toString(),
        nonce: Number(nonce),
        chain: "BNB Smart Chain",
        chainId: 56,
      });
    } catch (error: any) {
      console.error("Safe info error:", error.message);
      res.status(500).json({ error: error.message || "Failed to fetch Safe info" });
    }
  });

  app.get("/api/safe/tokens", async (req: Request, res: Response) => {
    try {
      const safeAddress = (req.query.address as string) || DEFAULT_SAFE;
      const client = getClient();

      const tokenBalances = await Promise.all(
        POPULAR_BEP20.map(async (token) => {
          try {
            const balance = await client.readContract({
              address: token.address,
              abi: ERC20_ABI,
              functionName: "balanceOf",
              args: [safeAddress as Address],
            });
            const formatted = Number(balance) / Math.pow(10, token.decimals);
            return {
              ...token,
              balance: formatted.toString(),
              balanceRaw: balance.toString(),
              hasBalance: Number(balance) > 0,
            };
          } catch {
            return { ...token, balance: "0", balanceRaw: "0", hasBalance: false };
          }
        })
      );

      res.json({
        address: safeAddress,
        tokens: tokenBalances.filter((t) => t.hasBalance),
        allTokens: tokenBalances,
      });
    } catch (error: any) {
      console.error("Token balance error:", error.message);
      res.status(500).json({ error: error.message || "Failed to fetch token balances" });
    }
  });

  app.post("/api/safe/verify", async (req: Request, res: Response) => {
    try {
      const { oldAddress, newAddress } = req.body;
      if (!oldAddress || !newAddress) {
        return res.status(400).json({ error: "Both oldAddress and newAddress are required" });
      }

      const client = getClient();

      const [oldOwners, oldThreshold, oldBalance, newOwners, newThreshold, newBalance] =
        await Promise.all([
          client.readContract({ address: oldAddress as Address, abi: SAFE_ABI, functionName: "getOwners" }),
          client.readContract({ address: oldAddress as Address, abi: SAFE_ABI, functionName: "getThreshold" }),
          client.getBalance({ address: oldAddress as Address }),
          client.readContract({ address: newAddress as Address, abi: SAFE_ABI, functionName: "getOwners" }),
          client.readContract({ address: newAddress as Address, abi: SAFE_ABI, functionName: "getThreshold" }),
          client.getBalance({ address: newAddress as Address }),
        ]);

      const oldOwnerSet = new Set((oldOwners as string[]).map((o) => o.toLowerCase()));
      const newOwnerSet = new Set((newOwners as string[]).map((o) => o.toLowerCase()));
      const ownersMatch =
        oldOwnerSet.size === newOwnerSet.size &&
        [...oldOwnerSet].every((o) => newOwnerSet.has(o));

      const thresholdMatch = Number(oldThreshold) === Number(newThreshold);

      res.json({
        oldSafe: {
          address: oldAddress,
          owners: oldOwners,
          threshold: Number(oldThreshold),
          balance: formatEther(oldBalance),
        },
        newSafe: {
          address: newAddress,
          owners: newOwners,
          threshold: Number(newThreshold),
          balance: formatEther(newBalance),
        },
        verification: {
          ownersMatch,
          thresholdMatch,
          configMatch: ownersMatch && thresholdMatch,
        },
      });
    } catch (error: any) {
      console.error("Verify error:", error.message);
      res.status(500).json({ error: error.message || "Verification failed" });
    }
  });

  app.get("/api/safe/history", async (_req: Request, res: Response) => {
    res.json({
      migrations: [
        {
          id: "mig_001",
          oldSafe: DEFAULT_SAFE,
          newSafe: "0x0000000000000000000000000000000000000000",
          status: "pending",
          timestamp: new Date().toISOString(),
          steps: [
            { name: "Clone Owners", status: "completed" },
            { name: "Deploy Safe", status: "pending" },
            { name: "Transfer Funds", status: "pending" },
            { name: "Verify", status: "pending" },
          ],
        },
      ],
    });
  });

  app.get("/api/chain/status", async (_req: Request, res: Response) => {
    try {
      const client = getClient();
      const blockNumber = await client.getBlockNumber();
      const gasPrice = await client.getGasPrice();

      res.json({
        chain: "BNB Smart Chain",
        chainId: 56,
        blockNumber: Number(blockNumber),
        gasPrice: formatEther(gasPrice),
        gasPriceGwei: (Number(gasPrice) / 1e9).toFixed(2),
        rpcConnected: true,
      });
    } catch (error: any) {
      res.json({
        chain: "BNB Smart Chain",
        chainId: 56,
        rpcConnected: false,
        error: error.message,
      });
    }
  });

  app.get("/api/safe/transactions", async (req: Request, res: Response) => {
    try {
      const safeAddress = (req.query.address as string) || DEFAULT_SAFE;
      const url = `https://api.bscscan.com/api?module=account&action=txlist&address=${safeAddress}&startblock=0&endblock=99999999&page=1&offset=20&sort=desc`;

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
      console.error("Transactions error:", error.message);
      res.status(500).json({ error: error.message || "Failed to fetch transactions" });
    }
  });

  app.get("/api/safe/internal-transactions", async (req: Request, res: Response) => {
    try {
      const safeAddress = (req.query.address as string) || DEFAULT_SAFE;
      const url = `https://api.bscscan.com/api?module=account&action=txlistinternal&address=${safeAddress}&startblock=0&endblock=99999999&page=1&offset=20&sort=desc`;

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
        contractAddress: tx.contractAddress,
      }));

      res.json({ address: safeAddress, transactions, count: transactions.length });
    } catch (error: any) {
      console.error("Internal transactions error:", error.message);
      res.status(500).json({ error: error.message || "Failed to fetch internal transactions" });
    }
  });

  app.get("/api/chain/gas-history", async (_req: Request, res: Response) => {
    try {
      const client = getClient();
      const latestBlockNumber = await client.getBlockNumber();

      const blockPromises = [];
      for (let i = 0; i < 10; i++) {
        const blockNum = latestBlockNumber - BigInt(i);
        if (blockNum >= 0n) {
          blockPromises.push(client.getBlock({ blockNumber: blockNum }));
        }
      }

      const rawBlocks = await Promise.all(blockPromises);

      const blocks = rawBlocks.map((block) => {
        const gasPriceGwei = block.baseFeePerGas
          ? Number(block.baseFeePerGas) / 1e9
          : 3;
        return {
          blockNumber: Number(block.number),
          gasPrice: gasPriceGwei.toFixed(4),
          timestamp: Number(block.timestamp),
        };
      });

      const total = blocks.reduce((sum, b) => sum + parseFloat(b.gasPrice), 0);
      const averageGasPrice = blocks.length > 0 ? (total / blocks.length).toFixed(4) : "0";

      res.json({
        blocks,
        latestBlock: Number(latestBlockNumber),
        averageGasPrice,
      });
    } catch (error: any) {
      console.error("Gas history error:", error.message);
      res.status(500).json({ error: error.message || "Failed to fetch gas history" });
    }
  });

  app.get("/api/safe/modules", async (req: Request, res: Response) => {
    try {
      const safeAddress = (req.query.address as string) || DEFAULT_SAFE;
      const client = getClient();

      const modules = await client.readContract({
        address: safeAddress as Address,
        abi: SAFE_ABI,
        functionName: "getModules",
      });

      const modulesList = modules as string[];

      res.json({
        address: safeAddress,
        modules: modulesList,
        moduleCount: modulesList.length,
      });
    } catch (error: any) {
      console.error("Modules error:", error.message);
      res.status(500).json({ error: error.message || "Failed to fetch Safe modules" });
    }
  });

  app.get("/api/chain/bnb-price", async (_req: Request, res: Response) => {
    try {
      const url = "https://api.coingecko.com/api/v3/simple/price?ids=binancecoin&vs_currencies=usd&include_24hr_change=true";
      const response = await fetch(url);
      const data = await response.json() as any;

      if (!data.binancecoin) {
        return res.status(502).json({ error: "Failed to fetch BNB price from CoinGecko" });
      }

      res.json({
        price: data.binancecoin.usd,
        change24h: data.binancecoin.usd_24h_change,
      });
    } catch (error: any) {
      console.error("BNB price error:", error.message);
      res.status(500).json({ error: error.message || "Failed to fetch BNB price" });
    }
  });

  app.get("/api/safe/address-lookup", async (req: Request, res: Response) => {
    try {
      const address = req.query.address as string;
      if (!address) {
        return res.status(400).json({ error: "address query parameter is required" });
      }

      const client = getClient();

      try {
        const [owners, threshold] = await Promise.all([
          client.readContract({
            address: address as Address,
            abi: SAFE_ABI,
            functionName: "getOwners",
          }),
          client.readContract({
            address: address as Address,
            abi: SAFE_ABI,
            functionName: "getThreshold",
          }),
        ]);

        res.json({
          isSafe: true,
          address,
          owners: owners as string[],
          threshold: Number(threshold),
        });
      } catch {
        res.json({
          isSafe: false,
          address,
        });
      }
    } catch (error: any) {
      console.error("Address lookup error:", error.message);
      res.status(500).json({ error: error.message || "Failed to perform address lookup" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
