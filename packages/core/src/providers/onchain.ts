import { EsploraProvider } from "@arkade-os/sdk";
import { DEFAULT_CONFIG } from "../constants.js";

/**
 * Creates an onchain provider for blockchain queries.
 *
 * @param esploraUrl - Esplora API URL (defaults to mempool.space)
 * @returns EsploraProvider instance
 */
export function createOnchainProvider(
  esploraUrl: string = "https://mempool.space/api"
): EsploraProvider {
  return new EsploraProvider(esploraUrl);
}

/**
 * Gets the current blockchain tip height.
 *
 * @param provider - EsploraProvider instance
 * @returns Current block height as bigint
 */
export async function getChainTip(provider: EsploraProvider): Promise<bigint> {
  try {
    const tip = await provider.getChainTip();
    return BigInt(tip.height);
  } catch (error) {
    // SDK's isValidBlocksTip has a bug (missing return in every() callback)
    // Parse the error message to extract height from the JSON array
    if (error instanceof Error && error.message.includes("Invalid chain tip:")) {
      const jsonStr = error.message.replace("Invalid chain tip: ", "");
      const blocks = JSON.parse(jsonStr) as { height: number }[];
      if (blocks.length > 0) {
        return BigInt(blocks[0].height);
      }
    }
    throw error;
  }
}
