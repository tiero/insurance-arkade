import {
  buildOffchainTx,
  CSVMultisigTapscript,
  type RestArkProvider,
  type RestIndexerProvider,
} from "@arkade-os/sdk";
import { hex } from "@scure/base";
import type { Policy, PolicyOutput } from "../types.js";
import { parseVtxoId } from "../utils/encoding.js";
import { getPolicyVtxos } from "../providers/indexer.js";

/**
 * Builds a cooperative close (forfeit) transaction using Leaf 0.
 * Requires holder + insurer + server signatures.
 *
 * @param policy - The policy containing VtxoScript and scripts
 * @param vtxoId - VTXO identifier (txid:vout format)
 * @param outputs - Transaction outputs (split between parties)
 * @param arkProvider - Ark provider for server info
 * @param indexerProvider - Indexer provider for VTXO lookup
 * @returns Built transaction components ready for signing
 */
export async function buildForfeitTx(
  policy: Policy,
  vtxoId: string,
  outputs: PolicyOutput[],
  arkProvider: RestArkProvider,
  indexerProvider: RestIndexerProvider
): Promise<{
  arkTx: unknown;
  checkpoints: unknown[];
  psbt: Uint8Array;
  checkpointPsbts: Uint8Array[];
}> {
  const { txid, vout } = parseVtxoId(vtxoId);

  // Get server info for unroll script
  const info = await arkProvider.getInfo();
  const serverUnrollScript = CSVMultisigTapscript.decode(
    hex.decode(info.checkpointTapscript)
  );

  // Find the VTXO
  const vtxos = await getPolicyVtxos(indexerProvider, policy, true);
  const vtxo = vtxos.find((v) => v.txid === txid && v.vout === vout);

  if (!vtxo) {
    throw new Error(`VTXO not found: ${vtxoId}`);
  }

  // Build input targeting Leaf 0 (forfeit)
  const input = {
    txid: vtxo.txid,
    vout: vtxo.vout,
    value: vtxo.value,
    tapLeafScript: policy.vtxoScript.findLeaf(
      hex.encode(policy.scripts.forfeit)
    ),
    tapTree: policy.vtxoScript.encode(),
  };

  // Build offchain transaction
  const { arkTx, checkpoints } = buildOffchainTx(
    [input],
    outputs.map((o) => ({ amount: o.amount, script: o.script })),
    serverUnrollScript
  );

  return {
    arkTx,
    checkpoints,
    psbt: (arkTx as { toPSBT: () => Uint8Array }).toPSBT(),
    checkpointPsbts: checkpoints.map(
      (c: { toPSBT: () => Uint8Array }) => c.toPSBT()
    ),
  };
}
