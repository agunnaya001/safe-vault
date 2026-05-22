import { createContext, useContext, useState, useEffect, useMemo, useCallback, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_CHAIN_ID } from "@/constants/chains";

export interface SafeEntry {
  address: string;
  label: string;
  addedAt: string;
  chainId: number;
}

interface SafeContextValue {
  safes: SafeEntry[];
  activeSafe: SafeEntry | null;
  addSafe: (address: string, label: string, chainId?: number) => void;
  removeSafe: (address: string) => void;
  setActiveSafe: (address: string) => void;
  isLoaded: boolean;
}

const STORAGE_KEY = "safevault_safes_v2";
const ACTIVE_KEY = "safevault_active_v2";
const DEFAULT_SAFE: SafeEntry = {
  address: "0x31e148CC048cab695cE180f7d503F65C52A02E13",
  label: "Main Safe",
  addedAt: new Date().toISOString(),
  chainId: DEFAULT_CHAIN_ID,
};

const SafeContext = createContext<SafeContextValue | null>(null);

export function SafeProvider({ children }: { children: ReactNode }) {
  const [safes, setSafes] = useState<SafeEntry[]>([DEFAULT_SAFE]);
  const [activeAddress, setActiveAddress] = useState<string>(DEFAULT_SAFE.address);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    loadSafes();
  }, []);

  const loadSafes = async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      const storedActive = await AsyncStorage.getItem(ACTIVE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as SafeEntry[];
        const migrated = parsed.map(s => ({ ...s, chainId: s.chainId ?? DEFAULT_CHAIN_ID }));
        if (migrated.length > 0) {
          setSafes(migrated);
          if (storedActive && migrated.find(s => s.address === storedActive)) {
            setActiveAddress(storedActive);
          } else {
            setActiveAddress(migrated[0].address);
          }
        }
      }
    } catch {}
    setIsLoaded(true);
  };

  const persistSafes = async (newSafes: SafeEntry[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newSafes));
    } catch {}
  };

  const addSafe = useCallback((address: string, label: string, chainId: number = DEFAULT_CHAIN_ID) => {
    setSafes(prev => {
      if (prev.find(s => s.address.toLowerCase() === address.toLowerCase())) return prev;
      const next = [...prev, { address, label, addedAt: new Date().toISOString(), chainId }];
      persistSafes(next);
      return next;
    });
  }, []);

  const removeSafe = useCallback((address: string) => {
    setSafes(prev => {
      const next = prev.filter(s => s.address.toLowerCase() !== address.toLowerCase());
      if (next.length === 0) {
        const fallback = [DEFAULT_SAFE];
        persistSafes(fallback);
        setActiveAddress(DEFAULT_SAFE.address);
        AsyncStorage.setItem(ACTIVE_KEY, DEFAULT_SAFE.address);
        return fallback;
      }
      persistSafes(next);
      if (activeAddress.toLowerCase() === address.toLowerCase()) {
        setActiveAddress(next[0].address);
        AsyncStorage.setItem(ACTIVE_KEY, next[0].address);
      }
      return next;
    });
  }, [activeAddress]);

  const setActiveSafeAddr = useCallback((address: string) => {
    setActiveAddress(address);
    AsyncStorage.setItem(ACTIVE_KEY, address);
  }, []);

  const activeSafe = useMemo(() => safes.find(s => s.address === activeAddress) || safes[0] || null, [safes, activeAddress]);

  const value = useMemo(() => ({
    safes, activeSafe, addSafe, removeSafe, setActiveSafe: setActiveSafeAddr, isLoaded,
  }), [safes, activeSafe, addSafe, removeSafe, setActiveSafeAddr, isLoaded]);

  return <SafeContext.Provider value={value}>{children}</SafeContext.Provider>;
}

export function useSafeContext() {
  const ctx = useContext(SafeContext);
  if (!ctx) throw new Error("useSafeContext must be used within SafeProvider");
  return ctx;
}
