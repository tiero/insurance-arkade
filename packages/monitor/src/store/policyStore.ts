import { create } from "zustand";
import {
  createPolicy,
  getPolicyVtxos,
  type Policy,
  type PolicyVtxo,
  type NetworkType,
} from "@insurance-arkade/core";
import { hex } from "@scure/base";
import { useConnectionStore } from "./connectionStore";

const STORAGE_KEY = "insurance-arkade-policies";

interface StoredPolicy {
  holderPubkeyHex: string;
  insurerPubkeyHex: string;
  startDate: string; // ISO string
  startTimestamp: number; // Unix timestamp in seconds
}

interface TrackedPolicy {
  policy: Policy;
  holderPubkeyHex: string;
  insurerPubkeyHex: string;
  startDate: Date;
  startTimestamp: bigint; // Unix timestamp in seconds
  vtxos: PolicyVtxo[];
  lastUpdated: Date;
}

interface PolicyState {
  policies: Map<string, TrackedPolicy>;
  isLoading: boolean;
  error: string | null;

  addPolicy: (
    holderPubkeyHex: string,
    insurerPubkeyHex: string,
    startDate: Date
  ) => Promise<void>;
  removePolicy: (address: string) => void;
  refreshPolicy: (address: string) => Promise<void>;
  refreshAll: () => Promise<void>;
  loadFromStorage: () => Promise<void>;
}

function savePolicies(policies: Map<string, TrackedPolicy>) {
  const stored: StoredPolicy[] = [];
  for (const tracked of policies.values()) {
    stored.push({
      holderPubkeyHex: tracked.holderPubkeyHex,
      insurerPubkeyHex: tracked.insurerPubkeyHex,
      startDate: tracked.startDate.toISOString(),
      startTimestamp: Number(tracked.startTimestamp),
    });
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
}

function loadStoredPolicies(): StoredPolicy[] {
  const data = localStorage.getItem(STORAGE_KEY);
  if (!data) return [];
  try {
    return JSON.parse(data);
  } catch {
    return [];
  }
}

export const usePolicyStore = create<PolicyState>((set, get) => ({
  policies: new Map(),
  isLoading: false,
  error: null,

  addPolicy: async (holderPubkeyHex, insurerPubkeyHex, startDate) => {
    const { serverInfo, indexerProvider } =
      useConnectionStore.getState();
    if (!serverInfo || !indexerProvider) {
      set({ error: "Not connected to server" });
      return;
    }

    set({ isLoading: true, error: null });

    try {
      const holderPubkey = hex.decode(holderPubkeyHex);
      const insurerPubkey = hex.decode(insurerPubkeyHex);

      // Convert start date to Unix timestamp in seconds
      const startTimestamp = BigInt(Math.floor(startDate.getTime() / 1000));

      const network: NetworkType =
        serverInfo.network === "regtest" ? "regtest" : "bitcoin";

      const policy = createPolicy(
        {
          holderPubkey,
          insurerPubkey,
          serverPubkey: serverInfo.pubkey,
        },
        startTimestamp,
        network
      );

      const vtxos = await getPolicyVtxos(indexerProvider, policy, true);

      const tracked: TrackedPolicy = {
        policy,
        holderPubkeyHex,
        insurerPubkeyHex,
        startDate,
        startTimestamp,
        vtxos,
        lastUpdated: new Date(),
      };

      set((state) => {
        const newPolicies = new Map(state.policies);
        newPolicies.set(policy.address, tracked);
        savePolicies(newPolicies);
        return { policies: newPolicies, isLoading: false };
      });
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : "Failed to add policy",
      });
    }
  },

  removePolicy: (address) => {
    set((state) => {
      const newPolicies = new Map(state.policies);
      newPolicies.delete(address);
      savePolicies(newPolicies);
      return { policies: newPolicies };
    });
  },

  refreshPolicy: async (address) => {
    const { indexerProvider } = useConnectionStore.getState();
    const tracked = get().policies.get(address);

    if (!indexerProvider || !tracked) return;

    try {
      const vtxos = await getPolicyVtxos(indexerProvider, tracked.policy, true);

      set((state) => {
        const newPolicies = new Map(state.policies);
        newPolicies.set(address, {
          ...tracked,
          vtxos,
          lastUpdated: new Date(),
        });
        return { policies: newPolicies };
      });
    } catch (error) {
      console.error("Failed to refresh policy:", error);
    }
  },

  refreshAll: async () => {
    const policies = get().policies;
    for (const address of policies.keys()) {
      await get().refreshPolicy(address);
    }
  },

  loadFromStorage: async () => {
    const { serverInfo, indexerProvider } = useConnectionStore.getState();
    if (!serverInfo || !indexerProvider) return;

    const stored = loadStoredPolicies();
    if (stored.length === 0) return;

    set({ isLoading: true });

    const network: NetworkType =
      serverInfo.network === "regtest" ? "regtest" : "bitcoin";

    for (const item of stored) {
      try {
        const holderPubkey = hex.decode(item.holderPubkeyHex);
        const insurerPubkey = hex.decode(item.insurerPubkeyHex);
        const startTimestamp = BigInt(item.startTimestamp);

        const policy = createPolicy(
          {
            holderPubkey,
            insurerPubkey,
            serverPubkey: serverInfo.pubkey,
          },
          startTimestamp,
          network
        );

        const vtxos = await getPolicyVtxos(indexerProvider, policy, true);

        const tracked: TrackedPolicy = {
          policy,
          holderPubkeyHex: item.holderPubkeyHex,
          insurerPubkeyHex: item.insurerPubkeyHex,
          startDate: new Date(item.startDate),
          startTimestamp,
          vtxos,
          lastUpdated: new Date(),
        };

        set((state) => {
          const newPolicies = new Map(state.policies);
          newPolicies.set(policy.address, tracked);
          return { policies: newPolicies };
        });
      } catch (error) {
        console.error("Failed to load policy from storage:", error);
      }
    }

    set({ isLoading: false });
  },
}));
