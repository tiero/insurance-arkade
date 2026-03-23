import { RestIndexerProvider } from "@arkade-os/sdk";
import { hex } from "@scure/base";
import type { Policy, PolicyVtxo } from "../types.js";
import { DEFAULT_CONFIG } from "../constants.js";

interface VtxoResponse {
  txid: string;
  vout: number;
  value: number | bigint | string;
  blockHeight?: number;
  spent?: boolean;
  spentBy?: { txid: string; leafIndex?: number };
}

/**
 * Creates an indexer provider for VTXO queries.
 *
 * @param serverUrl - Arkade indexer URL (defaults to arkade.computer)
 * @returns RestIndexerProvider instance
 */
export function createIndexerProvider(
  serverUrl: string = DEFAULT_CONFIG.serverUrl
): RestIndexerProvider {
  return new RestIndexerProvider(serverUrl);
}

/**
 * Gets all VTXOs at a policy address.
 *
 * @param provider - Indexer provider instance
 * @param policy - Policy to query VTXOs for
 * @param spendableOnly - Only return unspent VTXOs (default: true)
 * @returns Array of PolicyVtxo objects
 */
export async function getPolicyVtxos(
  provider: RestIndexerProvider,
  policy: Policy,
  spendableOnly: boolean = true
): Promise<PolicyVtxo[]> {
  const result = await provider.getVtxos({
    scripts: [hex.encode(policy.pkScript)],
    spendableOnly,
  });

  return result.vtxos.map((vtxo: VtxoResponse) => ({
    txid: vtxo.txid,
    vout: vtxo.vout,
    value: BigInt(vtxo.value),
    blockHeight: vtxo.blockHeight,
    spent: vtxo.spent ?? false,
    spentBy: vtxo.spentBy
      ? {
          txid: vtxo.spentBy.txid,
          leafIndex: vtxo.spentBy.leafIndex ?? 0,
        }
      : undefined,
  }));
}

/**
 * Gets VTXOs by script hex directly.
 *
 * @param provider - Indexer provider instance
 * @param scriptHex - Script as hex string
 * @param spendableOnly - Only return unspent VTXOs (default: true)
 * @returns Array of PolicyVtxo objects
 */
export async function getVtxosByScript(
  provider: RestIndexerProvider,
  scriptHex: string,
  spendableOnly: boolean = true
): Promise<PolicyVtxo[]> {
  const result = await provider.getVtxos({
    scripts: [scriptHex],
    spendableOnly,
  });

  return result.vtxos.map((vtxo: VtxoResponse) => ({
    txid: vtxo.txid,
    vout: vtxo.vout,
    value: BigInt(vtxo.value),
    blockHeight: vtxo.blockHeight,
    spent: vtxo.spent ?? false,
    spentBy: vtxo.spentBy
      ? {
          txid: vtxo.spentBy.txid,
          leafIndex: vtxo.spentBy.leafIndex ?? 0,
        }
      : undefined,
  }));
}
