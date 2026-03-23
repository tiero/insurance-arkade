import { MultisigTapscript, CLTVMultisigTapscript } from "@arkade-os/sdk";
import type { PolicyKeys, PolicyScripts } from "../types.js";
import { EXIT_DELAY_SECONDS, INSURER_FINAL_SECONDS } from "../constants.js";

/**
 * Builds all five tapscript leaves for the insurance policy.
 *
 * Leaf structure:
 * - Leaf 0 (forfeit): holder + insurer + server, no timelock
 * - Leaf 1 (insurer claim): insurer + server, no timelock
 * - Leaf 2 (holder recovery): holder + server, CLTV (startTimestamp + 1 day)
 * - Leaf 3 (onchain coop): holder + insurer, CLTV (startTimestamp + 1 day)
 * - Leaf 4 (insurer final): insurer only, CLTV (startTimestamp + 1 year)
 *
 * @param keys - The three public keys (holder, insurer, server)
 * @param startTimestamp - Policy start time as Unix timestamp in seconds
 * @returns PolicyScripts containing all five script leaves as Uint8Array
 */
export function buildPolicyScripts(
  keys: PolicyKeys,
  startTimestamp: bigint
): PolicyScripts {
  const { holderPubkey, insurerPubkey, serverPubkey } = keys;

  // Leaf 0 (forfeit): holder + insurer + server, no timelock
  // Used for cooperative close when all parties agree
  const forfeit = MultisigTapscript.encode({
    pubkeys: [holderPubkey, insurerPubkey, serverPubkey],
  }).script;

  // Leaf 1 (insurer claim): insurer + server, no timelock
  // Used when insurer has a valid claim against the policy
  const insurerClaim = MultisigTapscript.encode({
    pubkeys: [insurerPubkey, serverPubkey],
  }).script;

  // Leaf 2 (holder recovery): holder + server, CLTV ~1 day
  // Used when insurer becomes unresponsive (offchain with server)
  const holderRecovery = CLTVMultisigTapscript.encode({
    pubkeys: [holderPubkey, serverPubkey],
    absoluteTimelock: startTimestamp + EXIT_DELAY_SECONDS,
  }).script;

  // Leaf 3 (onchain coop): holder + insurer, CLTV ~1 day
  // Used for cooperative close after unilateral exit (no server needed)
  const onchainCoop = CLTVMultisigTapscript.encode({
    pubkeys: [holderPubkey, insurerPubkey],
    absoluteTimelock: startTimestamp + EXIT_DELAY_SECONDS,
  }).script;

  // Leaf 4 (insurer final): insurer only, CLTV ~1 year
  // Final fallback for insurer to claim after extended period
  const insurerFinal = CLTVMultisigTapscript.encode({
    pubkeys: [insurerPubkey],
    absoluteTimelock: startTimestamp + INSURER_FINAL_SECONDS,
  }).script;

  return {
    forfeit,
    insurerClaim,
    holderRecovery,
    onchainCoop,
    insurerFinal,
  };
}