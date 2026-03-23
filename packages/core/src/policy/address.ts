import { networks } from "@arkade-os/sdk";
import type { PolicyKeys, NetworkType } from "../types.js";
import { buildPolicyScripts } from "./scripts.js";
import { createVtxoScript } from "./vtxo-script.js";

/**
 * Derives the policy taproot address from the three public keys.
 * This is deterministic: same keys and block height always produce the same address.
 *
 * @param keys - The three public keys (holder, insurer, server)
 * @param currentBlockHeight - Current blockchain height for CLTV calculations
 * @param network - Target network ("bitcoin" or "regtest")
 * @returns Bech32m taproot address string
 */
export function getPolicyAddress(
  keys: PolicyKeys,
  currentBlockHeight: bigint,
  network: NetworkType = "bitcoin"
): string {
  const scripts = buildPolicyScripts(keys, currentBlockHeight);
  const vtxoScript = createVtxoScript(scripts);

  const hrp = network === "bitcoin" ? networks.bitcoin.hrp : networks.regtest.hrp;

  return vtxoScript.address(hrp, keys.serverPubkey).encode();
}
