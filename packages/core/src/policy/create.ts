import { networks } from "@arkade-os/sdk";
import type { Policy, PolicyKeys, NetworkType } from "../types.js";
import { buildPolicyScripts } from "./scripts.js";
import { createVtxoScript } from "./vtxo-script.js";

/**
 * Creates a complete policy object with all derived data.
 * Combines script building, VtxoScript creation, and address derivation.
 *
 * @param keys - The three public keys (holder, insurer, server)
 * @param startTimestamp - Policy start time as Unix timestamp in seconds
 * @param network - Target network ("bitcoin" or "regtest")
 * @returns Complete Policy object
 */
export function createPolicy(
  keys: PolicyKeys,
  startTimestamp: bigint,
  network: NetworkType = "bitcoin"
): Policy {
  const scripts = buildPolicyScripts(keys, startTimestamp);
  const vtxoScript = createVtxoScript(scripts);

  const hrp = network === "bitcoin" ? networks.bitcoin.hrp : networks.regtest.hrp;
  const address = vtxoScript.address(hrp, keys.serverPubkey).encode();
  const pkScript = vtxoScript.pkScript;

  return {
    keys,
    address,
    vtxoScript,
    scripts,
    pkScript,
  };
}
