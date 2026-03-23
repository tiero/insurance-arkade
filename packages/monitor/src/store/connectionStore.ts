import { create } from "zustand";
import {
  createArkProvider,
  createIndexerProvider,
  createOnchainProvider,
  getServerInfo,
  getChainTip,
  EsploraProvider,
  type ServerInfo,
  type RestArkProvider,
  type RestIndexerProvider,
} from "@insurance-arkade/core";

interface ConnectionState {
  isConnected: boolean;
  isConnecting: boolean;
  error: string | null;
  serverUrl: string;
  serverInfo: ServerInfo | null;
  arkProvider: RestArkProvider | null;
  indexerProvider: RestIndexerProvider | null;
  onchainProvider: EsploraProvider | null;
  currentBlockHeight: bigint | null;

  connect: (serverUrl?: string) => Promise<void>;
  disconnect: () => void;
  refreshBlockHeight: () => Promise<void>;
}

export const useConnectionStore = create<ConnectionState>((set, get) => ({
  isConnected: false,
  isConnecting: false,
  error: null,
  serverUrl: "https://arkade.computer",
  serverInfo: null,
  arkProvider: null,
  indexerProvider: null,
  onchainProvider: null,
  currentBlockHeight: null,

  connect: async (serverUrl?: string) => {
    const url = serverUrl || get().serverUrl;
    set({ isConnecting: true, error: null, serverUrl: url });

    try {
      console.log("Connecting to:", url);
      const arkProvider = createArkProvider(url);
      const indexerProvider = createIndexerProvider(url);
      console.log("Fetching server info...");
      const serverInfo = await getServerInfo(arkProvider);
      console.log("Server info received:", serverInfo);

      // Determine esplora URL based on network
      const esploraUrl =
        serverInfo.network === "regtest"
          ? "http://localhost:3000"
          : "https://mempool.space/api";
      const onchainProvider = createOnchainProvider(esploraUrl);

      // Mark as connected once we have server info
      console.log("Setting isConnected: true");
      set({
        isConnected: true,
        isConnecting: false,
        arkProvider,
        indexerProvider,
        onchainProvider,
        serverInfo,
      });
      console.log("Connection state updated");

      // Fetch block height in background (non-blocking)
      getChainTip(onchainProvider)
        .then((currentBlockHeight) => set({ currentBlockHeight }))
        .catch((err) => console.error("Failed to fetch block height:", err));
    } catch (error) {
      console.error("Connection failed:", error);
      set({
        isConnected: false,
        isConnecting: false,
        error: error instanceof Error ? error.message : "Connection failed",
        arkProvider: null,
        indexerProvider: null,
        onchainProvider: null,
        serverInfo: null,
        currentBlockHeight: null,
      });
    }
  },

  disconnect: () => {
    set({
      isConnected: false,
      arkProvider: null,
      indexerProvider: null,
      onchainProvider: null,
      serverInfo: null,
      currentBlockHeight: null,
    });
  },

  refreshBlockHeight: async () => {
    const { onchainProvider } = get();
    if (!onchainProvider) return;

    try {
      const currentBlockHeight = await getChainTip(onchainProvider);
      set({ currentBlockHeight });
    } catch (error) {
      console.error("Failed to refresh block height:", error);
    }
  },
}));
